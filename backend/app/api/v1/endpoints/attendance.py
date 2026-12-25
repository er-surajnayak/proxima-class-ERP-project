from datetime import date
from typing import Optional

from fastapi import Depends, APIRouter, HTTPException, Query
from app.api.deps import require_teacher
from fastapi.responses import Response

from app.schemas.attendance import (
    AttendanceSettings,
    CorrectAttendanceRequest,
    MarkAttendanceRequest,
)
from app.services.attendance_service import attendance_service

router = APIRouter(prefix="/teachers/attendance", tags=["teachers-attendance"], dependencies=[Depends(require_teacher)])


@router.get("/classes")
async def list_classes():
    return {"classes": attendance_service.get_classes()}


@router.get("/students")
async def list_students(class_id: Optional[str] = None):
    return {"students": attendance_service.get_students(class_id)}


@router.get("/session")
async def get_session_attendance(
    class_id: str,
    target_date: date = Query(default_factory=date.today, alias="date"),
    session: str = "Morning",
):
    return {
        "class_id": class_id,
        "date": target_date,
        "session": session,
        "records": attendance_service.get_records_for_session(class_id, target_date, session),
    }


@router.post("/mark")
async def mark_attendance(payload: MarkAttendanceRequest):
    """FR-09 & FR-14: Mark student attendance and notify parents if absent and enabled."""
    return attendance_service.mark_attendance(payload)


@router.put("/correct")
async def correct_attendance(payload: CorrectAttendanceRequest):
    """FR-10 & FR-14: Correct attendance with mandatory audit log."""
    try:
        return attendance_service.correct_attendance(payload)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/summary")
async def get_attendance_summary(
    class_id: str,
    period: str = Query(default="weekly", pattern="^(daily|weekly|monthly)$"),
    target_date: Optional[date] = Query(default=None, alias="date"),
):
    """FR-11 & FR-12: Daily/weekly/monthly summaries with threshold flagging."""
    return attendance_service.get_summary(class_id, period, target_date)


@router.get("/export/csv")
async def export_attendance_csv(
    class_id: str,
    period: str = Query(default="weekly", pattern="^(daily|weekly|monthly)$"),
    target_date: Optional[date] = Query(default=None, alias="date"),
):
    """FR-13: Export attendance report as CSV."""
    csv_data = attendance_service.export_csv(class_id, period, target_date)
    filename = f"attendance_{class_id}_{period}.csv"
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/export/pdf")
async def export_attendance_pdf(
    class_id: str,
    period: str = Query(default="weekly", pattern="^(daily|weekly|monthly)$"),
    target_date: Optional[date] = Query(default=None, alias="date"),
):
    """FR-13: Export attendance report as PDF."""
    pdf_bytes = attendance_service.export_pdf(class_id, period, target_date)
    filename = f"attendance_{class_id}_{period}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/audit-logs")
async def get_audit_logs():
    """FR-10: Retrieve attendance correction audit logs."""
    return {"logs": attendance_service.audit_logs}


@router.get("/settings")
async def get_settings():
    """FR-12 & FR-14: Get attendance threshold & parent notification settings."""
    return attendance_service.settings


@router.put("/settings")
async def update_settings(payload: AttendanceSettings):
    """FR-12 & FR-14: Update attendance threshold & parent notification settings."""
    attendance_service.settings = payload
    return attendance_service.settings


@router.get("/notifications")
async def get_notifications():
    """FR-14: Get sent parent absence notifications."""
    return {"notifications": attendance_service.notifications}
