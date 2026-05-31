"""
Opportunities scraper — directly scrapes trusted websites:
  devpost.com, opportunitydesk.org, opportunitiesforafricans.com, mlh.io
"""
import logging
from fastapi import APIRouter
from starlette.concurrency import run_in_threadpool

from models.schemas import OpportunityScrapeRequest, OpportunityScrapeResponse, Opportunity
from services.scraper_service import scrape_all

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/scrape", response_model=OpportunityScrapeResponse)
async def scrape_opportunities(req: OpportunityScrapeRequest):
    logger.info(f"[Opportunities] Scraping sites, keywords={req.keywords}")

    raw = await run_in_threadpool(scrape_all, req.keywords or [])

    if not raw:
        return OpportunityScrapeResponse(opportunities=[], total=0)

    valid_types = {"hackathon", "grant", "competition", "conference", "other"}
    opportunities: list[Opportunity] = []
    for item in raw:
        try:
            opportunities.append(Opportunity(
                title=str(item.get("title", "")).strip() or "Untitled",
                type=item.get("type", "other") if item.get("type") in valid_types else "other",
                description=str(item.get("description", "")).strip(),
                deadline=item.get("deadline") or None,
                url=str(item.get("url", "#")),
                source=str(item.get("source", "")),
                relevance_score=float(item.get("relevance_score", 5.0)),
            ))
        except Exception:
            continue

    return OpportunityScrapeResponse(opportunities=opportunities, total=len(opportunities))
