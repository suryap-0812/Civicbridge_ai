"""
Sessions API Router — CivicBridge AI
Manages the full lifecycle of a form-filling session:
  create → extract fields → respond (STT+NLP+Validation) → review → complete
"""
from __future__ import annotations

import os
import tempfile
import uuid
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.database import get_database
from app.models.session import FormSession
from app.services import (
    image_processor,
    layout_service,
    nlp_service,
    ocr_service,
    stt_service,
    validation_service,
    gemini_service,
)

router = APIRouter()


# ---------------------------------------------------------------------------
# POST /create
# ---------------------------------------------------------------------------

@router.post("/create")
async def create_session(
    user_id: str = Form(...),
    language: str = Form(...),
    form_image: UploadFile = File(...),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    Creates a new form session, stores the uploaded image, and returns a session_id.
    """
    session = FormSession(user_id=user_id, language=language)

    await db.form_sessions.insert_one(session.dict())

    temp_dir = tempfile.gettempdir()
    image_path = os.path.join(temp_dir, f"{session.session_id}_{form_image.filename}")
    with open(image_path, "wb") as f:
        f.write(await form_image.read())

    await db.form_sessions.update_one(
        {"session_id": session.session_id},
        {"$set": {"form_image_path": image_path}},
    )

    return {"session_id": session.session_id, "status": "created"}


# ---------------------------------------------------------------------------
# GET /{session_id}/fields
# ---------------------------------------------------------------------------

@router.get("/{session_id}/fields")
async def get_fields(
    session_id: str,
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    Runs the OCR/Layout pipeline on the uploaded form image and returns detected fields.
    Falls back to 4 mock fields when ML dependencies are unavailable.
    """
    session = await db.form_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    image_path = session.get("form_image_path")
    if not image_path or not os.path.exists(image_path):
        raise HTTPException(status_code=400, detail="Form image not found")

    try:
        # Preprocess the image for better OCR clarity (denoise, deskew, binarize)
        preprocessed = image_processor.preprocess_form_image(image_path)
        
        # Extract raw text using Tesseract OCR
        language = session.get("language", "en")
        ocr_text = ocr_service.get_full_text(preprocessed, language)
        print(f"[Fields] OCR extracted {len(ocr_text)} characters for session {session_id}")
        
        # Pass the extracted text to Gemini
        gemini_result = gemini_service.extract_form_fields(ocr_text, language)
        
        fields = gemini_result.get("fields", [])
        form_summary = gemini_result.get("form_summary", "Let's begin filling out the form.")
        
        if not fields:
            print(f"[Fields] Gemini returned zero fields for OCR text: {ocr_text[:100]}...")
            raise Exception("No fields detected by Gemini")
            
    except Exception as e:
        import traceback
        print(f"[Fields] AI pipeline error: {str(e)}")
        traceback.print_exc()
        form_summary = "I'm sorry, I was unable to analyze this form correctly. Please try uploading a clearer image or ensure the form is well-lit."
        fields = []

    await db.extracted_fields.insert_one({
        "session_id": session_id, 
        "form_summary": form_summary,
        "fields": fields
    })
    await db.form_sessions.update_one(
        {"session_id": session_id},
        {"$set": {"total_fields": len(fields), "current_field_index": 0}},
    )

    return {"form_summary": form_summary, "fields": fields, "total_fields": len(fields)}


# ---------------------------------------------------------------------------
# POST /{session_id}/respond
# ---------------------------------------------------------------------------

@router.post("/{session_id}/respond")
async def respond(
    session_id: str,
    field_index: int = Form(...),
    audio: Optional[UploadFile] = File(None),
    text_response: Optional[str] = Form(None),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    Accepts a voice recording or text response for a specific form field.
    Pipeline: Audio → Whisper STT → spaCy NLP extraction → Rule-based validation.
    """
    # --- Validate session -----------------------------------------------
    session = await db.form_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    extracted_fields = await db.extracted_fields.find_one({"session_id": session_id})
    if not extracted_fields or "fields" not in extracted_fields:
        raise HTTPException(status_code=404, detail="Fields not found. Call /fields first.")

    fields = extracted_fields["fields"]
    field = next((f for f in fields if f.get("field_index") == field_index), None)
    if not field:
        raise HTTPException(status_code=400, detail=f"Invalid field_index: {field_index}")

    language = session.get("language", "en")
    data_type = field.get("data_type", "text")
    field_label = field.get("label", "")

    # --- STT: Transcribe audio if provided ------------------------------
    transcribed_text = text_response  # prefer explicit text override

    if audio and not transcribed_text:
        try:
            audio_bytes = await audio.read()
            stt_result = await stt_service.transcribe_audio(audio_bytes, language=language)
            transcribed_text = stt_result.get("text", "").strip()
        except Exception as e:
            print(f"[STT] Whisper transcription failed: {e}")
            transcribed_text = ""

    if not transcribed_text:
        transcribed_text = "Skipped"

    # --- NLP: Extract structured value from transcribed text -----------
    try:
        extracted_value = nlp_service.extract_field_value(
            transcribed_text=transcribed_text,
            field_label=field_label,
            data_type=data_type,
        ) or transcribed_text
    except Exception as e:
        print(f"[NLP] Extraction failed, using raw transcription: {e}")
        extracted_value = transcribed_text

    # --- Validation: Check extracted value against data-type rules -----
    try:
        is_valid, validation_message = validation_service.validate_field(
            value=extracted_value,
            data_type=data_type,
        )
    except Exception as e:
        print(f"[Validation] Validation error: {e}")
        is_valid = True
        validation_message = ""

    # --- Persist response -----------------------------------------------
    response_data = {
        "session_id": session_id,
        "field_index": field_index,
        "field_label": field_label,
        "data_type": data_type,
        "transcribed_text": transcribed_text,
        "extracted_value": extracted_value,
        "is_valid": is_valid,
        "validation_message": validation_message,
    }

    await db.responses.update_one(
        {"session_id": session_id, "field_index": field_index},
        {"$set": response_data},
        upsert=True,
    )

    next_index = field_index + 1
    await db.form_sessions.update_one(
        {"session_id": session_id},
        {"$set": {"current_field_index": next_index}},
    )

    return {
        "status": "success",
        "transcribed_text": transcribed_text,
        "extracted_value": extracted_value,
        "is_valid": is_valid,
        "validation_message": validation_message,
        "next_field_index": next_index,
    }


# ---------------------------------------------------------------------------
# GET /{session_id}/review
# ---------------------------------------------------------------------------

@router.get("/{session_id}/review")
async def get_review(
    session_id: str,
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """Returns all collected field responses for the review screen."""
    responses = await db.responses.find({"session_id": session_id}).to_list(100)
    for r in responses:
        r["_id"] = str(r["_id"])
    # Sort by field_index for consistent ordering
    responses.sort(key=lambda r: r.get("field_index", 0))
    return {"responses": responses}


# ---------------------------------------------------------------------------
# POST /{session_id}/respond/{field_index}/edit
# ---------------------------------------------------------------------------

@router.delete("/{session_id}/respond/{field_index}")
async def delete_response(
    session_id: str,
    field_index: int,
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    Deletes a single response so the user can re-record it.
    Called by the Review screen edit button before re-navigating to VoiceInteraction.
    """
    session = await db.form_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    await db.responses.delete_one({"session_id": session_id, "field_index": field_index})
    # Rewind the session pointer so voice screen picks up from this field
    await db.form_sessions.update_one(
        {"session_id": session_id},
        {"$set": {"current_field_index": field_index}},
    )
    return {"status": "deleted", "field_index": field_index}


# ---------------------------------------------------------------------------
# POST /{session_id}/complete
# ---------------------------------------------------------------------------

@router.post("/{session_id}/complete")
async def complete_session(
    session_id: str,
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """Marks the session as completed."""
    result = await db.form_sessions.update_one(
        {"session_id": session_id},
        {"$set": {"status": "completed"}},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Session not found")
    return {"status": "completed"}
