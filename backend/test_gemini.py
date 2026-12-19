import os
from dotenv import load_dotenv
load_dotenv()

from app.services import gemini_service, ocr_service, image_processor
import sys

# Provide a path to a test image
try:
    image_path = "app/images_form/Pasted image.png"
    preprocessed = image_processor.preprocess_form_image(image_path)
    ocr_text = ocr_service.get_full_text(preprocessed, "en")
    print("OCR Text Extracted:", len(ocr_text), "characters")
    print(gemini_service.extract_form_fields(ocr_text, "en"))
except Exception as e:
    print("Error:", e)
