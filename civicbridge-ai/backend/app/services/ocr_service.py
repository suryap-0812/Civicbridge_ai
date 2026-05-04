"""
OCR Module — CivicBridge AI
Uses Tesseract 5.x via pytesseract to extract text blocks with
position metadata from preprocessed government form images.
"""
import pytesseract
from PIL import Image
import numpy as np
from typing import List, Dict


# Language code mapping: app language codes → Tesseract lang codes
LANGUAGE_MAP: Dict[str, str] = {
    "en": "eng",
    "ta": "tam",
    "hi": "hin",
    "te": "tel",
    "kn": "kan",
    "ml": "mal",
}


def extract_text_blocks(
    image: np.ndarray,
    lang: str = "en",
) -> List[Dict]:
    """
    Extracts text blocks from a preprocessed form image using Tesseract OCR.

    Each block contains the recognized text, its bounding box coordinates
    on the original image, and a confidence score.

    Args:
        image:  Preprocessed image as a NumPy array.
        lang:   Application language code (e.g., 'en', 'ta', 'hi').

    Returns:
        List of dicts with keys: text, left, top, width, height, confidence.
    """
    tesseract_lang = LANGUAGE_MAP.get(lang, "eng")
    pil_image = Image.fromarray(image)

    data = pytesseract.image_to_data(
        pil_image,
        lang=tesseract_lang,
        output_type=pytesseract.Output.DICT,
        config="--psm 6",  # Assume a uniform block of text
    )

    blocks: List[Dict] = []
    n_boxes = len(data["text"])

    for i in range(n_boxes):
        conf = int(data["conf"][i])
        text = data["text"][i].strip()
        if conf > 30 and text:
            blocks.append(
                {
                    "text": text,
                    "left": data["left"][i],
                    "top": data["top"][i],
                    "width": data["width"][i],
                    "height": data["height"][i],
                    "confidence": conf,
                }
            )

    return blocks


def get_full_text(image: np.ndarray, lang: str = "en") -> str:
    """
    Returns the full extracted text from the form image as a single string.

    Useful for debugging or quick previews.

    Args:
        image: Preprocessed image as NumPy array.
        lang:  Application language code.

    Returns:
        Full OCR text as a string.
    """
    tesseract_lang = LANGUAGE_MAP.get(lang, "eng")
    pil_image = Image.fromarray(image)
    return pytesseract.image_to_string(pil_image, lang=tesseract_lang)
