"""
Validation Module — CivicBridge AI
Applies rule-based checks to each collected form field value.
Returns (is_valid, error_message) tuples.
"""
from __future__ import annotations

import re
from datetime import datetime
from typing import Tuple, Dict, Callable, Optional


# ---------------------------------------------------------------------------
# Individual validators
# ---------------------------------------------------------------------------

def _validate_text(value: str) -> Tuple[bool, str]:
    if value.strip():
        return True, ""
    return False, "This field cannot be empty."


def _validate_name(value: str) -> Tuple[bool, str]:
    value = value.strip()
    if not value:
        return False, "Please provide a valid name."
    if not re.match(r"^[A-Za-z\u0900-\u097F\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F .\-']{2,100}$", value):
        return False, "Please provide a valid name."
    return True, ""


def _validate_date(value: str) -> Tuple[bool, str]:
    value = value.strip()
    for fmt in ("%d/%m/%Y", "%d-%m-%Y", "%d.%m.%Y"):
        try:
            parsed = datetime.strptime(value, fmt)
            if parsed.year < 1900 or parsed > datetime.now():
                return False, "Please provide a valid date."
            return True, ""
        except ValueError:
            continue
    return False, "Date must be in DD/MM/YYYY format."


def _validate_dob(value: str) -> Tuple[bool, str]:
    ok, msg = _validate_date(value)
    if not ok:
        return ok, msg
    for fmt in ("%d/%m/%Y", "%d-%m-%Y", "%d.%m.%Y"):
        try:
            parsed = datetime.strptime(value.strip(), fmt)
            age = (datetime.now() - parsed).days // 365
            if age < 0 or age > 120:
                return False, "Please provide a valid date of birth."
            return True, ""
        except ValueError:
            continue
    return False, "Please provide a valid date of birth."


def _validate_phone(value: str) -> Tuple[bool, str]:
    digits = re.sub(r"\D", "", value)
    if re.match(r"^[6-9]\d{9}$", digits):
        return True, ""
    return False, "Please provide a valid 10-digit Indian mobile number."


def _validate_aadhaar(value: str) -> Tuple[bool, str]:
    digits = re.sub(r"\D", "", value)
    if re.match(r"^\d{12}$", digits):
        return True, ""
    return False, "Aadhaar number must be exactly 12 digits."


def _validate_pincode(value: str) -> Tuple[bool, str]:
    if re.match(r"^[1-9]\d{5}$", value.strip()):
        return True, ""
    return False, "Please provide a valid 6-digit PIN code."


def _validate_number(value: str) -> Tuple[bool, str]:
    if value.strip().isdigit():
        return True, ""
    return False, "Please provide a valid number."


def _validate_gender(value: str) -> Tuple[bool, str]:
    norm = value.strip().lower()
    if norm in ("male", "female", "transgender"):
        return True, ""
    return False, "Please specify Male, Female, or Transgender."


def _validate_email(value: str) -> Tuple[bool, str]:
    if re.match(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$", value.strip()):
        return True, ""
    return False, "Please provide a valid email address."


def _validate_pan(value: str) -> Tuple[bool, str]:
    if re.match(r"^[A-Z]{5}[0-9]{4}[A-Z]$", value.strip().upper()):
        return True, ""
    return False, "Please provide a valid 10-character PAN (e.g., ABCDE1234F)."


def _validate_gstn(value: str) -> Tuple[bool, str]:
    if re.match(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$", value.strip().upper()):
        return True, ""
    return False, "Please provide a valid 15-character GST number."


def _validate_cin(value: str) -> Tuple[bool, str]:
    if re.match(r"^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-C][0-9]{6}$", value.strip().upper()):
        return True, ""
    return False, "Please provide a valid 21-character CIN (Corporate Identity Number)."


# ---------------------------------------------------------------------------
# Rule registry
# ---------------------------------------------------------------------------

VALIDATION_RULES: Dict[str, Callable[[str], Tuple[bool, str]]] = {
    "text":    _validate_text,
    "name":    _validate_name,
    "date":    _validate_date,
    "dob":     _validate_dob,
    "phone":   _validate_phone,
    "aadhaar": _validate_aadhaar,
    "pincode": _validate_pincode,
    "number":  _validate_number,
    "gender":  _validate_gender,
    "email":   _validate_email,
    "pan":     _validate_pan,
    "gstn":    _validate_gstn,
    "cin":     _validate_cin,
}


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def validate_field(value: str, data_type: str) -> Tuple[bool, str]:
    """
    Validates a collected field value against its expected data type rules.

    Args:
        value:     The collected field value string.
        data_type: One of the registered data type keys.

    Returns:
        (is_valid: bool, error_message: str)
        error_message is empty when is_valid is True.
    """
    if not value or not value.strip():
        return False, "This field cannot be empty."

    rule = VALIDATION_RULES.get(data_type, _validate_text)
    return rule(value)


def validate_all_fields(
    field_responses: list[Dict],
) -> Tuple[bool, list[Dict]]:
    """
    Validates a list of {field_label, data_type, extracted_value} dicts.

    Args:
        field_responses: List of field response dicts.

    Returns:
        (all_valid: bool, annotated_list)
        Each dict in annotated_list gets 'is_valid' and 'validation_message' added.
    """
    all_valid = True
    for r in field_responses:
        ok, msg = validate_field(
            r.get("extracted_value", ""),
            r.get("data_type", "text"),
        )
        r["is_valid"] = ok
        r["validation_message"] = msg
        if not ok:
            all_valid = False
    return all_valid, field_responses
