from fastapi import APIRouter

from app.api.v1.endpoints import (
    academic_calendar,
    attendance,
    auth,
    health,
    marks,
    materials,
    parents,
    student_notifications,
    students,
    teacher_hub,
    teachers,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(teachers.router)
api_router.include_router(students.router)
api_router.include_router(parents.router)
api_router.include_router(student_notifications.router)
api_router.include_router(academic_calendar.router)
api_router.include_router(attendance.router)
api_router.include_router(marks.router)
api_router.include_router(teacher_hub.router)
api_router.include_router(materials.router)
