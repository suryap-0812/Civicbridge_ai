"""
CivicBridge AI — FastAPI Application Entry Point
"""
from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import connect_to_mongo, close_mongo_connection
from app.routers import auth, export, sessions, tts

app = FastAPI(
    title="DocVoice",
    version="1.0.0",
    description=(
        "Voice-first AI backend for helping citizens fill government forms "
        "in their native language using OCR, Whisper STT, spaCy NLP, and gTTS."
    ),
)

# ---------------------------------------------------------------------------
# CORS
# ---------------------------------------------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Database lifecycle
# ---------------------------------------------------------------------------

@app.on_event("startup")
async def startup_db_client():
    await connect_to_mongo()


@app.on_event("shutdown")
async def shutdown_db_client():
    await close_mongo_connection()


# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------

app.include_router(auth.router,     prefix="/api/auth",     tags=["auth"])
app.include_router(sessions.router, prefix="/api/sessions", tags=["sessions"])
app.include_router(tts.router,      prefix="/api/tts",      tags=["tts"])
app.include_router(export.router,   prefix="/api/export",   tags=["export"])


# ---------------------------------------------------------------------------
# Health check
# ---------------------------------------------------------------------------

@app.get("/")
async def root():
    return {"message": "CivicBridge AI API is running", "version": "1.0.0"}


@app.get("/health")
async def health():
    return {"status": "ok"}
