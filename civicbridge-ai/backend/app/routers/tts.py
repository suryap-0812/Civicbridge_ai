"""
TTS API Router — CivicBridge AI
Exposes a single endpoint that generates MP3 audio for a form field prompt.
The React Native frontend fetches this audio and plays it before the user speaks.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from motor.motor_asyncio import AsyncIOMotorDatabase
from pydantic import BaseModel

from app.database import get_database
from app.services import tts_service

router = APIRouter()


# ---------------------------------------------------------------------------
# Request schema
# ---------------------------------------------------------------------------

class TTSSpeakRequest(BaseModel):
    text: str
    language: str = "en"
    slow: bool = False


# ---------------------------------------------------------------------------
# POST /speak  — generate field prompt audio
# ---------------------------------------------------------------------------

@router.post("/speak")
async def speak(request: TTSSpeakRequest):
    """
    Generates MP3 audio for a field prompt and returns it as raw bytes.

    The frontend calls this before asking the user to speak for each field,
    so the user hears "Please say your Full Name." in their chosen language.
    """
    try:
        audio_bytes = tts_service.generate_field_prompt_audio(
            text=request.text,
            language=request.language,
            slow=request.slow,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"TTS generation failed: {e}")

    return Response(
        content=audio_bytes,
        media_type="audio/mpeg",
        headers={"Content-Disposition": "inline; filename=prompt.mp3"},
    )


# ---------------------------------------------------------------------------
# POST /session-prompt  — generate prompt using session's stored language
# ---------------------------------------------------------------------------

@router.post("/session-prompt/{session_id}/{field_index}")
async def session_field_prompt(
    session_id: str,
    field_index: int,
    slow: bool = False,
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    Convenience endpoint: generates a field prompt for a specific session field,
    automatically using the session's language preference.
    """
    session = await db.form_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    extracted = await db.extracted_fields.find_one({"session_id": session_id})
    if not extracted or "fields" not in extracted:
        raise HTTPException(status_code=404, detail="Fields not extracted yet")

    fields = extracted["fields"]
    field = next((f for f in fields if f.get("field_index") == field_index), None)
    if not field:
        raise HTTPException(status_code=400, detail=f"Invalid field_index: {field_index}")

    language = session.get("language", "en")
    
    # Use explanation if available, fallback to label
    prompt_text = field.get("explanation", field.get("label", "Please provide your answer."))
    
    try:
        audio_bytes = tts_service.generate_field_prompt_audio(
            text=prompt_text,
            language=language,
            slow=slow,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"TTS generation failed: {e}")

    return Response(
        content=audio_bytes,
        media_type="audio/mpeg",
        headers={"Content-Disposition": "inline; filename=prompt.mp3"},
    )
