"""
DuckDuckGo web-search wrapper for finding similar existing projects.
Uses the duckduckgo-search library (already in requirements.txt).
"""
import logging
from typing import List, Dict
from duckduckgo_search import DDGS

logger = logging.getLogger(__name__)


def _extract_keywords(text: str, max_words: int = 6) -> str:
    """Extract the most meaningful keywords from a text string."""
    stop_words = {
        "the", "a", "an", "is", "are", "was", "were", "be", "been", "being",
        "have", "has", "had", "do", "does", "did", "will", "would", "could",
        "should", "may", "might", "shall", "can", "to", "of", "in", "for",
        "on", "with", "at", "by", "from", "as", "into", "through", "during",
        "before", "after", "above", "below", "between", "and", "but", "or",
        "not", "no", "nor", "so", "yet", "both", "either", "neither", "each",
        "every", "all", "any", "few", "more", "most", "other", "some", "such",
        "than", "too", "very", "just", "about", "up", "out", "this", "that",
        "these", "those", "it", "its", "i", "we", "you", "he", "she", "they",
        "me", "us", "him", "her", "them", "my", "our", "your", "his", "their",
        "what", "which", "who", "whom", "how", "when", "where", "why",
        "based", "using", "system", "project", "develop", "design", "implement",
    }
    words = text.lower().split()
    keywords = [w.strip(".,;:!?()[]{}\"'") for w in words if w.lower().strip(".,;:!?()[]{}\"'") not in stop_words and len(w) > 2]
    return " ".join(keywords[:max_words])


def search_similar_projects(
    project_title: str,
    short_summary: str,
    application_area: str = "",
) -> List[Dict[str, str]]:
    """
    Search DuckDuckGo for existing projects/products similar to the proposal.

    Runs 3 targeted queries and deduplicates results by URL.
    Returns a list of { title, url, snippet } dicts (max ~15 unique results).

    This function is designed to be non-fatal: if DuckDuckGo is unreachable
    or rate-limits us, it returns an empty list and logs a warning.
    """
    title_keywords = _extract_keywords(project_title, 5)
    summary_keywords = _extract_keywords(short_summary, 6)
    area_keywords = _extract_keywords(application_area, 3) if application_area else ""

    queries = [
        f'"{project_title}" similar project OR product',
        f'{area_keywords} {title_keywords} existing solution OR startup',
        f'{summary_keywords} research OR product OR app',
    ]

    seen_urls = set()
    results: List[Dict[str, str]] = []

    try:
        with DDGS() as ddgs:
            for query in queries:
                try:
                    hits = ddgs.text(query.strip(), max_results=5, region="wt-wt")
                    for hit in hits:
                        url = hit.get("href", "")
                        if url and url not in seen_urls:
                            seen_urls.add(url)
                            results.append({
                                "title": hit.get("title", ""),
                                "url": url,
                                "snippet": hit.get("body", ""),
                            })
                except Exception as e:
                    logger.warning(f"DuckDuckGo query failed ('{query[:50]}...'): {e}")
                    continue
    except Exception as e:
        logger.warning(f"DuckDuckGo search service unavailable: {e}")

    logger.info(f"Web search found {len(results)} unique results for '{project_title[:40]}'")
    return results
