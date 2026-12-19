"""
Gemini Service Module — CivicBridge AI
Integrates with Google Gemini 1.5 Flash to extract form fields from an image
and generate regional language explanations for the user.
"""
import json
import os
from typing import List, Dict

from pydantic import BaseModel, Field

try:
    from google import genai
    from google.genai import types
    _GENAI_AVAILABLE = True
except ImportError:
    _GENAI_AVAILABLE = False


# ---------------------------------------------------------------------------
# Pydantic Schemas for Structured JSON Output
# ---------------------------------------------------------------------------

class FormField(BaseModel):
    label: str = Field(description="The exact text of the field label from the form")
    data_type: str = Field(description="One of: text, date, phone, aadhaar, pincode, number, gender, email")
    is_mandatory: bool = Field(description="True if the field is marked as required or mandatory")
    explanation: str = Field(description="A clear, conversational explanation in the requested regional language detailing what the user should provide for this field.")

class FormExtraction(BaseModel):
    form_summary: str = Field(description="A clear, conversational summary in the requested regional language explaining the overall purpose of the form and what information the user will need to provide. Example for English: 'This is a Ration Card Application Form. I will need to ask you for your name, age, address, and family details.'")
    fields: list[FormField]


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def extract_form_fields(ocr_text: str, language: str) -> List[Dict]:
    """
    Analyzes the extracted OCR text from a form using Gemini and returns a structured list of fields.
    Each field includes a conversational explanation in the target language.
    
    Args:
        ocr_text: The raw text extracted from the form image using OCR.
        language: Regional language code (e.g., 'en', 'hi', 'ta', 'te').
        
    Returns:
        List of dictionaries containing field metadata.
    """
    if not _GENAI_AVAILABLE:
        raise RuntimeError("google-genai SDK is not installed.")

    # Initialize client (automatically uses GEMINI_API_KEY from environment)
    client = genai.Client()

    # Create the extraction prompt
    prompt = f"""
    You are an expert document parsing AI specialized in Indian banking and government forms. 
    Analyze the provided OCR text extracted from an intake form (SBI Non-Individual Account Opening Form or similar).
    Extract all the logical input fields that a user needs to fill out.

    OCR TEXT:
    ---
    {ocr_text}
    ---
    Extract all the logical input fields that a user needs to fill out.

    CRITICAL INSTRUCTIONS TO PREVENT HALLUCINATIONS AND JUNK FIELDS:
    1. DO NOT extract any fields from "For Office Use Only", "Branch Use Only", or "Bank Use Only" sections.
    2. CHARACTER GRIDS: Many fields (e.g., Name of the Entity, PAN, GSTN, Address) use a row of individual boxes for each character. 
       Identify these grids and merge them into ONE single logical field. For example, a 40-box grid for entity name should be extracted as "Name of the Entity".
    3. CHECKBOXES: Treat multiple checkboxes for a single question as ONE single field.
       Example: "Address Type: [ ] Residential [ ] Business" should be extracted as "Address Type". 
       The explanation should mention the options available.
    4. LABELS: Use the exact label text from the form. For the SBI form, common labels are "Name of the Entity", "Date of Commencement of Business", "PAN", "GSTN", "Address Line 1", etc.
    5. DATA TYPES: Map fields to one of these types: text, date, phone, aadhaar, pincode, number, gender, email, pan, gstn, cin.
    6. MANDATORY FIELDS: Fields marked with an asterisk (*) or explicitly required must have is_mandatory set to true.
    7. ONLY APPLICANT FIELDS: Only extract fields that the applicant needs to fill. Ignore instructional text, terms, and conditions.
    8. ABSOLUTELY NO HALLUCINATIONS: If a field is not clearly visible, or if you are unsure about its label, DO NOT include it. 
       Do not invent fields like "Father's Name" if it's not on this specific form.
    9. EXPLANATIONS: Provide a clear, conversational explanation in the '{language}' language. 
       This will be spoken via TTS. For character grids, explain that the user should state the full value. 
       For checkboxes, explain that they need to choose one option.
    
    First, provide a 'form_summary': A clear, conversational summary in the '{language}' language explaining the overall purpose of the form (e.g., 'This is an SBI Account Opening Form for Non-Individuals...') and what documents/info the user will need (e.g., PAN, GSTN, Address details). Always ensure this summary is completely translated into '{language}'.

    Then, for each logical field you extracted, provide the label, data_type, is_mandatory, and explanation in '{language}'.
    """

    try:
        # Attempt to generate content with primary model (Gemma)
        try:
            response = client.models.generate_content(
                model='gemma-4-31b-it',
                contents=[prompt],
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=FormExtraction,
                    temperature=0.1,
                )
            )
        except Exception as primary_err:
            print(f"[Gemini Service] Primary model (Gemma) failed: {primary_err}. Falling back to Gemini Flash.")
            # Fallback to Gemini Flash if Gemma is overloaded or fails
            response = client.models.generate_content(
                model='gemini-1.5-flash',
                contents=[prompt],
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=FormExtraction,
                    temperature=0.1,
                )
            )
        
        # Log the raw response for debugging
        print(f"[Gemini Service] Raw response: {response.text[:200]}...")
        
        # Parse the JSON response
        try:
            data = json.loads(response.text)
        except json.JSONDecodeError:
            # Fallback: try to extract JSON from markdown blocks if present
            import re
            match = re.search(r"```json\s*(.*?)\s*```", response.text, re.DOTALL)
            if match:
                data = json.loads(match.group(1))
            else:
                raise
                
        form_summary = data.get("form_summary", "Let's begin filling out the form.")
        fields = data.get("fields", [])
        
        # Inject the field_index required by the app state
        for i, field in enumerate(fields):
            field["field_index"] = i
            
        return {"form_summary": form_summary, "fields": fields}

    except Exception as e:
        print(f"[Gemini Service] Error extracting fields: {e}")
        # Fallback to a safe minimum if API fails
        raise RuntimeError(f"Failed to extract fields with Gemini: {e}")
