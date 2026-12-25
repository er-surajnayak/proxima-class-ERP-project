from fastapi import Depends, APIRouter, Query
from app.api.deps import require_teacher
from fastapi.responses import Response

from app.schemas.marks import (
    AssessmentInfo,
    AuditLogEntry,
    BulkMarksInput,
    ClassStatistics,
    GradeRule,
    MarkRecord,
    StudentInfo,
    StudentReportSummary,
    SubjectInfo,
)
from app.services.marks_service import marks_service

router = APIRouter(prefix="/marks", tags=["Marks & Results"], dependencies=[Depends(require_teacher)])


@router.get("/subjects", response_model=list[SubjectInfo])
async def list_subjects() -> list[SubjectInfo]:
    return marks_service.list_subjects()


@router.get("/assessments", response_model=list[AssessmentInfo])
async def list_assessments(subject_id: str | None = Query(default=None)) -> list[AssessmentInfo]:
    return marks_service.list_assessments(subject_id=subject_id)


@router.get("/students", response_model=list[StudentInfo])
async def list_students() -> list[StudentInfo]:
    return marks_service.list_students()


@router.get("/grade-rules", response_model=list[GradeRule])
async def get_grade_rules() -> list[GradeRule]:
    return marks_service.get_grade_rules()


@router.put("/grade-rules", response_model=list[GradeRule])
async def update_grade_rules(rules: list[GradeRule]) -> list[GradeRule]:
    return marks_service.update_grade_rules(rules)


@router.get("/assessments/{assessment_id}/marks", response_model=list[MarkRecord])
async def get_assessment_marks(assessment_id: str) -> list[MarkRecord]:
    return marks_service.get_assessment_marks(assessment_id)


@router.put("/assessments/{assessment_id}/marks", response_model=list[MarkRecord])
async def upsert_assessment_marks(assessment_id: str, payload: BulkMarksInput) -> list[MarkRecord]:
    return marks_service.upsert_marks(assessment_id, payload.entries)


@router.post("/assessments/{assessment_id}/publish", response_model=AssessmentInfo)
async def publish_assessment(assessment_id: str, teacher_name: str = Query(default="Prof. Rithesh")) -> AssessmentInfo:
    return marks_service.publish_assessment(assessment_id, teacher_name=teacher_name)


@router.get("/audit-logs", response_model=list[AuditLogEntry])
async def get_audit_logs(assessment_id: str | None = Query(default=None)) -> list[AuditLogEntry]:
    return marks_service.get_audit_logs(assessment_id=assessment_id)


@router.get("/assessments/{assessment_id}/statistics", response_model=ClassStatistics)
async def get_class_statistics(assessment_id: str) -> ClassStatistics:
    return marks_service.get_class_statistics(assessment_id)


@router.get("/students/{student_id}/report", response_model=StudentReportSummary)
async def get_student_report(student_id: str, published_only: bool = Query(default=True)) -> StudentReportSummary:
    return marks_service.get_student_report(student_id, published_only=published_only)


@router.get("/students/{student_id}/report-card.pdf")
async def download_report_card_pdf(student_id: str) -> Response:
    pdf_bytes = marks_service.generate_report_card_pdf(student_id)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="report-card-{student_id}.pdf"'},
    )
