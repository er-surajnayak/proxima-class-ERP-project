from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
import hashlib
import hmac
import os
import secrets
from typing import Any

from fastapi import HTTPException, status
import jwt

from app.core.config import settings
from app.db.supabase import get_supabase_client
from app.schemas.student import (
    AnnouncementItem,
    AssignmentItem,
    AttendanceRecord,
    GradeRecord,
    StudentDashboardResponse,
    StudentKPIs,
    StudentLoginResponse,
    StudentOnboardingRequest,
    StudentProfile,
    StudentRegisterRequest,
    TimetableSlot,
)

_DEV_JWT_FALLBACK = "proxima-class-erp-student-dev-secret-change-in-prod"
_PBKDF2_ITERATIONS = 120_000


def _hash_password(password: str, salt: str) -> str:
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        _PBKDF2_ITERATIONS,
    )
    return f"{salt}${digest.hex()}"


def _verify_password(password: str, stored_hash: str) -> bool:
    salt, _, expected_hex = stored_hash.partition("$")
    if not salt or not expected_hex:
        return False
    candidate = _hash_password(password, salt)
    return hmac.compare_digest(candidate, stored_hash)


def _get_jwt_secret() -> str:
    env_secret = os.getenv("STUDENT_JWT_SECRET", "").strip()
    if env_secret:
        return env_secret
    if settings.supabase_key and not settings.supabase_key.startswith("your-"):
        return hashlib.sha256(settings.supabase_key.encode("utf-8")).hexdigest()
    return _DEV_JWT_FALLBACK


def _is_supabase_configured() -> bool:
    url = settings.supabase_url.strip()
    key = settings.supabase_key.strip()
    return (
        bool(url)
        and bool(key)
        and "your-project-id" not in url
        and not key.startswith("your-")
    )


@dataclass
class _StudentRecord:
    profile: StudentProfile
    password_hash: str
    timetable: list[TimetableSlot]
    attendance: list[AttendanceRecord]
    assignments: list[AssignmentItem]
    grades: list[GradeRecord]
    announcements: list[AnnouncementItem]


