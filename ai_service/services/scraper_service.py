"""
Direct scrapers for trusted opportunity websites:
  - Devpost          (devpost.com)            — hackathons via JSON API
  - Opportunity Desk (opportunitydesk.org)    — Africa/student grants, RSS
  - Opp. For Africans(opportunitiesforafricans.com) — Africa grants, RSS
  - UN Volunteers    (unv.org)                — volunteer / social-impact, RSS
"""
import json
import logging
import re
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from typing import List, Dict, Optional

import httpx
from bs4 import BeautifulSoup

logger = logging.getLogger(__name__)

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}
JSON_HEADERS = {**HEADERS, "Accept": "application/json, */*;q=0.8"}
TIMEOUT = 20.0

RELEVANCE_BOOST = {
    "ethiopia": 3.0, "aastu": 3.0, "addis": 2.5,
    "africa": 2.0, "african": 2.0, "east africa": 2.5,
    "university": 1.5, "student": 1.5, "university student": 2.0,
    "innovation": 1.0, "startup": 1.0, "entrepreneur": 1.0,
    "hackathon": 0.5, "grant": 0.5, "competition": 0.5,
    "tech": 0.3, "2026": 0.3,
}
BASE_SCORE = 5.0


def _fetch(url: str, headers: dict = None) -> Optional[str]:
    try:
        r = httpx.get(url, headers=headers or HEADERS, timeout=TIMEOUT, follow_redirects=True)
        r.raise_for_status()
        return r.text
    except Exception as e:
        logger.warning(f"[Scraper] GET {url} failed: {e}")
        return None


def _score(item: Dict) -> float:
    text = f"{item.get('title','')} {item.get('description','')}".lower()
    score = BASE_SCORE
    for kw, boost in RELEVANCE_BOOST.items():
        if kw in text:
            score += boost
    return min(10.0, round(score, 1))


def _strip_html(raw: str) -> str:
    return BeautifulSoup(raw, "html.parser").get_text(separator=" ", strip=True)


# ── Deadline filtering ────────────────────────────────────────────────────────

_MONTH_MAP = {
    'jan': 1, 'feb': 2, 'mar': 3, 'apr': 4, 'may': 5, 'jun': 6,
    'jul': 7, 'aug': 8, 'sep': 9, 'oct': 10, 'nov': 11, 'dec': 12,
}


def _rss_is_stale(pub_date: str, max_age_days: int = 60) -> bool:
    """Keep items published within the last max_age_days days (proxy for freshness)."""
    if not pub_date:
        return False
    try:
        dt = parsedate_to_datetime(pub_date)
        return (datetime.now(timezone.utc) - dt).days > max_age_days
    except Exception:
        return False


def _deadline_is_past(deadline: str) -> bool:
    """Parse a human-readable deadline string; return True if clearly in the past."""
    if not deadline:
        return False
    now = datetime.now(timezone.utc)
    text = deadline.lower()

    # ISO date: 2025-03-31
    m = re.search(r'(\d{4})-(\d{2})-(\d{2})', deadline)
    if m:
        try:
            return datetime(int(m.group(1)), int(m.group(2)), int(m.group(3)), tzinfo=timezone.utc) < now
        except Exception:
            pass

    # "Mar 31, 2025" or "March 31 2025"
    m = re.search(r'([a-z]{3,9})\s+(\d{1,2})[\s,]+(\d{4})', text)
    if m:
        month = _MONTH_MAP.get(m.group(1)[:3])
        if month:
            try:
                return datetime(int(m.group(3)), month, int(m.group(2)), tzinfo=timezone.utc) < now
            except Exception:
                pass

    # "31 Mar 2025"
    m = re.search(r'(\d{1,2})\s+([a-z]{3,9})\s+(\d{4})', text)
    if m:
        month = _MONTH_MAP.get(m.group(2)[:3])
        if month:
            try:
                return datetime(int(m.group(3)), month, int(m.group(1)), tzinfo=timezone.utc) < now
            except Exception:
                pass

    return False  # can't parse → keep (benefit of the doubt)


def _extract_deadline_from_text(text: str) -> Optional[str]:
    """Try to pull an explicit deadline/closing date out of free text."""
    patterns = [
        r'(?:deadline|closes?|apply by|due|closing date)[:\s]+([A-Z][a-z]+ \d{1,2}[\s,]+\d{4})',
        r'(?:deadline|closes?|apply by|due|closing date)[:\s]+(\d{1,2} [A-Z][a-z]+ \d{4})',
        r'(?:deadline|closes?|apply by|due|closing date)[:\s]+(\d{4}-\d{2}-\d{2})',
    ]
    for pat in patterns:
        m = re.search(pat, text, re.IGNORECASE)
        if m:
            candidate = m.group(1).strip()
            if not _deadline_is_past(candidate):
                return candidate
    return None


# ── RSS helpers ───────────────────────────────────────────────────────────────

