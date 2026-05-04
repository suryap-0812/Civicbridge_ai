"""
Pydantic models for form session documents — CivicBridge AI
"""
from __future__ import annotations

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field
import uuid


class FormSessionCreate(BaseModel):
    user_id: str
    language: str = "en"


class FormSession(BaseModel):
    session_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    form_image_path: Optional[str] = None
    status: str = "active"          # active | completed | expired
    language: str = "en"
    current_field_index: int = 0
    total_fields: int = 0
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        populate_by_name = True