def _build_seed_records() -> dict[str, _StudentRecord]:
    siddarth_profile = StudentProfile(
        id="stu-0412",
        student_code="STU-2026-0412",
        full_name="Siddarth R.",
        email="siddarth.r@proximaclass.edu",
        program="B.Tech Computer Science & Engineering",
        semester=6,
        section="CSE-A",
        batch="2024-2028",
        mentor_name="Dr. Meera Krishnan",
        cgpa=8.94,
        credits_completed=128,
        total_credits=160,
        academic_standing="Dean's Academic Merit",
        avatar_initials="SR",
        phone="+91 98450 41209",
        guardian_name="Raghavendra Rao",
        guardian_email="raghavendra.r@parent.proximaclass.edu",
        guardian_phone="+91 98450 11002",
        photo_data_url=None,
        last_login="2026-12-23 09:42 UTC",
    )

    siddarth_record = _StudentRecord(
        profile=siddarth_profile,
        password_hash=_hash_password("Student@2026", "proxima-stu-0412"),
        timetable=[
            TimetableSlot(
                id="tt-1",
                day="Friday",
                start_time="09:00",
                end_time="09:55",
                course_code="CS601",
                course_name="Distributed Systems & Cloud",
                faculty="Dr. Arvind Rao",
                room="Block B - 304",
                session_type="Lecture",
                status="Completed",
            ),
            TimetableSlot(
                id="tt-2",
                day="Friday",
                start_time="10:05",
                end_time="11:00",
                course_code="CS604",
                course_name="Machine Learning Foundations",
                faculty="Prof. Nandini Iyer",
                room="Block A - 210",
                session_type="Lecture",
                status="In Progress",
            ),
            TimetableSlot(
                id="tt-3",
                day="Friday",
                start_time="11:30",
                end_time="13:15",
                course_code="CS608L",
                course_name="Software Architecture Lab",
                faculty="Dr. Meera Krishnan",
                room="Systems Lab 2",
                session_type="Lab",
                status="Upcoming",
            ),
            TimetableSlot(
                id="tt-4",
                day="Friday",
                start_time="14:15",
                end_time="15:10",
                course_code="CS612",
                course_name="Compiler Design",
                faculty="Prof. Vivek Sharma",
                room="Block B - 202",
                session_type="Tutorial",
                status="Upcoming",
            ),
            TimetableSlot(
                id="tt-5",
                day="Saturday",
                start_time="09:30",
                end_time="11:00",
                course_code="HS602",
                course_name="Engineering Economics & Ethics",
                faculty="Dr. Kavita Menon",
                room="Seminar Hall 1",
                session_type="Lecture",
                status="Upcoming",
            ),
        ],
        attendance=[
            AttendanceRecord(
                course_code="CS601",
                course_name="Distributed Systems & Cloud",
                faculty="Dr. Arvind Rao",
                attended_classes=32,
                total_classes=35,
                percentage=91.4,
                status="Healthy",
            ),
            AttendanceRecord(
                course_code="CS604",
                course_name="Machine Learning Foundations",
                faculty="Prof. Nandini Iyer",
                attended_classes=29,
                total_classes=34,
                percentage=85.3,
                status="Healthy",
            ),
            AttendanceRecord(
                course_code="CS608L",
                course_name="Software Architecture Lab",
                faculty="Dr. Meera Krishnan",
                attended_classes=18,
                total_classes=20,
                percentage=90.0,
                status="Healthy",
            ),
            AttendanceRecord(
                course_code="CS612",
                course_name="Compiler Design",
                faculty="Prof. Vivek Sharma",
                attended_classes=21,
                total_classes=29,
                percentage=72.4,
                status="Attention Needed",
            ),
            AttendanceRecord(
                course_code="HS602",
                course_name="Engineering Economics & Ethics",
                faculty="Dr. Kavita Menon",
                attended_classes=22,
                total_classes=26,
                percentage=84.6,
                status="Healthy",
            ),
        ],
        assignments=[
            AssignmentItem(
                id="asg-101",
                course_code="CS601",
                course_name="Distributed Systems & Cloud",
                title="Raft Consensus Simulation & Fault Injection Report",
                due_date="2026-12-20",
                status="Pending",
                priority="High",
                max_score=100,
            ),
            AssignmentItem(
                id="asg-102",
                course_code="CS604",
                course_name="Machine Learning Foundations",
                title="Regularization & Cross-Validation Benchmark Notebook",
                due_date="2026-12-22",
                status="Pending",
                priority="Medium",
                max_score=50,
            ),
            AssignmentItem(
                id="asg-103",
                course_code="CS608L",
                course_name="Software Architecture Lab",
                title="ERP Microservice API Contract & Sequence Spec",
                due_date="2026-12-19",
                status="Submitted",
                priority="High",
                max_score=50,
                submitted_at="2026-12-17 18:40",
                submission_note="Uploaded OpenAPI schema and FastAPI endpoint tests.",
            ),
            AssignmentItem(
                id="asg-104",
                course_code="CS612",
                course_name="Compiler Design",
                title="LL(1) Predictive Parser Implementation",
                due_date="2026-12-10",
                status="Graded",
                priority="Low",
                score=46,
                max_score=50,
                submitted_at="2026-12-09 21:15",
            ),
        ],
        grades=[
            GradeRecord(
                course_code="CS601",
                course_name="Distributed Systems & Cloud",
                credits=4,
                internal_marks=44,
                exam_marks=47,
                total_marks=91,
                grade="A+",
                grade_points=10.0,
            ),
            GradeRecord(
                course_code="CS604",
                course_name="Machine Learning Foundations",
                credits=4,
                internal_marks=41,
                exam_marks=44,
                total_marks=85,
                grade="A",
                grade_points=9.0,
            ),
            GradeRecord(
                course_code="CS608L",
                course_name="Software Architecture Lab",
                credits=2,
                internal_marks=47,
                exam_marks=46,
                total_marks=93,
                grade="A+",
                grade_points=10.0,
            ),
            GradeRecord(
                course_code="CS612",
                course_name="Compiler Design",
                credits=4,
                internal_marks=38,
                exam_marks=41,
                total_marks=79,
                grade="B+",
                grade_points=8.0,
            ),
        ],
        announcements=[
            AnnouncementItem(
                id="ann-1",
                title="End-Semester Practical Exam Schedule Published",
                category="Examination",
                posted_by="Controller of Examinations",
                posted_at="2026-12-18 09:15",
                summary="Lab evaluations for Semester 6 CSE begin on 28 Dec. Verify lab batch slots in the timetable view.",
            ),
            AnnouncementItem(
                id="ann-2",
                title="Cloud Architecture Guest Workshop — IBM Carbon & FastAPI",
                category="Academic",
                posted_by="Department of CSE",
                posted_at="2026-12-17 16:30",
                summary="Hands-on session on enterprise design systems and API contracts in Auditorium 2 at 15:30.",
            ),
            AnnouncementItem(
                id="ann-3",
                title="Summer Research Internship Nominations Open",
                category="Placement",
                posted_by="Career & Placement Cell",
                posted_at="2026-12-16 11:00",
                summary="Eligible Semester 6 students with CGPA >= 8.0 may submit faculty endorsements by 26 Dec.",
            ),
        ],
    )

    ananya_profile = StudentProfile(
        id="stu-0189",
        student_code="STU-2026-0189",
        full_name="Ananya Kulkarni",
        email="ananya.k@proximaclass.edu",
        program="B.Tech Information Science & Engineering",
        semester=4,
        section="ISE-B",
        batch="2025-2029",
        mentor_name="Prof. Rajesh Deshmukh",
        cgpa=9.21,
        credits_completed=86,
        total_credits=160,
        academic_standing="Honors Track",
        avatar_initials="AK",
        phone="+91 98801 77420",
        guardian_name="Suresh Kulkarni",
        guardian_email="suresh.k@parent.proximaclass.edu",
        guardian_phone="+91 98801 33015",
        photo_data_url=None,
        last_login="2026-12-22 18:15 UTC",
    )

    ananya_record = _StudentRecord(
        profile=ananya_profile,
        password_hash=_hash_password("Student@2026", "proxima-stu-0189"),
        timetable=[
            TimetableSlot(
                id="tt-a1",
                day="Friday",
                start_time="09:30",
                end_time="10:25",
                course_code="IS402",
                course_name="Database Management Systems",
                faculty="Prof. Rajesh Deshmukh",
                room="Block C - 108",
                session_type="Lecture",
                status="Completed",
            ),
            TimetableSlot(
                id="tt-a2",
                day="Friday",
                start_time="11:15",
                end_time="12:15",
                course_code="IS405",
                course_name="Operating Systems",
                faculty="Dr. Sneha Kulkarni",
                room="Block C - 204",
                session_type="Lecture",
                status="Upcoming",
            ),
        ],
        attendance=[
            AttendanceRecord(
                course_code="IS402",
                course_name="Database Management Systems",
                faculty="Prof. Rajesh Deshmukh",
                attended_classes=28,
                total_classes=30,
                percentage=93.3,
                status="Healthy",
            ),
            AttendanceRecord(
                course_code="IS405",
                course_name="Operating Systems",
                faculty="Dr. Sneha Kulkarni",
                attended_classes=26,
                total_classes=29,
                percentage=89.7,
                status="Healthy",
            ),
        ],
        assignments=[
            AssignmentItem(
                id="asg-201",
                course_code="IS402",
                course_name="Database Management Systems",
                title="B+ Tree Indexing & Query Plan Analysis",
                due_date="2026-12-21",
                status="Pending",
                priority="High",
                max_score=50,
            ),
        ],
        grades=[
            GradeRecord(
                course_code="IS402",
                course_name="Database Management Systems",
                credits=4,
                internal_marks=46,
                exam_marks=48,
                total_marks=94,
                grade="A+",
                grade_points=10.0,
            ),
        ],
        announcements=[
            AnnouncementItem(
                id="ann-a1",
                title="DBMS Mini-Project Demo Slots",
                category="Academic",
                posted_by="Prof. Rajesh Deshmukh",
                posted_at="2026-12-18 08:45",
                summary="Upload schema diagrams before your afternoon evaluation slot.",
            ),
        ],
    )

    return {
        siddarth_profile.id: siddarth_record,
        ananya_profile.id: ananya_record,
    }


