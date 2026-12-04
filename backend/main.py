"""
LifeSphere AI — FastAPI entry point
"""

from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import text
from utils.database import get_db
from routers import documents, chat, analytics, timeline, reminders, search, photos, dashboard, auth, sentiment, lifegrid, graph, subscriptions, circles, journal

app = FastAPI(
    title="LifeSphere — Intelligent Living & Household Management Platform",
    description="Unified Personal Intelligence + GRIDMIND (Energy Intelligence) + Safe-to-Save (Financial Intelligence) + Space Intelligence, connected by the Adaptive Household Twin",
    version="2.0.0",
)

import os

frontend_url = os.getenv("FRONTEND_URL")

origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3001",
]

if frontend_url:
    clean_url = frontend_url.rstrip("/")
    if clean_url not in origins:
        origins.append(clean_url)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)


@app.get("/health", tags=["System"])
def health_check():
    """Confirms the API server is running."""
    return {"status": "ok"}


@app.get("/health/db", tags=["System"])
def db_health_check(db: Session = Depends(get_db)):
    """Confirms the API server can talk to the PostgreSQL database."""
    try:
        # Run a simple, fast query to verify database connection
        db.execute(text("SELECT 1"))
        return {"status": "ok", "database": "connected"}
    except Exception as e:
        raise HTTPException(
            status_code=503,
            detail=f"Database connection failed: {str(e)}"
        )

# Register endpoints routers
app.include_router(auth.router)
app.include_router(sentiment.router)
app.include_router(documents.router)
app.include_router(chat.router)
app.include_router(analytics.router)
app.include_router(timeline.router)
app.include_router(reminders.router)
app.include_router(search.router)
app.include_router(photos.router)
app.include_router(dashboard.router)
app.include_router(lifegrid.router)
app.include_router(graph.router)
app.include_router(subscriptions.router)
app.include_router(circles.router)
app.include_router(journal.router)


