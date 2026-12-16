from fastapi import APIRouter

router = APIRouter(prefix="/students", tags=["students"])


@router.get("/")
async def get_students_overview() -> dict[str, str]:
    """Placeholder endpoint for student portal."""
    return {"role": "student", "status": "ready"}
