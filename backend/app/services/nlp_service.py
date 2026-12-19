"""
NLP Field Mapping Module — CivicBridge AI
Maps transcribed speech to concrete form field values using spaCy NER
and regex-based pattern matching for structured data types.
"""
from __future__ import annotations

import re
from typing import Optional, Dict

import spacy  # type: ignore


# ---------------------------------------------------------------------------
# Load spaCy model (English)
# ---------------------------------------------------------------------------

try:
    _nlp = spacy.load("en_core_web_sm")
except OSError:
    # If model not downloaded, use blank pipeline as degraded fallback
    _nlp = spacy.blank("en")


# ---------------------------------------------------------------------------
# Regex patterns for structured Indian data types
# ---------------------------------------------------------------------------

FIELD_PATTERNS: Dict[str, str] = {
    "date":    r"\b(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})\b",
    "phone":   r"\b[6-9]\d{9}\b",
    "aadhaar": r"\b\d{4}\s?\d{4}\s?\d{4}\b",
    "pincode": r"\b[1-9]\d{5}\b",
    "number":  r"\b\d+\b",
    "email":   r"\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b",
    "pan":     r"\b[A-Z]{5}[0-9]{4}[A-Z]\b",
    "gstn":    r"\b[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b",
    "cin":     r"\b[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-C][0-9]{6}\b",
}

# Words to strip from free-text answers
_FILLER_RE = re.compile(
    r"\b(my|i am|i'm|the|it'?s?|this is|called|named|name is|is|are|was)\b\s*",
    flags=re.IGNORECASE,
)


# ---------------------------------------------------------------------------
# Gender normalization
# ---------------------------------------------------------------------------

_GENDER_VARIANTS: Dict[str, str] = {
    "male": "Male",
    "man": "Male",
    "boy": "Male",
    "female": "Female",
    "woman": "Female",
    "girl": "Female",
    "transgender": "Transgender",
    "trans": "Transgender",
    "other": "Transgender",
}


def _normalize_gender(text: str) -> Optional[str]:
    lower = text.lower()
    for variant, normalized in _GENDER_VARIANTS.items():
        if variant in lower:
            return normalized
    return None


# ---------------------------------------------------------------------------
# Core extraction logic
# ---------------------------------------------------------------------------

def extract_field_value(
    transcribed_text: str,
    field_label: str,
    data_type: str,
) -> Optional[str]:
    """
    Extracts the relevant field value from transcribed speech.

    Strategy (in priority order):
    1. Regex pattern match for structured types (date, phone, aadhaar, etc.)
    2. spaCy NER for person names and dates expressed in natural language
    3. Gender normalization for gender fields
    4. Cleaned free-text fallback for plain text fields

    Args:
        transcribed_text: Text returned by Whisper STT.
        field_label:      The form field label (used for context hints).
        data_type:        Expected data type of the field.

    Returns:
        Extracted value string, or None if nothing could be extracted.
    """
    if not transcribed_text or not transcribed_text.strip():
        return None

    doc = _nlp(transcribed_text)
    label_lower = field_label.lower()

    # --- Aadhaar (highest priority to avoid partial number matches) ---
    if data_type == "aadhaar":
        match = re.search(FIELD_PATTERNS["aadhaar"], transcribed_text)
        return match.group(0).replace(" ", "") if match else None

    # --- Date ---
    if data_type == "date":
        # Try NER first
        for ent in doc.ents:
            if ent.label_ == "DATE":
                return ent.text
        # Fall back to regex
        match = re.search(FIELD_PATTERNS["date"], transcribed_text)
        return match.group(0) if match else None

    # --- Phone ---
    if data_type == "phone":
        match = re.search(FIELD_PATTERNS["phone"], transcribed_text)
        return match.group(0) if match else None

    # --- Pincode ---
    if data_type == "pincode":
        match = re.search(FIELD_PATTERNS["pincode"], transcribed_text)
        return match.group(0) if match else None

    # --- Number ---
    if data_type == "number":
        match = re.search(FIELD_PATTERNS["number"], transcribed_text)
        return match.group(0) if match else None

    # --- Email ---
    if data_type == "email":
        match = re.search(FIELD_PATTERNS["email"], transcribed_text)
        return match.group(0) if match else None

    # --- PAN ---
    if data_type == "pan":
        match = re.search(FIELD_PATTERNS["pan"], transcribed_text.upper())
        return match.group(0) if match else None

    # --- GSTN ---
    if data_type == "gstn":
        match = re.search(FIELD_PATTERNS["gstn"], transcribed_text.upper())
        return match.group(0) if match else None

    # --- CIN ---
    if data_type == "cin":
        match = re.search(FIELD_PATTERNS["cin"], transcribed_text.upper())
        return match.group(0) if match else None

    # --- Gender ---
    if data_type == "gender":
        return _normalize_gender(transcribed_text)

    # --- Name fields — use PERSON NER ---
    if any(k in label_lower for k in ("name", "applicant", "father", "mother", "husband", "spouse")):
        for ent in doc.ents:
            if ent.label_ == "PERSON":
                return ent.text.strip()

    # --- Default: clean free-text ---
    cleaned = _FILLER_RE.sub("", transcribed_text).strip()
    return cleaned if cleaned else transcribed_text.strip()


def batch_extract(
    responses: list[Dict],
) -> list[Dict]:
    """
    Processes a list of {transcribed_text, field_label, data_type} dicts
    and returns each augmented with extracted_value.

    Args:
        responses: List of response dicts.

    Returns:
        Same list with 'extracted_value' key added to each dict.
    """
    for r in responses:
        r["extracted_value"] = extract_field_value(
            r.get("transcribed_text", ""),
            r.get("field_label", ""),
            r.get("data_type", "text"),
        )
    return responses
