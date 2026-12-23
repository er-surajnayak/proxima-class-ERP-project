from fastapi import APIRouter

from app.api.v1.endpoints import (
    academic_calendar,
    auth,
    health,
    parents,
    students,
    teachers,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(teachers.router)
api_router.include_router(students.router)
api_router.include_router(parents.router)
api_router.include_router(academic_calendar.router)
