"""
Innovator guide chat — program overview and personalized next-step guidance.
"""
import logging
from fastapi import APIRouter, HTTPException
from starlette.concurrency import run_in_threadpool

from models.schemas import GuideChatRequest, GuideChatResponse
from services.gemini_service import generate_text
from utils.prompts import GUIDE_SYSTEM, build_guide_user_prompt

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/chat", response_model=GuideChatResponse)
async def guide_chat(req: GuideChatRequest):
    if not req.message or not req.message.strip():
        raise HTTPException(status_code=400, detail="message is required.")

    history = [{"role": m.role, "content": m.content} for m in req.history]
    user_prompt = build_guide_user_prompt(
        req.message.strip(),
        history,
        req.innovator_context or {},
    )

    try:
        reply = await run_in_threadpool(generate_text, GUIDE_SYSTEM, user_prompt)
    except Exception as e:
        logger.error(f"[Guide] Gemini error: {e}")
        raise HTTPException(status_code=503, detail="AI service temporarily unavailable.")

    if not reply:
        raise HTTPException(status_code=502, detail="Empty response from AI service.")

    return GuideChatResponse(reply=reply.strip())
