from pydantic import BaseModel
from typing import Optional, List


# ── Innovation Audit (mentor application review) ─────────────────────────────

class AuditRequest(BaseModel):
    """Full application data sent from the mentor review page."""
    project_title: str
    short_summary: str
    background_justification: Optional[str] = None
    general_objective: Optional[str] = None
    specific_objectives: Optional[str] = None
    application_area: Optional[str] = None
    methodology: Optional[str] = None
    expected_output: Optional[str] = None
    timeline_workplan: Optional[str] = None
    budget_materials: Optional[str] = None
    department: Optional[str] = None


class SimilarProject(BaseModel):
    title: str
    url: str
    snippet: str
    relevance: str  # "high", "medium", "low"


class AuditScores(BaseModel):
    originality: float = 0
    business_demand: float = 0
    technical_feasibility: float = 0


class SectionScoreDetail(BaseModel):
    score: float = 0
    rationale: str = ""


class SectionScoresAudit(BaseModel):
    innovation_summary: SectionScoreDetail = SectionScoreDetail()
    objectives: SectionScoreDetail = SectionScoreDetail()
    application_methodology: SectionScoreDetail = SectionScoreDetail()
    timeline_resources: SectionScoreDetail = SectionScoreDetail()


class AuditResponse(BaseModel):
    tier: str
    section_scores: SectionScoresAudit
    strengths: List[str]
    concerns: List[str]
    missing_elements: List[str]
    suggested_reviewer_notes: str
    novelty_summary: str
    scores: AuditScores
    overall_score: float
    similar_projects: List[SimilarProject]
    originality_analysis: str
    market_analysis: str
    feasibility_analysis: str
    suggested_decision: str
    decision_rationale: str


# ── Innovator guide chat ───────────────────────────────────────────────────────

class GuideChatMessage(BaseModel):
    role: str  # "user" | "assistant"
    content: str


class GuideChatRequest(BaseModel):
    message: str
    history: List[GuideChatMessage] = []
    innovator_context: dict


class GuideChatResponse(BaseModel):
    reply: str


# ── Opportunities Scraper ──────────────────────────────────────────────────────

class OpportunityScrapeRequest(BaseModel):
    keywords: Optional[List[str]] = None  # extra search terms e.g. ["Ethiopia", "AI"]

class Opportunity(BaseModel):
    title: str
    type: str           # "hackathon" | "grant" | "competition" | "conference" | "other"
    description: str
    deadline: Optional[str] = None
    url: str
    source: str
    relevance_score: float  # 0–10

class OpportunityScrapeResponse(BaseModel):
    opportunities: List[Opportunity]
    total: int
