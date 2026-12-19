"""
Image Preprocessing Module — CivicBridge AI
Applies grayscale, binarization, deskewing, and noise removal
to government form images before OCR.
"""
import cv2
import numpy as np
from pathlib import Path


def preprocess_form_image(image_path: str) -> np.ndarray:
    """
    Full preprocessing pipeline for government form images.
    Applies grayscale, binarization, deskew, and noise removal.

    Args:
        image_path: Path to the raw form image file.

    Returns:
        Preprocessed image as a NumPy array (grayscale, uint8).
    """
    img = cv2.imread(str(image_path))
    if img is None:
        raise ValueError(f"Could not read image at path: {image_path}")

    # Convert to grayscale
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    # Rescale if too small (Tesseract works better with higher resolution)
    height, width = gray.shape
    if width < 1800:
        scale_factor = 1800 / width
        gray = cv2.resize(gray, None, fx=scale_factor, fy=scale_factor, interpolation=cv2.INTER_LANCZOS4)

    # Adaptive thresholding for binarization (larger block size for robustness)
    binary = cv2.adaptiveThreshold(
        gray,
        255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY,
        31, # Increased from 11
        2,
    )

    # Noise removal (only if necessary, using a light touch)
    denoised = cv2.medianBlur(binary, 3)

    # Deskew using minAreaRect
    deskewed = deskew_image(denoised)

    return deskewed


def deskew_image(image: np.ndarray) -> np.ndarray:
    """
    Corrects rotation in scanned or photographed form images.
    Handles tilts up to approximately ±45 degrees.

    Args:
        image: Grayscale binary image as NumPy array.

    Returns:
        Rotation-corrected image as NumPy array.
    """
    coords = np.column_stack(np.where(image > 0))
    if len(coords) == 0:
        return image

    angle = cv2.minAreaRect(coords)[-1]
    if angle < -45:
        angle = -(90 + angle)
    else:
        angle = -angle

    (h, w) = image.shape[:2]
    center = (w // 2, h // 2)
    M = cv2.getRotationMatrix2D(center, angle, 1.0)
    rotated = cv2.warpAffine(
        image,
        M,
        (w, h),
        flags=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_REPLICATE,
    )
    return rotated


def save_preprocessed_image(image: np.ndarray, output_path: str) -> str:
    """
    Saves the preprocessed image to disk for debugging or further use.

    Args:
        image: Preprocessed image array.
        output_path: Destination file path.

    Returns:
        The output path string.
    """
    cv2.imwrite(str(output_path), image)
    return str(output_path)
