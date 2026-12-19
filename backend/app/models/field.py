"""
Pydantic models for extracted form fields — CivicBridge AI
"""
from __future__ import annotations

from typing import Optional, Dict
from pydantic import BaseModel


class BoundingBox(BaseModel):
    x: int
    y: int
    w: int
    h: int


class FormField(BaseModel):
    field_index: int
    label: str
    data_type: str = "text"   # text | date | phone | number | aadhaar | pincode | gender | email
    is_mandatory: bool = True
    bounding_box: Optional[BoundingBox] = None
    raw_ocr_text: Optional[str] = None


class ExtractedFields(BaseModel):
    session_id: str
    fields: list[FormField]
