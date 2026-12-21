from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.core.config import settings
from app.db.attendance_db import init_attendance_db


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize local attendance database on startup."""
    init_attendance_db()
    yield


app = FastAPI(title=settings.app_name, lifespan=lifespan)

allowed_origins = list(
    {
        settings.frontend_url,
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    }
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1")


@app.get("/")
async def root() -> dict[str, str]:
    """Root endpoint."""
    return {"message": f"Welcome to {settings.app_name}"}
