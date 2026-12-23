from io import BytesIO

from fastapi import APIRouter, Header, HTTPException, Query, Response
from fpdf import FPDF
from pydantic import BaseModel

router = APIRouter(prefix="/students/marks", tags=["student-marks"])


class SubjectMark(BaseModel):
    subject_code: str
    subject_name: str
    credits: float
    ia_marks: float
    ia_max: float
    see_marks: float
    see_max: float
    total_obtained: float
    total_max: float
    percentage: float
    grade: str
    grade_point: float
    faculty_name: str


class SemesterMarksReport(BaseModel):
    semester: int
    semester_label: str
    academic_year: str
    is_published: bool
    published_at: str | None = None
    total_obtained: float = 0.0
    total_max: float = 0.0
    overall_percentage: float = 0.0
    total_credits: float = 0.0
    sgpa: float | None = None
    subjects: list[SubjectMark] = []


class StudentMarksResponse(BaseModel):
    student_id: str
    student_name: str
    program: str
    cgpa: float | None = None
    completed_semesters: int
    semesters: list[SemesterMarksReport]


# Configurable institution grading regulation (10-point CBCS-style default).
# Confirm exact cutoffs/grade points with your institution's academic regulations.
_GRADING_SCALE: list[tuple[float, str, float]] = [
    (90.0, "O", 10.0),
    (80.0, "A+", 9.0),
    (70.0, "A", 8.0),
    (60.0, "B+", 7.0),
    (55.0, "B", 6.0),
    (50.0, "C", 5.0),
    (40.0, "P", 4.0),
    (0.0, "F", 0.0),
]


def evaluate_grade(percentage: float) -> tuple[str, float]:
    """Return (letter_grade, grade_point) from percentage."""
    for min_pct, letter, gp in _GRADING_SCALE:
        if percentage >= min_pct:
            return letter, gp
    return "F", 0.0


_STUDENT_PROFILES: dict[str, dict[str, str]] = {
    "STU-2026-001": {
        "student_name": "Smitha Rao",
        "program": "B.Tech Computer Science & Engineering",
    },
    "STU-2026-002": {
        "student_name": "Aarav Mehta",
        "program": "B.Tech Electronics & Communication Engineering",
    },
}

# Simulated faculty/admin-entered semester records (Semesters 1 to 8).
# FR-13: Only semesters with is_published=True expose marks; others show "Results Not Published Yet".
_SEMESTER_MARKS_DB: dict[str, dict[int, dict]] = {
    "STU-2026-001": {
        1: {
            "academic_year": "2025-2026",
            "is_published": True,
            "published_at": "2026-01-20",
            "subjects": [
                {"subject_code": "25MA101", "subject_name": "Engineering Mathematics I", "credits": 4.0, "ia_marks": 36, "ia_max": 40, "see_marks": 52, "see_max": 60, "faculty_name": "Prof. Rithesh"},
                {"subject_code": "25PH102", "subject_name": "Engineering Physics", "credits": 4.0, "ia_marks": 34, "ia_max": 40, "see_marks": 48, "see_max": 60, "faculty_name": "Dr. Kavita"},
                {"subject_code": "25CS103", "subject_name": "Programming in C", "credits": 3.0, "ia_marks": 38, "ia_max": 40, "see_marks": 55, "see_max": 60, "faculty_name": "Mr. Vikram"},
                {"subject_code": "25EE104", "subject_name": "Basic Electrical Engineering", "credits": 3.0, "ia_marks": 31, "ia_max": 40, "see_marks": 45, "see_max": 60, "faculty_name": "Prof. Suresh"},
                {"subject_code": "25HS105", "subject_name": "Technical Communication", "credits": 2.0, "ia_marks": 35, "ia_max": 40, "see_marks": 50, "see_max": 60, "faculty_name": "Ms. Ananya"},
            ],
        },
        2: {
            "academic_year": "2025-2026",
            "is_published": True,
            "published_at": "2026-06-15",
            "subjects": [
                {"subject_code": "25MA201", "subject_name": "Engineering Mathematics II", "credits": 4.0, "ia_marks": 37, "ia_max": 40, "see_marks": 53, "see_max": 60, "faculty_name": "Prof. Rithesh"},
                {"subject_code": "25CH202", "subject_name": "Engineering Chemistry", "credits": 4.0, "ia_marks": 33, "ia_max": 40, "see_marks": 47, "see_max": 60, "faculty_name": "Dr. Meera"},
                {"subject_code": "25CS203", "subject_name": "Data Structures", "credits": 4.0, "ia_marks": 39, "ia_max": 40, "see_marks": 56, "see_max": 60, "faculty_name": "Mr. Vikram"},
                {"subject_code": "25EC204", "subject_name": "Digital Logic Design", "credits": 3.0, "ia_marks": 32, "ia_max": 40, "see_marks": 46, "see_max": 60, "faculty_name": "Prof.Arjun"},
                {"subject_code": "25ME205", "subject_name": "Engineering Graphics", "credits": 2.0, "ia_marks": 34, "ia_max": 40, "see_marks": 49, "see_max": 60, "faculty_name": "Mr. Kiran"},
            ],
        },
    },
    "STU-2026-002": {
        1: {
            "academic_year": "2025-2026",
            "is_published": True,
            "published_at": "2026-01-20",
            "subjects": [
                {"subject_code": "25MA101", "subject_name": "Engineering Mathematics I", "credits": 4.0, "ia_marks": 30, "ia_max": 40, "see_marks": 44, "see_max": 60, "faculty_name": "Prof. Rithesh"},
            ],
        },
    },
}


