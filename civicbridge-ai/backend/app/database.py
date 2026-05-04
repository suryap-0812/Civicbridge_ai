"""
MongoDB Database Connection — CivicBridge AI
Manages the async Motor client lifecycle for FastAPI startup/shutdown events.
"""
from __future__ import annotations

import os
from typing import Optional

import motor.motor_asyncio  # type: ignore

# ---------------------------------------------------------------------------
# Module-level state
# ---------------------------------------------------------------------------

_client: Optional[motor.motor_asyncio.AsyncIOMotorClient] = None
_db = None


async def connect_to_mongo() -> None:
    """
    Creates the Motor client and pings the server to confirm connectivity.
    Called from FastAPI startup event.
    """
    global _client, _db
    uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
    db_name = os.getenv("MONGODB_DB_NAME", "civicbridge")

    _client = motor.motor_asyncio.AsyncIOMotorClient(uri)
    _db = _client[db_name]

    # Lightweight connectivity check
    await _client.admin.command("ping")
    print(f"[DB] Connected to MongoDB: {db_name}")


async def close_mongo_connection() -> None:
    """
    Closes the Motor client. Called from FastAPI shutdown event.
    """
    global _client
    if _client:
        _client.close()
        print("[DB] MongoDB connection closed.")


async def get_database():
    """
    Returns the active database instance.

    Raises:
        RuntimeError: If called before connect_to_mongo().
    """
    if _db is None:
        raise RuntimeError(
            "Database is not connected. "
            "Ensure connect_to_mongo() is called during startup."
        )
    return _db
