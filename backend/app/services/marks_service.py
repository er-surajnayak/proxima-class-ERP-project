from datetime import datetime, timezone
from io import BytesIO
from uuid import uuid4

from fastapi import HTTPException, status
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.schemas.marks import (
    AssessmentInfo,
    AuditLogEntry,
    ClassStatistics,
    GradeRule,
    MarkEntryInput,
    MarkRecord,
    StudentInfo,
    StudentReportSummary,
    StudentResultItem,
    SubjectInfo,
)


class MarksService:
    """In-memory service for Marks & Results (FR-15 through FR-19)."""

    def __init__(self) -> None:
        self.grade_rules: list[GradeRule] = [
            GradeRule(grade="A+", min_percentage=90, max_percentage=100, remark="Outstanding"),
            GradeRule(grade="A", min_percentage=80, max_percentage=89.99, remark="Excellent"),
            GradeRule(grade="B+", min_percentage=70, max_percentage=79.99, remark="Very Good"),
            GradeRule(grade="B", min_percentage=60, max_percentage=69.99, remark="Good"),
            GradeRule(grade="C", min_percentage=50, max_percentage=59.99, remark="Satisfactory"),
            GradeRule(grade="D", min_percentage=40, max_percentage=49.99, remark="Pass"),
            GradeRule(grade="F", min_percentage=0, max_percentage=39.99, remark="Needs Improvement"),
        ]

        self.subjects: dict[str, SubjectInfo] = {
            "sub-cs301": SubjectInfo(
                id="sub-cs301",
                code="CS301",
                name="Data Structures & Algorithms",
                class_name="B.Tech CSE - Sem 5",
                teacher_name="Prof. Rithesh",
            ),
            "sub-cs302": SubjectInfo(
                id="sub-cs302",
                code="CS302",
                name="Database Management Systems",
                class_name="B.Tech CSE - Sem 5",
                teacher_name="Prof. Rithesh",
            ),
            "sub-cs303": SubjectInfo(
                id="sub-cs303",
                code="CS303",
                name="Operating Systems",
                class_name="B.Tech CSE - Sem 5",
                teacher_name="Prof. Rithesh",
            ),
        }

        self.assessments: dict[str, AssessmentInfo] = {
            "asm-1": AssessmentInfo(
                id="asm-1",
                subject_id="sub-cs301",
                title="Mid-Term Examination",
                max_marks=100,
                weightage=40,
                status="draft",
            ),
            "asm-2": AssessmentInfo(
                id="asm-2",
                subject_id="sub-cs302",
                title="Mid-Term Examination",
                max_marks=50,
                weightage=30,
                status="published",
                published_at=datetime(2026, 12, 10, 10, 30, tzinfo=timezone.utc),
                published_by="Prof. Rithesh",
            ),
            "asm-3": AssessmentInfo(
                id="asm-3",
                subject_id="sub-cs303",
                title="Lab Practical Assessment",
                max_marks=25,
                weightage=20,
                status="draft",
            ),
        }

        self.students: dict[str, StudentInfo] = {
            "stu-1": StudentInfo(id="stu-1", roll_no="23CSE001", name="Aarav Sharma", class_name="B.Tech CSE - Sem 5"),
            "stu-2": StudentInfo(id="stu-2", roll_no="23CSE002", name="Diya Nair", class_name="B.Tech CSE - Sem 5"),
            "stu-3": StudentInfo(id="stu-3", roll_no="23CSE003", name="Kabir Verma", class_name="B.Tech CSE - Sem 5"),
            "stu-4": StudentInfo(id="stu-4", roll_no="23CSE004", name="Meera Iyer", class_name="B.Tech CSE - Sem 5"),
            "stu-5": StudentInfo(id="stu-5", roll_no="23CSE005", name="Rohan Kulkarni", class_name="B.Tech CSE - Sem 5"),
        }

        # Keyed by (assessment_id, student_id)
        self.marks: dict[tuple[str, str], dict] = {}
        self.audit_logs: list[AuditLogEntry] = []

        self._seed_initial_marks()

    def _seed_initial_marks(self) -> None:
        now = datetime(2026, 12, 10, 9, 0, tzinfo=timezone.utc)
        initial_data = [
            ("asm-1", "stu-1", 88.0),
            ("asm-1", "stu-2", 94.0),
            ("asm-1", "stu-3", 67.0),
            ("asm-1", "stu-4", 76.0),
            ("asm-1", "stu-5", 35.0),
            ("asm-2", "stu-1", 44.0),
            ("asm-2", "stu-2", 48.0),
            ("asm-2", "stu-3", 36.0),
            ("asm-2", "stu-4", 41.0),
            ("asm-2", "stu-5", 29.0),
        ]
        for asm_id, stu_id, score in initial_data:
            self.marks[(asm_id, stu_id)] = {
                "id": f"mrk-{uuid4().hex[:8]}",
                "assessment_id": asm_id,
                "student_id": stu_id,
                "marks_obtained": score,
                "updated_at": now,
                "updated_by": "Prof. Rithesh",
            }

    def calculate_grade(self, percentage: float) -> str:
        for rule in sorted(self.grade_rules, key=lambda r: r.min_percentage, reverse=True):
            if rule.min_percentage <= percentage <= rule.max_percentage:
                return rule.grade
        return "F"

    def list_subjects(self) -> list[SubjectInfo]:
        return list(self.subjects.values())

    def list_assessments(self, subject_id: str | None = None) -> list[AssessmentInfo]:
        items = list(self.assessments.values())
        if subject_id:
            items = [a for a in items if a.subject_id == subject_id]
        return items

    def list_students(self) -> list[StudentInfo]:
        return list(self.students.values())

    def get_grade_rules(self) -> list[GradeRule]:
        return self.grade_rules

    def update_grade_rules(self, rules: list[GradeRule]) -> list[GradeRule]:
        if not rules:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="At least one grade rule is required.")
        self.grade_rules = rules
        return self.grade_rules

    def get_assessment_marks(self, assessment_id: str) -> list[MarkRecord]:
        assessment = self.assessments.get(assessment_id)
        if not assessment:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assessment not found.")

        records: list[MarkRecord] = []
        for stu in self.students.values():
            entry = self.marks.get((assessment_id, stu.id))
            if entry is None:
                continue
            pct = round((entry["marks_obtained"] / assessment.max_marks) * 100, 2)
            records.append(
                MarkRecord(
                    id=entry["id"],
                    assessment_id=assessment_id,
                    student_id=stu.id,
                    student_name=stu.name,
                    roll_no=stu.roll_no,
                    marks_obtained=entry["marks_obtained"],
                    max_marks=assessment.max_marks,
                    percentage=pct,
                    grade=self.calculate_grade(pct),
                    updated_at=entry["updated_at"],
                    updated_by=entry["updated_by"],
                )
            )
        return records

    def upsert_marks(self, assessment_id: str, entries: list[MarkEntryInput]) -> list[MarkRecord]:
        assessment = self.assessments.get(assessment_id)
        if not assessment:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assessment not found.")

        if assessment.status == "published":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot edit marks after results have been published.",
            )

        now = datetime.now(timezone.utc)
        for item in entries:
            student = self.students.get(item.student_id)
            if not student:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Student {item.student_id} not found.")

            if item.marks_obtained < 0 or item.marks_obtained > assessment.max_marks:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=f"Marks for {student.name} ({item.marks_obtained}) must be between 0 and {assessment.max_marks}.",
                )

            key = (assessment_id, item.student_id)
            existing = self.marks.get(key)
            old_marks = existing["marks_obtained"] if existing else None

            if existing is None or old_marks != item.marks_obtained:
                self.audit_logs.insert(
                    0,
                    AuditLogEntry(
                        id=f"log-{uuid4().hex[:8]}",
                        assessment_id=assessment_id,
                        assessment_title=assessment.title,
                        student_id=student.id,
                        student_name=student.name,
                        old_marks=old_marks,
                        new_marks=item.marks_obtained,
                        changed_by=item.teacher_name,
                        changed_at=now,
                        reason=item.reason or ("Updated marks" if old_marks is not None else "Initial entry"),
                    ),
                )

            self.marks[key] = {
                "id": existing["id"] if existing else f"mrk-{uuid4().hex[:8]}",
                "assessment_id": assessment_id,
                "student_id": item.student_id,
                "marks_obtained": item.marks_obtained,
                "updated_at": now,
                "updated_by": item.teacher_name,
            }

        return self.get_assessment_marks(assessment_id)

    def publish_assessment(self, assessment_id: str, teacher_name: str = "Prof. Rithesh") -> AssessmentInfo:
        assessment = self.assessments.get(assessment_id)
        if not assessment:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assessment not found.")
        assessment.status = "published"
        assessment.published_at = datetime.now(timezone.utc)
        assessment.published_by = teacher_name
        return assessment

    def get_audit_logs(self, assessment_id: str | None = None) -> list[AuditLogEntry]:
        if assessment_id:
            return [log for log in self.audit_logs if log.assessment_id == assessment_id]
        return self.audit_logs

    def get_class_statistics(self, assessment_id: str) -> ClassStatistics:
        assessment = self.assessments.get(assessment_id)
        if not assessment:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assessment not found.")
        subject = self.subjects[assessment.subject_id]
        records = self.get_assessment_marks(assessment_id)

        if not records:
            return ClassStatistics(
                assessment_id=assessment_id,
                assessment_title=assessment.title,
                subject_name=subject.name,
                max_marks=assessment.max_marks,
                total_students=len(self.students),
                evaluated_students=0,
                average_marks=0,
                average_percentage=0,
                highest_marks=0,
                lowest_marks=0,
                pass_rate=0,
                grade_distribution={},
            )

        scores = [r.marks_obtained for r in records]
        avg_marks = round(sum(scores) / len(scores), 2)
        avg_pct = round((avg_marks / assessment.max_marks) * 100, 2)
        passed = sum(1 for r in records if r.percentage >= 40)
        dist: dict[str, int] = {}
        for r in records:
            dist[r.grade] = dist.get(r.grade, 0) + 1

        return ClassStatistics(
            assessment_id=assessment_id,
            assessment_title=assessment.title,
            subject_name=subject.name,
            max_marks=assessment.max_marks,
            total_students=len(self.students),
            evaluated_students=len(records),
            average_marks=avg_marks,
            average_percentage=avg_pct,
            highest_marks=max(scores),
            lowest_marks=min(scores),
            pass_rate=round((passed / len(records)) * 100, 2),
            grade_distribution=dist,
        )

    def get_student_report(self, student_id: str, published_only: bool = True) -> StudentReportSummary:
        student = self.students.get(student_id)
        if not student:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")

        results: list[StudentResultItem] = []
        total_obtained = 0.0
        total_max = 0.0

        for asm in self.assessments.values():
            if published_only and asm.status != "published":
                continue
            entry = self.marks.get((asm.id, student_id))
            if not entry:
                continue
            subject = self.subjects[asm.subject_id]
            pct = round((entry["marks_obtained"] / asm.max_marks) * 100, 2)
            total_obtained += entry["marks_obtained"]
            total_max += asm.max_marks
            results.append(
                StudentResultItem(
                    assessment_id=asm.id,
                    assessment_title=asm.title,
                    subject_code=subject.code,
                    subject_name=subject.name,
                    marks_obtained=entry["marks_obtained"],
                    max_marks=asm.max_marks,
                    percentage=pct,
                    grade=self.calculate_grade(pct),
                    published_at=asm.published_at,
                )
            )

        overall_pct = round((total_obtained / total_max) * 100, 2) if total_max > 0 else 0.0
        return StudentReportSummary(
            student=student,
            total_obtained=round(total_obtained, 2),
            total_max=round(total_max, 2),
            overall_percentage=overall_pct,
            overall_grade=self.calculate_grade(overall_pct) if total_max > 0 else "N/A",
            results=results,
        )

    def generate_report_card_pdf(self, student_id: str) -> bytes:
        report = self.get_student_report(student_id, published_only=True)
        buffer = BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=A4, title=f"Report Card - {report.student.name}")
        styles = getSampleStyleSheet()
        elements = [
            Paragraph("Proxima Class ERP — Official Report Card", styles["Title"]),
            Spacer(1, 12),
            Paragraph(f"<b>Student Name:</b> {report.student.name}", styles["Normal"]),
            Paragraph(f"<b>Roll Number:</b> {report.student.roll_no}", styles["Normal"]),
            Paragraph(f"<b>Program / Class:</b> {report.student.class_name}", styles["Normal"]),
            Spacer(1, 16),
        ]

        table_data = [["Subject", "Assessment", "Marks", "Max", "Percentage", "Grade"]]
        for item in report.results:
            table_data.append(
                [
                    f"{item.subject_code} - {item.subject_name}",
                    item.assessment_title,
                    f"{item.marks_obtained:.1f}",
                    f"{item.max_marks:.1f}",
                    f"{item.percentage:.1f}%",
                    item.grade,
                ]
            )

        if not report.results:
            table_data.append(["No published results available yet", "-", "-", "-", "-", "-"])

        table = Table(table_data, repeatRows=1)
        table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f62fe")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                    ("PADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        elements.append(table)
        elements.append(Spacer(1, 16))
        elements.append(
            Paragraph(
                f"<b>Overall Total:</b> {report.total_obtained:.1f} / {report.total_max:.1f} "
                f"({report.overall_percentage:.1f}%) &nbsp;&nbsp; <b>Overall Grade:</b> {report.overall_grade}",
                styles["Heading3"],
            )
        )

        doc.build(elements)
        return buffer.getvalue()


marks_service = MarksService()
