"""
Gemini LLM client — model is loaded from env so switching to Gemma
is a single config change with zero code changes.
"""
import os
import json
import logging
from dotenv import load_dotenv
import google.generativeai as genai

load_dotenv()

logger = logging.getLogger(__name__)

_api_key = os.getenv("GEMINI_API_KEY", "")
_model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")

if not _api_key:
    logger.warning("GEMINI_API_KEY is not set — AI calls will fail.")

genai.configure(api_key=_api_key)


def _make_model(json_output: bool = False) -> genai.GenerativeModel:
    """Create a GenerativeModel instance with the configured model name."""
    generation_config = genai.types.GenerationConfig(
        temperature=0.7,
        response_mime_type="application/json" if json_output else "text/plain",
    )
    return genai.GenerativeModel(
        model_name=_model_name,
        generation_config=generation_config,
    )


def generate_json(system_prompt: str, user_prompt: str) -> dict:
    """
    Call the LLM with a system + user prompt and parse the response as JSON.
    Falls back to text extraction if the model doesn't honour json mime type.
    """
    model = _make_model(json_output=True)
    full_prompt = f"{system_prompt}\n\n{user_prompt}"
    try:
        response = model.generate_content(full_prompt)
        text = response.text.strip()
        # Strip markdown fences if the model adds them anyway
        if text.startswith("```"):
            text = text.split("```")[1]
            if text.startswith("json"):
                text = text[4:]
        return json.loads(text)
    except json.JSONDecodeError as e:
        logger.error(f"JSON parse error from model: {e}\nRaw: {response.text[:500]}")
        raise ValueError(f"Model returned invalid JSON: {e}")
    except Exception as e:
        logger.error(f"Gemini generate_json error: {e}")
        raise


def generate_text(system_prompt: str, user_prompt: str) -> str:
    """Call the LLM and return plain text."""
    model = _make_model(json_output=False)
    full_prompt = f"{system_prompt}\n\n{user_prompt}"
    try:
        response = model.generate_content(full_prompt)
        return response.text.strip()
    except Exception as e:
        logger.error(f"Gemini generate_text error: {e}")
        raise
