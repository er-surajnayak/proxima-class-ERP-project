from fastapi import APIRouter

router = APIRouter(prefix="/teachers", tags=["teachers"])


@router.get("/")
async def get_teachers_overview() -> dict[str, str]:
    """Placeholder endpoint for teacher portal."""
    return {"role": "teacher", "status": "ready"}