class StudentPortalService:
    """Handles student authentication, session validation, and ERP dashboard state."""

    def __init__(self) -> None:
        self._records: dict[str, _StudentRecord] = _build_seed_records()
        self._revoked_jtis: set[str] = set()

    def _find_local_record(self, identifier: str) -> _StudentRecord | None:
        normalized = identifier.strip().lower()
        for record in self._records.values():
            if (
                record.profile.email.lower() == normalized
                or record.profile.student_code.lower() == normalized
            ):
                return record
        return None

    def _issue_token(
        self,
        student_id: str,
        student_code: str,
        remember_me: bool,
        auth_source: str,
    ) -> tuple[str, int]:
        ttl_seconds = 60 * 60 * 24 * 7 if remember_me else 60 * 60 * 8
        now = datetime.now(UTC)
        payload = {
            "sub": student_id,
            "student_code": student_code,
            "role": "student",
            "auth_source": auth_source,
            "jti": secrets.token_hex(12),
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(seconds=ttl_seconds)).timestamp()),
        }
        token = jwt.encode(payload, _get_jwt_secret(), algorithm="HS256")
        return token, ttl_seconds

    def _authenticate_with_supabase(
        self, identifier: str, password: str
    ) -> StudentProfile | None:
        if not _is_supabase_configured() or "@" not in identifier:
            return None

        client = get_supabase_client()
        auth_result = client.auth.sign_in_with_password(
            {"email": identifier.strip(), "password": password}
        )
        user = getattr(auth_result, "user", None)
        if user is None:
            return None

        metadata: dict[str, Any] = getattr(user, "user_metadata", None) or {}
        role = str(metadata.get("role", "student")).lower()
        if role != "student":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is not authorized for the Student Portal.",
            )

        matched_local = self._find_local_record(identifier)
        if matched_local is not None:
            return matched_local.profile

        full_name = str(metadata.get("full_name") or identifier.split("@")[0].title())
        parts = [part[0].upper() for part in full_name.split() if part][:2]
        initials = "".join(parts) or "ST"
        student_id = str(getattr(user, "id", f"sb-{secrets.token_hex(4)}"))
        profile = StudentProfile(
            id=student_id,
            student_code=str(metadata.get("student_code") or "STU-2026-SB"),
            full_name=full_name,
            email=str(getattr(user, "email", identifier.strip())),
            program=str(metadata.get("program") or "B.Tech Computer Science"),
            semester=int(metadata.get("semester") or 6),
            section=str(metadata.get("section") or "A"),
            batch=str(metadata.get("batch") or "2024-2028"),
            mentor_name=str(metadata.get("mentor_name") or "Faculty Advisor"),
            cgpa=float(metadata.get("cgpa") or 8.5),
            credits_completed=int(metadata.get("credits_completed") or 120),
            total_credits=int(metadata.get("total_credits") or 160),
            academic_standing=str(metadata.get("academic_standing") or "Good Standing"),
            avatar_initials=initials,
            phone=str(metadata.get("phone") or "+91 90000 00000"),
            guardian_name=str(metadata.get("guardian_name") or "Parent / Guardian"),
            guardian_email=str(metadata.get("guardian_email") or "guardian@parent.proximaclass.edu"),
            guardian_phone=str(metadata.get("guardian_phone") or "+91 90000 00001"),
            photo_data_url=None,
            last_login=datetime.now(UTC).strftime("%Y-%m-%d %H:%M UTC"),
        )
        template = next(iter(self._records.values()))
        self._records[profile.id] = _StudentRecord(
            profile=profile,
            password_hash="",
            timetable=list(template.timetable),
            attendance=list(template.attendance),
            assignments=[item.model_copy() for item in template.assignments],
            grades=list(template.grades),
            announcements=list(template.announcements),
        )
        return profile

    def login(self, identifier: str, password: str, remember_me: bool) -> StudentLoginResponse:
        """Authenticate a student using Supabase Auth (when configured) or local records."""
        if _is_supabase_configured() and "@" in identifier:
            try:
                sb_profile = self._authenticate_with_supabase(identifier, password)
                if sb_profile is not None:
                    token, ttl = self._issue_token(
                        sb_profile.id,
                        sb_profile.student_code,
                        remember_me,
                        "supabase",
                    )
                    return StudentLoginResponse(
                        access_token=token,
                        expires_in=ttl,
                        auth_source="supabase",
                        student=sb_profile,
                    )
            except HTTPException:
                raise
            except Exception:
                # Fall back to local demo student verification if Supabase rejects or is unreachable.
                pass

        record = self._find_local_record(identifier)
        if record is None or not _verify_password(password, record.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid student ID/email or password.",
            )

        record.profile = record.profile.model_copy(
            update={"last_login": datetime.now(UTC).strftime("%Y-%m-%d %H:%M UTC")}
        )
        token, ttl = self._issue_token(
            record.profile.id,
            record.profile.student_code,
            remember_me,
            "local_dev",
        )
        return StudentLoginResponse(
            access_token=token,
            expires_in=ttl,
            auth_source="local_dev",
            student=record.profile,
        )

    def verify_token(self, token: str) -> StudentProfile:
        """Decode and validate a student bearer token."""
        try:
            payload = jwt.decode(token, _get_jwt_secret(), algorithms=["HS256"])
        except jwt.ExpiredSignatureError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Your student session has expired. Please sign in again.",
            ) from exc
        except jwt.PyJWTError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid student authentication token.",
            ) from exc

        if payload.get("role") != "student":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Token is not scoped for the student portal.",
            )

        jti = str(payload.get("jti", ""))
        if jti in self._revoked_jtis:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session has been signed out. Please log in again.",
            )

        student_id = str(payload.get("sub", ""))
        record = self._records.get(student_id)
        if record is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Student profile not found for this session.",
            )
        return record.profile

    def logout(self, token: str) -> None:
        """Revoke an active student JWT token."""
        try:
            payload = jwt.decode(
                token,
                _get_jwt_secret(),
                algorithms=["HS256"],
                options={"verify_exp": False},
            )
            jti = payload.get("jti")
            if jti:
                self._revoked_jtis.add(str(jti))
        except jwt.PyJWTError:
            pass

    def get_dashboard(self, student_id: str) -> StudentDashboardResponse:
        """Assemble KPIs and academic modules for the authenticated student."""
        record = self._records.get(student_id)
        if record is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Student dashboard record not found.",
            )

        attended = sum(item.attended_classes for item in record.attendance)
        total = sum(item.total_classes for item in record.attendance)
        overall_pct = round((attended / total) * 100, 1) if total else 0.0
        pending_count = sum(1 for item in record.assignments if item.status == "Pending")

        upcoming = next(
            (slot for slot in record.timetable if slot.status in ("In Progress", "Upcoming")),
            None,
        )
        next_class_summary = (
            f"{upcoming.course_code} ({upcoming.start_time} · {upcoming.room})"
            if upcoming is not None
            else "No more classes scheduled today"
        )

        kpis = StudentKPIs(
            overall_attendance_pct=overall_pct,
            classes_attended=attended,
            total_classes=total,
            pending_assignments_count=pending_count,
            current_cgpa=record.profile.cgpa,
            credits_completed=record.profile.credits_completed,
            total_credits=record.profile.total_credits,
            next_class_summary=next_class_summary,
        )

        return StudentDashboardResponse(
            student=record.profile,
            kpis=kpis,
            timetable=record.timetable,
            attendance=record.attendance,
            assignments=record.assignments,
            grades=record.grades,
            announcements=record.announcements,
        )

    def submit_assignment(
        self,
        student_id: str,
        assignment_id: str,
        submission_note: str | None = None,
    ) -> AssignmentItem:
        """Mark an assignment as submitted for the student."""
        record = self._records.get(student_id)
        if record is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Student record not found.",
            )

        for idx, assignment in enumerate(record.assignments):
            if assignment.id == assignment_id:
                if assignment.status == "Graded":
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Graded assignments cannot be re-submitted.",
                    )
                updated = assignment.model_copy(
                    update={
                        "status": "Submitted",
                        "submitted_at": datetime.now(UTC).strftime("%Y-%m-%d %H:%M UTC"),
                        "submission_note": submission_note or "Submitted via Student Portal.",
                    }
                )
                record.assignments[idx] = updated
                return updated

        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assignment not found.",
        )

    def update_profile(
        self,
        student_id: str,
        phone: str | None = None,
        photo_data_url: str | None = None,
        clear_photo: bool = False,
    ) -> StudentProfile:
        """Update student-editable profile fields (phone and profile photo)."""
        record = self._records.get(student_id)
        if record is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Student record not found.",
            )

        updates: dict[str, Any] = {}
        if phone is not None:
            cleaned_phone = phone.strip()
            if len(cleaned_phone) < 7:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Phone number must be at least 7 characters.",
                )
            updates["phone"] = cleaned_phone

        if clear_photo:
            updates["photo_data_url"] = None
        elif photo_data_url is not None:
            if photo_data_url != "" and not photo_data_url.startswith("data:image/"):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Profile photo must be a valid image data URL.",
                )
            updates["photo_data_url"] = photo_data_url or None

        if updates:
            record.profile = record.profile.model_copy(update=updates)
        return record.profile

    def change_password(
        self,
        student_id: str,
        current_password: str,
        new_password: str,
    ) -> None:
        """Verify current password and update student password hash."""
        record = self._records.get(student_id)
        if record is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Student record not found.",
            )
        if not record.password_hash:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Password changes for external SSO accounts must be managed via Supabase.",
            )
        if not _verify_password(current_password, record.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Current password is incorrect.",
            )
        if current_password == new_password:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="New password must be different from your current password.",
            )
        salt = f"proxima-{student_id}-{secrets.token_hex(4)}"
        record.password_hash = _hash_password(new_password, salt)

    def register_student(self, payload: StudentRegisterRequest) -> StudentLoginResponse:
        """Create a new student account and issue an authenticated session."""
        email = payload.email.strip().lower()
        code = payload.student_code.strip().upper()
        if self._find_local_record(email) is not None or self._find_local_record(code) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email or Student ID already exists.",
            )

        full_name = payload.full_name.strip()
        parts = [part[0].upper() for part in full_name.split() if part][:2]
        initials = "".join(parts) or "ST"
        student_id = f"stu-{secrets.token_hex(4)}"
        now_str = datetime.now(UTC).strftime("%Y-%m-%d %H:%M UTC")

        photo_url = payload.photo_data_url
        if photo_url and not photo_url.startswith("data:image/"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Profile photo must be a valid image data URL.",
            )

        profile = StudentProfile(
            id=student_id,
            student_code=code,
            full_name=full_name,
            email=email,
            program=payload.program.strip(),
            semester=payload.semester,
            section=payload.section.strip().upper(),
            batch=payload.batch.strip(),
            mentor_name="Assigned Faculty Advisor",
            cgpa=8.50,
            credits_completed=max(0, (payload.semester - 1) * 20),
            total_credits=160,
            academic_standing="Active Enrollment",
            avatar_initials=initials,
            phone="+91 00000 00000",
            guardian_name=payload.guardian_name.strip(),
            guardian_email=payload.guardian_email.strip().lower(),
            guardian_phone=payload.guardian_phone.strip(),
            photo_data_url=photo_url or None,
            last_login=now_str,
        )

        template = next(iter(self._records.values()))
        self._records[student_id] = _StudentRecord(
            profile=profile,
            password_hash=_hash_password(payload.password, f"proxima-{student_id}"),
            timetable=list(template.timetable),
            attendance=list(template.attendance),
            assignments=[item.model_copy() for item in template.assignments],
            grades=list(template.grades),
            announcements=list(template.announcements),
        )

        token, ttl = self._issue_token(
            student_id=student_id,
            student_code=code,
            remember_me=True,
            auth_source="local_dev",
        )
        return StudentLoginResponse(
            access_token=token,
            expires_in=ttl,
            auth_source="local_dev",
            student=profile,
        )

    def complete_onboarding(
        self,
        student_id: str,
        payload: StudentOnboardingRequest,
    ) -> StudentProfile:
        """Save initial student contact, guardian, mentor, and photo right after sign-up."""
        record = self._records.get(student_id)
        if record is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Student record not found.",
            )

        photo_url = payload.photo_data_url
        if photo_url and not photo_url.startswith("data:image/"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Profile photo must be a valid image data URL.",
            )

        updates: dict[str, Any] = {
            "phone": payload.phone.strip(),
            "guardian_name": payload.guardian_name.strip(),
            "guardian_phone": payload.guardian_phone.strip(),
            "mentor_name": payload.mentor_name.strip(),
        }
        if payload.guardian_email:
            updates["guardian_email"] = payload.guardian_email.strip().lower()
        if photo_url is not None:
            updates["photo_data_url"] = photo_url or None

        record.profile = record.profile.model_copy(update=updates)
        return record.profile


student_service = StudentPortalService()
