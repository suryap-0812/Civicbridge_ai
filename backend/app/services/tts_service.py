"""
Text-to-Speech Module — CivicBridge AI
Converts field prompt text to audio using gTTS.
Returns raw MP3 bytes that the frontend streams and plays.
"""
from __future__ import annotations

import io
from typing import Optional

from gtts import gTTS  # type: ignore


# ---------------------------------------------------------------------------
# Language mapping
# ---------------------------------------------------------------------------

# Maps app language codes to gTTS language codes
GTTS_LANG_MAP: dict = {
    "en": "en",
    "ta": "ta",
    "hi": "hi",
    "te": "te",
    "kn": "kn",
    "ml": "ml",
}

# Human-readable field prompt templates per language
PROMPT_TEMPLATES: dict = {
    "en": "Please say your {label}.",
    "ta": "உங்கள் {label} சொல்லுங்கள்.",
    "hi": "कृपया अपना {label} बोलें।",
    "te": "దయచేసి మీ {label} చెప్పండి.",
    "kn": "ದಯವಿಟ್ಟು ನಿಮ್ಮ {label} ಹೇಳಿ.",
    "ml": "ദയവായി നിങ്ങളുടെ {label} പറയുക.",
}

# Data-type specific format hints (English, appended to prompt)
FORMAT_HINTS: dict = {
    "date": " Please say the date in day, month, year format.",
    "phone": " Please say your 10-digit mobile number.",
    "aadhaar": " Please say your 12-digit Aadhaar number.",
    "pincode": " Please say your 6-digit PIN code.",
    "number": " Please say the number.",
    "gender": " Please say Male, Female, or Transgender.",
    "email": " Please spell out your email address.",
    "text": "",
}


def build_prompt_text(
    field_label: str,
    data_type: str = "text",
    language: str = "en",
) -> str:
    """
    Constructs the voice prompt text for a given form field.

    Args:
        field_label: Human-readable field label (e.g., 'Date of Birth').
        data_type:   Field data type (drives format hint).
        language:    App language code.

    Returns:
        A complete prompt string ready for TTS.
    """
    template = PROMPT_TEMPLATES.get(language, PROMPT_TEMPLATES["en"])
    prompt = template.format(label=field_label)
    # Format hints are always in English for now (future: translate hints)
    if language == "en":
        prompt += FORMAT_HINTS.get(data_type, "")
    return prompt


def generate_audio(
    text: str,
    language: str = "en",
    slow: bool = False,
) -> bytes:
    """
    Synthesizes speech from text and returns raw MP3 bytes.

    Args:
        text:     Text to convert to speech.
        language: App language code.
        slow:     If True, speaks at a slower rate (helps low-literacy users).

    Returns:
        MP3 audio as raw bytes.
    """
    gtts_lang = GTTS_LANG_MAP.get(language, "en")
    tts = gTTS(text=text, lang=gtts_lang, slow=slow)
    buffer = io.BytesIO()
    tts.write_to_fp(buffer)
    buffer.seek(0)
    return buffer.read()


def generate_field_prompt_audio(
    text: str,
    language: str = "en",
    slow: bool = False,
) -> bytes:
    """
    Convenience function: synthesizes audio directly from the given text.

    Args:
        text:        The text to be spoken (e.g., AI explanation).
        language:    App language code.
        slow:        Slow speech mode.

    Returns:
        MP3 audio bytes.
    """
    return generate_audio(text, language, slow)
