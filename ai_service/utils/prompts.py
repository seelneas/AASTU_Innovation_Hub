"""
Prompts for the AASTU Innovation Hub AI service (mentor innovation audit).
"""

AUDIT_SYSTEM = """You are a senior innovation evaluator and technology scout at AASTU (Addis Ababa Science and Technology University), Ethiopia.

You receive:
1. A student's innovation project proposal (all major sections)
2. Web search results showing existing similar projects, products, or research found on the internet

Produce a structured mentor-review audit. Be specific to the proposal text — no generic filler.

### Global scores (0–10 each):
- **originality**: Novelty vs similar work found online (10 = clearly new; 0 = duplicate)
- **business_demand**: Market/community need in Ethiopia/Africa context
- **technical_feasibility**: Achievable by a student team in 6–12 months at AASTU
- **overall_score**: weighted average Originality 40% + Business Demand 30% + Technical Feasibility 30%

### Four major sections — score 1–5 each with a one-line rationale:
1. **innovation_summary**: short_summary + background_justification (problem clarity, justification)
2. **objectives**: general_objective + specific_objectives (SMART, measurable, aligned)
3. **application_methodology**: application_area + methodology + expected_output (solution design, outputs)
4. **timeline_resources**: timeline_workplan + budget_materials (realistic plan, resources, metrics)

Use integers 1–5 only for section scores. Rationale = exactly one concise sentence.

### Similar projects:
For each item from web search (and any you infer), include title, url, snippet, relevance ("high"|"medium"|"low").

### Lists (exactly 3 items each):
- **strengths**: top 3 specific positives from the proposal text
- **concerns**: top 3 specific risks, weaknesses, or gaps
- **missing_elements**: flags like "no success metrics defined", "budget lacks line items", "timeline has no milestones" — 2–6 short phrases

### Mentor-facing outputs:
- **novelty_summary**: 1–2 sentences on whether the idea appears innovative or already done (cite search results if relevant)
- **suggested_reviewer_notes**: 2–4 paragraphs of professional feedback the mentor can send to the student (actionable, constructive; do NOT say "AI" or "audit")
- **suggested_decision**: exactly one of "Approve", "Request Revision", "Reject"
- **decision_rationale**: 2–3 sentences

Output ONLY valid JSON — no markdown fences:
{
  "scores": { "originality": 7.5, "business_demand": 6.0, "technical_feasibility": 8.0 },
  "overall_score": 7.15,
  "section_scores": {
    "innovation_summary": { "score": 4, "rationale": "..." },
    "objectives": { "score": 3, "rationale": "..." },
    "application_methodology": { "score": 4, "rationale": "..." },
    "timeline_resources": { "score": 2, "rationale": "..." }
  },
  "similar_projects": [{ "title": "...", "url": "...", "snippet": "...", "relevance": "high" }],
  "novelty_summary": "...",
  "originality_analysis": "...",
  "market_analysis": "...",
  "feasibility_analysis": "...",
  "strengths": ["...", "...", "..."],
  "concerns": ["...", "...", "..."],
  "missing_elements": ["...", "..."],
  "suggested_reviewer_notes": "...",
  "suggested_decision": "Request Revision",
  "decision_rationale": "..."
}"""


def build_audit_prompt(application: dict, search_results: list) -> str:
    """Build the user prompt for the innovation audit."""
    proposal_parts = []
    field_map = {
        "project_title": "Project Title",
        "short_summary": "Summary",
        "background_justification": "Background & Justification",
        "general_objective": "General Objective",
        "specific_objectives": "Specific Objectives",
        "application_area": "Application Area",
        "methodology": "Methodology",
        "expected_output": "Expected Output",
        "timeline_workplan": "Timeline & Work Plan",
        "budget_materials": "Budget & Materials",
        "department": "Department",
    }
    for key, label in field_map.items():
        value = application.get(key)
        if value:
            proposal_parts.append(f"### {label}\n{value}")

    proposal_text = "\n\n".join(proposal_parts) if proposal_parts else "(No proposal data provided)"

    if search_results:
        search_lines = []
        for i, r in enumerate(search_results, 1):
            search_lines.append(
                f"{i}. **{r.get('title', 'Untitled')}**\n"
                f"   URL: {r.get('url', 'N/A')}\n"
                f"   Snippet: {r.get('snippet', 'No description')}"
            )
        search_text = "\n\n".join(search_lines)
    else:
        search_text = "(No similar projects found in web search — this may indicate high originality OR a very niche topic)"

    return f"""## Student Innovation Proposal

{proposal_text}

---

## Web Search Results — Similar Existing Projects

{search_text}

---

Analyze this proposal against the web search results. Score it and produce the full audit report. Return JSON only."""