def _build_semester_report(sem_num: int, raw: dict | None) -> SemesterMarksReport:
    if not raw or not raw.get("is_published"):
        return SemesterMarksReport(
            semester=sem_num,
            semester_label=f"Semester {sem_num}",
            academic_year=raw.get("academic_year", "Upcoming") if raw else "Upcoming",
            is_published=False,
        )

    subjects: list[SubjectMark] = []
    total_obtained = 0.0
    total_max = 0.0
    total_credits = 0.0
    weighted_gp = 0.0

    for sub in raw["subjects"]:
        ia = float(sub["ia_marks"])
        ia_max = float(sub["ia_max"])
        see = float(sub["see_marks"])
        see_max = float(sub["see_max"])
        sub_obtained = ia + see
        sub_max = ia_max + see_max
        pct = round((sub_obtained / sub_max) * 100, 2) if sub_max > 0 else 0.0
        grade, gp = evaluate_grade(pct)
        credits = float(sub["credits"])

        total_obtained += sub_obtained
        total_max += sub_max
        total_credits += credits
        weighted_gp += credits * gp

        subjects.append(
            SubjectMark(
                subject_code=sub["subject_code"],
                subject_name=sub["subject_name"],
                credits=credits,
                ia_marks=ia,
                ia_max=ia_max,
                see_marks=see,
                see_max=see_max,
                total_obtained=sub_obtained,
                total_max=sub_max,
                percentage=pct,
                grade=grade,
                grade_point=gp,
                faculty_name=sub["faculty_name"],
            )
        )

    overall_pct = round((total_obtained / total_max) * 100, 2) if total_max > 0 else 0.0
    sgpa = round(weighted_gp / total_credits, 2) if total_credits > 0 else 0.0

    return SemesterMarksReport(
        semester=sem_num,
        semester_label=f"Semester {sem_num}",
        academic_year=raw["academic_year"],
        is_published=True,
        published_at=raw.get("published_at"),
        total_obtained=total_obtained,
        total_max=total_max,
        overall_percentage=overall_pct,
        total_credits=total_credits,
        sgpa=sgpa,
        subjects=subjects,
    )


