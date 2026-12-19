"""
Export API Router — CivicBridge AI
Generates a filled-form PDF summary from collected session responses.
Uses reportlab for PDF generation. Falls back to a plain-text response
if reportlab is unavailable.
"""
from __future__ import annotations

import io
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response, JSONResponse
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.database import get_database

router = APIRouter()

try:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.units import cm
    from reportlab.platypus import (
        HRFlowable,
        Paragraph,
        SimpleDocTemplate,
        Spacer,
        Table,
        TableStyle,
    )
    _REPORTLAB_AVAILABLE = True
except ImportError:
    _REPORTLAB_AVAILABLE = False


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _build_pdf(session: dict, responses: list[dict]) -> bytes:
    """
    Builds a formatted A4 PDF summarising the completed form session.
    Returns raw PDF bytes.
    """
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=2 * cm,
        rightMargin=2 * cm,
        topMargin=2 * cm,
        bottomMargin=2 * cm,
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "Title",
        parent=styles["Heading1"],
        fontSize=20,
        textColor=colors.HexColor("#4F46E5"),
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "Subtitle",
        parent=styles["Normal"],
        fontSize=11,
        textColor=colors.HexColor("#64748B"),
        spaceAfter=12,
    )
    label_style = ParagraphStyle(
        "Label",
        parent=styles["Normal"],
        fontSize=9,
        textColor=colors.HexColor("#94A3B8"),
        fontName="Helvetica-Bold",
    )
    value_style = ParagraphStyle(
        "Value",
        parent=styles["Normal"],
        fontSize=12,
        textColor=colors.HexColor("#1E293B"),
        spaceAfter=2,
    )

    story = []

    # Header
    story.append(Paragraph("CivicBridge AI", title_style))
    story.append(Paragraph("Government Form — Completed Application", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#E2E8F0")))
    story.append(Spacer(1, 0.4 * cm))

    # Session metadata table
    meta = [
        ["Session ID", session.get("session_id", "—")],
        ["User ID",    session.get("user_id", "—")],
        ["Language",   session.get("language", "en").upper()],
        ["Submitted",  datetime.utcnow().strftime("%d %b %Y, %H:%M UTC")],
        ["Status",     session.get("status", "completed").title()],
    ]
    meta_table = Table(meta, colWidths=[4 * cm, 12 * cm])
    meta_table.setStyle(TableStyle([
        ("FONTNAME",    (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTNAME",    (1, 0), (1, -1), "Helvetica"),
        ("FONTSIZE",    (0, 0), (-1, -1), 9),
        ("TEXTCOLOR",   (0, 0), (0, -1), colors.HexColor("#64748B")),
        ("TEXTCOLOR",   (1, 0), (1, -1), colors.HexColor("#1E293B")),
        ("ROWBACKGROUNDS", (0, 0), (-1, -1), [colors.HexColor("#F8FAFC"), colors.white]),
        ("TOPPADDING",  (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(meta_table)
    story.append(Spacer(1, 0.6 * cm))
    story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#E2E8F0")))
    story.append(Spacer(1, 0.4 * cm))

    # Collected fields
    story.append(Paragraph("COLLECTED INFORMATION", ParagraphStyle(
        "SectionHeader",
        parent=styles["Normal"],
        fontSize=9,
        textColor=colors.HexColor("#94A3B8"),
        fontName="Helvetica-Bold",
        spaceAfter=8,
    )))

    responses_sorted = sorted(responses, key=lambda r: r.get("field_index", 0))
    for resp in responses_sorted:
        field_label = resp.get("field_label", "Field").upper()
        extracted_value = resp.get("extracted_value", "—")
        is_valid = resp.get("is_valid", True)
        validation_message = resp.get("validation_message", "")

        story.append(Paragraph(field_label, label_style))
        story.append(Paragraph(extracted_value or "—", value_style))

        if not is_valid and validation_message:
            story.append(Paragraph(
                f"⚠ {validation_message}",
                ParagraphStyle(
                    "Warning",
                    parent=styles["Normal"],
                    fontSize=8,
                    textColor=colors.HexColor("#EF4444"),
                ),
            ))

        story.append(HRFlowable(
            width="100%", thickness=0.5,
            color=colors.HexColor("#F1F5F9"),
            spaceAfter=6,
        ))

    # Footer
    story.append(Spacer(1, 1 * cm))
    story.append(Paragraph(
        "This document was auto-generated by CivicBridge AI. "
        "Please verify all details before official submission.",
        ParagraphStyle(
            "Footer",
            parent=styles["Normal"],
            fontSize=8,
            textColor=colors.HexColor("#94A3B8"),
            alignment=1,  # centre
        ),
    ))

    doc.build(story)
    buffer.seek(0)
    return buffer.read()


def _build_text_summary(session: dict, responses: list[dict]) -> str:
    """Plain-text fallback when reportlab is unavailable."""
    lines = [
        "CivicBridge AI — Completed Application",
        "=" * 40,
        f"Session ID : {session.get('session_id', '—')}",
        f"User ID    : {session.get('user_id', '—')}",
        f"Language   : {session.get('language', 'en').upper()}",
        f"Submitted  : {datetime.utcnow().strftime('%d %b %Y, %H:%M UTC')}",
        "",
        "Collected Fields",
        "-" * 40,
    ]
    for resp in sorted(responses, key=lambda r: r.get("field_index", 0)):
        lines.append(f"{resp.get('field_label', 'Field')}: {resp.get('extracted_value', '—')}")
    return "\n".join(lines)


# ---------------------------------------------------------------------------
# GET /{session_id}/pdf
# ---------------------------------------------------------------------------

@router.get("/{session_id}/pdf")
async def export_pdf(
    session_id: str,
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """
    Generates and returns a filled-form PDF for the completed session.
    Falls back to a JSON text summary if reportlab is not installed.
    """
    session = await db.form_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    if session.get("status") != "completed":
        raise HTTPException(
            status_code=400,
            detail="Session is not completed yet. Call POST /sessions/{id}/complete first.",
        )

    responses = await db.responses.find({"session_id": session_id}).to_list(100)
    for r in responses:
        r["_id"] = str(r["_id"])

    if _REPORTLAB_AVAILABLE:
        pdf_bytes = _build_pdf(session, responses)
        filename = f"civicbridge_{session_id[:8]}.pdf"
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )
    else:
        # Graceful fallback
        text = _build_text_summary(session, responses)
        return JSONResponse(
            content={"summary": text, "note": "Install reportlab for PDF export"},
            status_code=200,
        )


# ---------------------------------------------------------------------------
# GET /{session_id}/json  — structured JSON export
# ---------------------------------------------------------------------------

@router.get("/{session_id}/json")
async def export_json(
    session_id: str,
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """Returns a clean structured JSON export of the completed session."""
    session = await db.form_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    session["_id"] = str(session["_id"])
    responses = await db.responses.find({"session_id": session_id}).to_list(100)
    for r in responses:
        r["_id"] = str(r["_id"])

    return {
        "session": {k: str(v) if hasattr(v, "isoformat") else v for k, v in session.items()},
        "fields": sorted(responses, key=lambda r: r.get("field_index", 0)),
        "exported_at": datetime.utcnow().isoformat() + "Z",
    }
