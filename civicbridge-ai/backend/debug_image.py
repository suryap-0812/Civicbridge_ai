import sys
import os
from app.services import image_processor, ocr_service

def debug_image(image_path):
    print(f"Analyzing: {image_path}")
    if not os.path.exists(image_path):
        print("Error: Path does not exist")
        return

    try:
        # Step 1: Preprocess
        print("Step 1: Preprocessing...")
        preprocessed = image_processor.preprocess_form_image(image_path)
        
        # Save preprocessed for inspection
        debug_path = "debug_preprocessed.png"
        image_processor.save_preprocessed_image(preprocessed, debug_path)
        print(f"Preprocessed image saved to: {debug_path}")

        # Step 2: OCR
        print("Step 2: Running OCR...")
        ocr_text = ocr_service.get_full_text(preprocessed, "en")
        print(f"OCR extracted {len(ocr_text)} characters.")
        
        if len(ocr_text) < 50:
            print("WARNING: Very little text extracted. Preprocessing might be too aggressive.")
            print("OCR Text Snippet:", ocr_text)
        else:
            print("OCR Text Snippet:", ocr_text[:200], "...")

    except Exception as e:
        print(f"Error during processing: {e}")

if __name__ == "__main__":
    test_img = "app/images_form/Pasted image.png"
    debug_image(test_img)
