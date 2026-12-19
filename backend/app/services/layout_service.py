"""
Layout Detection Module — CivicBridge AI
Analyses the spatial structure of a government form image to detect
field labels and input areas using LayoutParser + OCR block positions.
Falls back to OCR-only heuristics when LayoutParser models are unavailable.
"""
from __future__ import annotations

import re
from typing import List, Dict

try:
    import layoutparser as lp  # type: ignore
    _LAYOUTPARSER_AVAILABLE = True
except ImportError:
    _LAYOUTPARSER_AVAILABLE = False


# ---------------------------------------------------------------------------
# Data type inference
# ---------------------------------------------------------------------------

_DATE_KW    = ("date", "dob", "birth", "born")
_PHONE_KW   = ("phone", "mobile", "contact", "number", "no", "tel")
_AADHAAR_KW = ("aadhaar", "aadhar", "uid", "aadhaar no", "aadhar no")
_PIN_KW     = ("pin", "postal", "zip", "pincode")
_NUM_KW     = ("age", "year", "amount", "income", "salary", "quantity")
_GENDER_KW  = ("gender", "sex")
_EMAIL_KW   = ("email", "e-mail", "mail")


def infer_data_type(label_text: str) -> str:
    """
    Infers the expected data type for a form field from its label.

    Args:
        label_text: The raw label text extracted from the form.

    Returns:
        One of: 'date', 'phone', 'aadhaar', 'pincode', 'number',
                'gender', 'email', 'text'.
    """
    lower = label_text.lower()
    if any(k in lower for k in _AADHAAR_KW):
        return "aadhaar"
    if any(k in lower for k in _DATE_KW):
        return "date"
    if any(k in lower for k in _PHONE_KW):
        return "phone"
    if any(k in lower for k in _PIN_KW):
        return "pincode"
    if any(k in lower for k in _NUM_KW):
        return "number"
    if any(k in lower for k in _GENDER_KW):
        return "gender"
    if any(k in lower for k in _EMAIL_KW):
        return "email"
    return "text"


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _is_likely_field_label(text: str) -> bool:
    """
    Returns True if the text looks like a form field label rather than
    body text or a heading.
    """
    text = text.strip()
    if len(text) < 2 or len(text) > 120:
        return False
    # Labels typically end with a colon, or are short noun phrases
    stopwords = {"the", "and", "of", "in", "to", "a", "an", "is", "are",
                 "be", "was", "for", "with", "on", "at", "this", "that"}
    words = text.lower().split()
    # Reject if majority of words are stopwords (body text pattern)
    if len(words) > 0 and sum(1 for w in words if w in stopwords) / len(words) > 0.6:
        return False
    return True


def _extract_nearby_ocr_text(block, ocr_blocks: List[Dict], padding: int = 10) -> str:
    """
    Returns concatenated OCR text for all blocks whose bounding boxes
    overlap with or are near the given LayoutParser block.
    """
    x1 = block.block.x_1 - padding
    y1 = block.block.y_1 - padding
    x2 = block.block.x_2 + padding
    y2 = block.block.y_2 + padding

    texts = []
    for ob in ocr_blocks:
        bx1 = ob["left"]
        by1 = ob["top"]
        bx2 = bx1 + ob["width"]
        by2 = by1 + ob["height"]
        if bx1 < x2 and bx2 > x1 and by1 < y2 and by2 > y1:
            texts.append(ob["text"])
    return " ".join(texts)


# ---------------------------------------------------------------------------
# OCR-only heuristic fallback
# ---------------------------------------------------------------------------

def _detect_fields_from_ocr(ocr_blocks: List[Dict]) -> List[Dict]:
    """
    Fallback field detector when LayoutParser is not available.
    Groups OCR blocks into likely labels based on text heuristics and
    vertical proximity.
    """
    fields: List[Dict] = []
    seen: set = set()

    for block in ocr_blocks:
        text = block["text"].strip()
        if not text or text.lower() in seen:
            continue
        if _is_likely_field_label(text):
            seen.add(text.lower())
            fields.append(
                {
                    "label": text.rstrip(":").strip(),
                    "data_type": infer_data_type(text),
                    "is_mandatory": True,
                    "bounding_box": {
                        "x": block["left"],
                        "y": block["top"],
                        "w": block["width"],
                        "h": block["height"],
                    },
                    "raw_ocr_text": text,
                }
            )

    return fields


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def detect_form_fields(
    image_path: str,
    ocr_blocks: List[Dict],
) -> List[Dict]:
    """
    Detects form field labels and their metadata from a form image.

    Uses LayoutParser with a PubLayNet model when available; falls back
    to OCR-only heuristics otherwise.

    Args:
        image_path:  Path to the preprocessed form image.
        ocr_blocks:  List of OCR text blocks (from ocr_service).

    Returns:
        List of field dicts: {label, data_type, is_mandatory, bounding_box, raw_ocr_text}
    """
    if not _LAYOUTPARSER_AVAILABLE:
        return _detect_fields_from_ocr(ocr_blocks)

    try:
        model = lp.Detectron2LayoutModel(
            config_path="lp://PubLayNet/faster_rcnn_R_50_FPN_3x/config",
            extra_config=["MODEL.ROI_HEADS.SCORE_THRESH_TEST", 0.6],
            label_map={
                0: "Text",
                1: "Title",
                2: "List",
                3: "Table",
                4: "Figure",
            },
        )
        image = lp.load_image(image_path)
        layout = model.detect(image)

        fields: List[Dict] = []
        for block in layout:
            if block.type not in ("Text", "Title"):
                continue
            nearby_text = _extract_nearby_ocr_text(block, ocr_blocks)
            if not nearby_text or not _is_likely_field_label(nearby_text):
                continue
            fields.append(
                {
                    "label": nearby_text.rstrip(":").strip(),
                    "data_type": infer_data_type(nearby_text),
                    "is_mandatory": True,
                    "bounding_box": {
                        "x": int(block.block.x_1),
                        "y": int(block.block.y_1),
                        "w": int(block.block.width),
                        "h": int(block.block.height),
                    },
                    "raw_ocr_text": nearby_text,
                }
            )

        return fields if fields else _detect_fields_from_ocr(ocr_blocks)

    except Exception:
        # Any model loading or inference failure falls back to heuristics
        return _detect_fields_from_ocr(ocr_blocks)
