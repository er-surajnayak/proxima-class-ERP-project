from fastapi import APIRouter

from app.api.v1.endpoints import health, materials, parents, students, teachers

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(teachers.router)
api_router.include_router(students.router)
api_router.include_router(parents.router)
api_router.include_router(materials.router)
