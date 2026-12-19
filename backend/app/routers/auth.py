"""
Auth API Router — CivicBridge AI
Implements JWT-based authentication:
  POST /auth/register  — create account
  POST /auth/login     — returns access token
  GET  /auth/me        — returns current user (requires Bearer token)
"""
from __future__ import annotations

import os
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from motor.motor_asyncio import AsyncIOMotorDatabase
from jose import JWTError, jwt
import bcrypt
from pydantic import BaseModel

from app.database import get_database

router = APIRouter()
security = HTTPBearer()

# ---------------------------------------------------------------------------
# Config — read from environment with safe defaults for development
# ---------------------------------------------------------------------------

SECRET_KEY = os.getenv("JWT_SECRET_KEY", "civicbridge-dev-secret-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))  # 24 h

ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))  # 24 h


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------

class UserRegister(BaseModel):
    username: str
    password: str
    language: str = "en"
    full_name: Optional[str] = None


class UserLogin(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str
    language: str


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _hash_password(plain: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(plain.encode('utf-8'), salt).decode('utf-8')


def _verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode('utf-8'), hashed.encode('utf-8'))


def _create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncIOMotorDatabase = Depends(get_database),
) -> dict:
    """
    Dependency that validates the Bearer JWT and returns the user document.
    Raises 401 on invalid/expired tokens.
    """
    token = credentials.credentials
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if not username:
            raise ValueError("Missing sub claim")
    except (JWTError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = await db.users.find_one({"username": username})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


# ---------------------------------------------------------------------------
# POST /register
# ---------------------------------------------------------------------------

@router.post("/register", status_code=201)
async def register(
    body: UserRegister,
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """Creates a new user account. Usernames must be unique."""
    existing = await db.users.find_one({"username": body.username})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username already registered",
        )

    user_doc = {
        "username": body.username,
        "hashed_password": _hash_password(body.password),
        "language": body.language,
        "full_name": body.full_name or "",
        "created_at": datetime.utcnow(),
    }
    await db.users.insert_one(user_doc)

    token = _create_access_token({"sub": body.username})
    return TokenResponse(
        access_token=token,
        username=body.username,
        language=body.language,
    )


# ---------------------------------------------------------------------------
# POST /login
# ---------------------------------------------------------------------------

@router.post("/login")
async def login(
    body: UserLogin,
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    """Authenticates a user and returns a JWT access token."""
    user = await db.users.find_one({"username": body.username})
    if not user or not _verify_password(body.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )

    token = _create_access_token({"sub": body.username})
    return TokenResponse(
        access_token=token,
        username=body.username,
        language=user.get("language", "en"),
    )


# ---------------------------------------------------------------------------
# GET /me
# ---------------------------------------------------------------------------

@router.get("/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    """Returns the authenticated user's profile."""
    return {
        "username": current_user["username"],
        "full_name": current_user.get("full_name", ""),
        "language": current_user.get("language", "en"),
        "created_at": current_user.get("created_at"),
    }
