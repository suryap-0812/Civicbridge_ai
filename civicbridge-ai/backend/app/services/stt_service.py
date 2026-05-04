"""
Speech-to-Text Module — CivicBridge AI
Uses OpenAI Whisper (medium model) to transcribe spoken voice responses
into text. Model is loaded once at startup to avoid repeated overhead.
"""
from __future__ import annotations

import os
import tempfile
from typing import Dict, Optional

import whisper  # type: ignore


# ---------------------------------------------------------------------------
# Singleton model loader
# ---------------------------------------------------------------------------

_whisper_model = None


def get_whisper_model(model_size: Optional[str] = None):
    """
    Returns the globally loaded Whisper model.
    Loads it on first call; subsequent calls return the cached instance.

    Args:
        model_size: Override the model size (e.g., 'base', 'small', 'medium').
                    Defaults to WHISPER_MODEL_SIZE env var, then 'medium'.

    Returns:
        Loaded Whisper model instance.
    """
    global _whisper_model
    if _whisper_model is None:
        size = model_size or os.getenv("WHISPER_MODEL_SIZE", "medium")
        _whisper_model = whisper.load_model(size)
    return _whisper_model


# ---------------------------------------------------------------------------
# Transcription
# ---------------------------------------------------------------------------

async def transcribe_audio(
    audio_bytes: bytes,
    language: Optional[str] = None,
) -> Dict:
    """
    Transcribes raw audio bytes to text using OpenAI Whisper.

    Writes bytes to a temporary WAV file, runs Whisper inference,
    then cleans up the temp file.

    Args:
        audio_bytes: Raw audio data as bytes (WAV or any Whisper-supported format).
        language:    BCP-47 language hint (e.g., 'ta', 'hi', 'en').
                     If None, Whisper auto-detects the language.

    Returns:
        Dict with keys:
            text     — transcribed string
            language — detected/used language code
            segments — list of Whisper segment dicts (with timestamps)
    """
    model = get_whisper_model()

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        tmp.write(audio_bytes)
        tmp_path = tmp.name

    try:
        result = model.transcribe(
            tmp_path,
            language=language,
            fp16=False,
        )
        return {
            "text": result["text"].strip(),
            "language": result.get("language", language or "en"),
            "segments": result.get("segments", []),
        }
    finally:
        try:
            os.unlink(tmp_path)
        except OSError:
            pass


async def transcribe_audio_file(
    file_path: str,
    language: Optional[str] = None,
) -> Dict:
    """
    Transcribes an audio file on disk.

    Args:
        file_path: Absolute path to the audio file.
        language:  Optional language hint.

    Returns:
        Same structure as transcribe_audio().
    """
    model = get_whisper_model()
    result = model.transcribe(file_path, language=language, fp16=False)
    return {
        "text": result["text"].strip(),
        "language": result.get("language", language or "en"),
        "segments": result.get("segments", []),
    }
