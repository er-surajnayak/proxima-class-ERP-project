from fastapi import APIRouter

from app.api.v1.endpoints import health, notes, parents, student_notes, students, teachers

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(notes.router)
api_router.include_router(student_notes.router)
api_router.include_router(teachers.router)
api_router.include_router(students.router)
api_router.include_router(parents.router)