def _parse_rss(xml_text: str, source: str, default_type: str) -> List[Dict]:
    results = []
    try:
        root = ET.fromstring(xml_text)
        channel = root.find("channel")
        items = (channel.findall("item") if channel is not None else [])[:15]

        for item in items:
            title = (item.findtext("title") or "").strip()
            link = (item.findtext("link") or "").strip()
            raw_desc = (item.findtext("description") or "").strip()
            pub_date = (item.findtext("pubDate") or "").strip()

            description = _strip_html(raw_desc)[:500] if raw_desc else ""

            if not title or not link:
                continue
            if _rss_is_stale(pub_date):
                continue

            # Try to find actual deadline in description text; avoid showing pub_date as deadline
            deadline = _extract_deadline_from_text(description) or _extract_deadline_from_text(title)

            results.append({
                "title": title,
                "url": link,
                "description": description[:350],
                "deadline": deadline,
                "source": source,
                "type": default_type,
            })
    except ET.ParseError as e:
        logger.warning(f"[Scraper] RSS XML parse error ({source}): {e}")
    except Exception as e:
        logger.warning(f"[Scraper] RSS error ({source}): {e}")
    return results


# ── Site scrapers ─────────────────────────────────────────────────────────────

def scrape_opportunity_desk() -> List[Dict]:
    """RSS feed — well-structured Africa/student opportunities."""
    xml = _fetch("https://opportunitydesk.org/feed/")
    if not xml:
        return []
    items = _parse_rss(xml, "opportunitydesk.org", "grant")
    logger.info(f"[Scraper] Opportunity Desk: {len(items)} items")
    return items


def scrape_opportunities_for_africans() -> List[Dict]:
    """RSS feed — Africa-specific grants, fellowships, competitions."""
    xml = _fetch("https://www.opportunitiesforafricans.com/feed/")
    if not xml:
        return []
    items = _parse_rss(xml, "opportunitiesforafricans.com", "grant")
    logger.info(f"[Scraper] Opportunities For Africans: {len(items)} items")
    return items


def scrape_devpost() -> List[Dict]:
    """Devpost JSON API — returns only open hackathons with real deadline strings."""
    raw = _fetch(
        "https://devpost.com/api/hackathons?open-to=public&order_by=deadline&per_page=15",
        headers=JSON_HEADERS,
    )
    if not raw:
        return []

    results = []
    try:
        data = json.loads(raw)
        for h in data.get("hackathons", []):
            if h.get("open_state") != "open":
                continue

            title = h.get("title", "").strip()
            url = h.get("url", "").strip()
            if not title or not url:
                continue

            period = h.get("submission_period_dates", "")   # e.g. "May 23 – Jun 15, 2026"
            time_left = h.get("time_left_to_submission", "")
            themes = ", ".join(t.get("name", "") for t in h.get("themes", []))
            org = h.get("organization_name", "")
            prize_raw = h.get("prize_amount", "")
            prize = BeautifulSoup(prize_raw, "html.parser").get_text(strip=True) if prize_raw else ""

            description_parts = []
            if themes:
                description_parts.append(f"Themes: {themes}.")
            if org:
                description_parts.append(f"Organized by {org}.")
            if prize and prize != "$0":
                description_parts.append(f"Prize pool: {prize}.")
            if time_left:
                description_parts.append(f"{time_left}.")
            description = " ".join(description_parts) or "Open hackathon on Devpost."

            results.append({
                "title": title,
                "url": url,
                "description": description,
                "deadline": period or None,
                "source": "devpost.com",
                "type": "hackathon",
            })
    except Exception as e:
        logger.warning(f"[Scraper] Devpost JSON parse error: {e}")

    logger.info(f"[Scraper] Devpost: {len(results)} items")
    return results


def scrape_ungm() -> List[Dict]:
    """UN Volunteers / Opportunities RSS — social impact & development grants."""
    xml = _fetch("https://www.un.org/en/rss.xml")
    if not xml:
        return []
    items = _parse_rss(xml, "un.org", "grant")
    logger.info(f"[Scraper] UN Opportunities: {len(items)} items")
    return items


# ── Aggregate ─────────────────────────────────────────────────────────────────

def scrape_all(keywords: List[str] = None) -> List[Dict]:
    all_results: List[Dict] = []

    for name, fn in [
        ("Opportunity Desk", scrape_opportunity_desk),
        ("Opportunities For Africans", scrape_opportunities_for_africans),
        ("Devpost", scrape_devpost),
        ("UN Opportunities", scrape_ungm),
    ]:
        try:
            all_results.extend(fn())
        except Exception as e:
            logger.warning(f"[Scraper] {name} failed: {e}")

    # Deduplicate by URL
    seen: set[str] = set()
    deduped = []
    for item in all_results:
        url = item.get("url", "")
        if url and url not in seen:
            seen.add(url)
            deduped.append(item)

    # Keyword filter (if caller passed extra terms)
    if keywords:
        kws = [k.lower() for k in keywords if k]
        filtered = [
            r for r in deduped
            if any(k in (r.get("title", "") + r.get("description", "")).lower() for k in kws)
        ]
        deduped = filtered if filtered else deduped

    # Filter out items with explicitly past deadlines
    deduped = [r for r in deduped if not _deadline_is_past(r.get("deadline") or "")]

    # Score each item
    for item in deduped:
        item["relevance_score"] = _score(item)

    deduped.sort(key=lambda x: x["relevance_score"], reverse=True)
    logger.info(f"[Scraper] Total after dedup+score: {len(deduped)} items")
    return deduped
