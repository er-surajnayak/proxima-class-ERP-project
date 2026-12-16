from fastapi import APIRouter

router = APIRouter(prefix="/parents", tags=["parents"])


@router.get("/")
async def get_parents_overview() -> dict[str, str]:
    """Placeholder endpoint for parent portal."""
    return {"role": "parent", "status": "ready"}
