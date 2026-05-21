"""
Innovation Audit router — Mentor AI review sidebar.

Endpoint:
  POST /audit/run  → DuckDuckGo search + Gemini → structured mentor audit
"""
import logging
from fastapi import APIRouter, HTTPException
from starlette.concurrency import run_in_threadpool

from models.schemas import (
    AuditRequest, AuditResponse, AuditScores, SimilarProject,
    SectionScoreDetail, SectionScoresAudit,
)
from services.gemini_service import generate_json
from services.search_service import search_similar_projects
from utils.prompts import AUDIT_SYSTEM, build_audit_prompt

logger = logging.getLogger(__name__)
router = APIRouter()

def _safe_float(val, default=0.0) -> float:
    try:
        return float(val)
    except (TypeError, ValueError):
        return default


def _clamp_section_score(val) -> float:
    """Clamp section score to 1–5."""
    s = _safe_float(val, 1.0)
    return max(1.0, min(5.0, round(s)))


def _parse_section_detail(raw: dict) -> SectionScoreDetail:
    if not isinstance(raw, dict):
        return SectionScoreDetail(score=1, rationale="Section not adequately addressed.")
    return SectionScoreDetail(
        score=_clamp_section_score(raw.get("score", 1)),
        rationale=(raw.get("rationale") or "No rationale provided.").strip()[:300],
    )


def _compute_tier(section_scores: SectionScoresAudit, originality: float) -> str:
    """Map average section score + originality to tier badge."""
    avg = (
        section_scores.innovation_summary.score
        + section_scores.objectives.score
        + section_scores.application_methodology.score
        + section_scores.timeline_resources.score
    ) / 4.0
    if avg >= 4.0 and originality >= 7.0:
        return "Strong"
    if avg >= 3.0:
        return "Promising"
    if avg >= 2.0:
        return "Needs Revision"
    return "Weak"


def _take_n(items: list, n: int) -> list:
    if not isinstance(items, list):
        return []
    return [str(x).strip() for x in items if str(x).strip()][:n]


@router.post("/run", response_model=AuditResponse)
async def run_audit(req: AuditRequest):
    """
    Run a full innovation audit on a submitted application.

    1. Searches the web for similar existing projects (DuckDuckGo)
    2. Sends proposal + search results to Gemini for structured analysis
    3. Returns tier, section scores, strengths/concerns, and suggested notes
    """
    if not req.project_title or not req.short_summary:
        raise HTTPException(
            status_code=400,
            detail="project_title and short_summary are required."
        )

    logger.info(f"[Audit] Starting web search for: {req.project_title[:50]}")
    try:
        raw_search_results = await run_in_threadpool(
            search_similar_projects,
            req.project_title,
            req.short_summary,
            req.application_area or "",
        )
    except Exception as e:
        logger.warning(f"[Audit] Web search failed (non-fatal): {e}")
        raw_search_results = []

    logger.info(f"[Audit] Running Gemini analysis with {len(raw_search_results)} search results")
    application_data = req.model_dump()
    user_prompt = build_audit_prompt(application_data, raw_search_results)

    try:
        result = await run_in_threadpool(generate_json, AUDIT_SYSTEM, user_prompt)
    except ValueError as e:
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        logger.error(f"[Audit] Gemini analysis error: {e}")
        raise HTTPException(status_code=503, detail="AI service temporarily unavailable.")

    raw_scores = result.get("scores", {})
    originality = _safe_float(raw_scores.get("originality", 0))
    scores = AuditScores(
        originality=originality,
        business_demand=_safe_float(raw_scores.get("business_demand", 0)),
        technical_feasibility=_safe_float(raw_scores.get("technical_feasibility", 0)),
    )

    raw_sections = result.get("section_scores", {})
    section_scores = SectionScoresAudit(
        innovation_summary=_parse_section_detail(raw_sections.get("innovation_summary", {})),
        objectives=_parse_section_detail(raw_sections.get("objectives", {})),
        application_methodology=_parse_section_detail(raw_sections.get("application_methodology", {})),
        timeline_resources=_parse_section_detail(raw_sections.get("timeline_resources", {})),
    )
    tier = _compute_tier(section_scores, originality)

    raw_similar = result.get("similar_projects", [])
    similar_projects = []
    for sp in raw_similar if isinstance(raw_similar, list) else []:
        similar_projects.append(SimilarProject(
            title=sp.get("title", "Unknown"),
            url=sp.get("url", "#"),
            snippet=sp.get("snippet", ""),
            relevance=sp.get("relevance", "low") if sp.get("relevance") in ("high", "medium", "low") else "low",
        ))

    decision = result.get("suggested_decision", "Request Revision")
    if decision not in ("Approve", "Request Revision", "Reject"):
        decision = "Request Revision"

    return AuditResponse(
        tier=tier,
        section_scores=section_scores,
        strengths=_take_n(result.get("strengths", []), 3),
        concerns=_take_n(result.get("concerns", []), 3),
        missing_elements=_take_n(result.get("missing_elements", []), 6),
        suggested_reviewer_notes=(result.get("suggested_reviewer_notes") or "").strip(),
        novelty_summary=(result.get("novelty_summary") or result.get("originality_analysis", "")).strip(),
        scores=scores,
        overall_score=_safe_float(result.get("overall_score", 0)),
        similar_projects=similar_projects,
        originality_analysis=result.get("originality_analysis", ""),
        market_analysis=result.get("market_analysis", ""),
        feasibility_analysis=result.get("feasibility_analysis", ""),
        suggested_decision=decision,
        decision_rationale=result.get("decision_rationale", ""),
    )