def _build_student_marks(
    authenticated_student_id: str,
    requested_student_id: str | None = None,
    semester: int | None = None,
) -> StudentMarksResponse:
    if requested_student_id and requested_student_id != authenticated_student_id:
        raise HTTPException(
            status_code=403,
            detail="Access denied: students can only view their own academic records.",
        )

    profile = _STUDENT_PROFILES.get(authenticated_student_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Student record not found.")

    student_semesters = _SEMESTER_MARKS_DB.get(authenticated_student_id, {})

    all_reports = [
        _build_semester_report(sem, student_semesters.get(sem))
        for sem in range(1, 9)
    ]

    published_reports = [r for r in all_reports if r.is_published]
    total_cgpa_credits = sum(r.total_credits for r in published_reports)
    total_cgpa_points = sum(
        (r.sgpa or 0.0) * r.total_credits for r in published_reports
    )
    cgpa = (
        round(total_cgpa_points / total_cgpa_credits, 2)
        if total_cgpa_credits > 0
        else None
    )

    filtered_reports = (
        [r for r in all_reports if r.semester == semester]
        if semester is not None
        else all_reports
    )

    return StudentMarksResponse(
        student_id=authenticated_student_id,
        student_name=profile["student_name"],
        program=profile["program"],
        cgpa=cgpa,
        completed_semesters=len(published_reports),
        semesters=filtered_reports,
    )


@router.get("", response_model=StudentMarksResponse)
async def get_student_marks(
    semester: int | None = Query(default=None, ge=1, le=8, description="Semester 1-8"),
    student_id: str | None = Query(default=None, description="Optional student ID check"),
    x_student_id: str = Header(default="STU-2026-001", alias="X-Student-Id"),
) -> StudentMarksResponse:
    """Return view-only B.Tech semester marks for the authenticated student."""
    return _build_student_marks(
        authenticated_student_id=x_student_id,
        requested_student_id=student_id,
        semester=semester,
    )


@router.get("/report/pdf")
async def download_marks_report_pdf(
    semester: int | None = Query(default=None, ge=1, le=8, description="Semester 1-8"),
    student_id: str | None = Query(default=None, description="Optional student ID check"),
    x_student_id: str = Header(default="STU-2026-001", alias="X-Student-Id"),
) -> Response:
    """Generate and return a B.Tech Semester Marks Report PDF."""
    report = _build_student_marks(
        authenticated_student_id=x_student_id,
        requested_student_id=student_id,
        semester=semester,
    )

    pdf = FPDF()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()

    pdf.set_font("Helvetica", "B", 15)
    pdf.cell(0, 10, "Proxima Class ERP - B.Tech Semester Marks Report", ln=True)

    pdf.set_font("Helvetica", "", 10)
    pdf.cell(0, 6, f"Student: {report.student_name} ({report.student_id})", ln=True)
    pdf.cell(0, 6, f"Program: {report.program}", ln=True)
    cgpa_str = f"{report.cgpa:.2f}" if report.cgpa is not None else "N/A"
    pdf.cell(
        0,
        6,
        f"CGPA: {cgpa_str}  |  Completed Semesters: {report.completed_semesters}",
        ln=True,
    )
    pdf.ln(4)

    published = [s for s in report.semesters if s.is_published]
    if not published:
        pdf.set_font("Helvetica", "I", 11)
        pdf.cell(0, 8, "Results Not Published Yet for the selected semester.", ln=True)
    else:
        for sem in published:
            pdf.set_font("Helvetica", "B", 12)
            pdf.cell(
                0,
                8,
                f"{sem.semester_label} ({sem.academic_year}) - Published: {sem.published_at}",
                ln=True,
            )

            pdf.set_font("Helvetica", "B", 9)
            pdf.cell(22, 7, "Code", border=1)
            pdf.cell(56, 7, "Subject", border=1)
            pdf.cell(16, 7, "Credits", border=1, align="R")
            pdf.cell(22, 7, "IA", border=1, align="R")
            pdf.cell(22, 7, "SEE", border=1, align="R")
            pdf.cell(24, 7, "Total", border=1, align="R")
            pdf.cell(14, 7, "Grade", border=1, align="C")
            pdf.cell(14, 7, "GP", border=1, align="R")
            pdf.ln()

            pdf.set_font("Helvetica", "", 9)
            for sub in sem.subjects:
                pdf.cell(22, 7, sub.subject_code, border=1)
                pdf.cell(56, 7, sub.subject_name[:28], border=1)
                pdf.cell(16, 7, f"{sub.credits:g}", border=1, align="R")
                pdf.cell(22, 7, f"{sub.ia_marks:g}/{sub.ia_max:g}", border=1, align="R")
                pdf.cell(22, 7, f"{sub.see_marks:g}/{sub.see_max:g}", border=1, align="R")
                pdf.cell(
                    24,
                    7,
                    f"{sub.total_obtained:g}/{sub.total_max:g}",
                    border=1,
                    align="R",
                )
                pdf.cell(14, 7, sub.grade, border=1, align="C")
                pdf.cell(14, 7, f"{sub.grade_point:g}", border=1, align="R")
                pdf.ln()

            pdf.set_font("Helvetica", "B", 9)
            sgpa_str = f"{sem.sgpa:.2f}" if sem.sgpa is not None else "N/A"
            pdf.cell(
                0,
                7,
                f"Total: {sem.total_obtained:g}/{sem.total_max:g} ({sem.overall_percentage:.2f}%)  |  "
                f"Credits: {sem.total_credits:g}  |  SGPA: {sgpa_str}",
                ln=True,
            )
            pdf.ln(4)

    buffer = BytesIO()
    buffer.write(pdf.output())
    suffix = f"sem-{semester}" if semester else "all-semesters"
    filename = f"btech-marks-{report.student_id.lower()}-{suffix}.pdf"

    return Response(
        content=buffer.getvalue(),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
