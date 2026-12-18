import csv
import io
import uuid
from datetime import date, datetime, timedelta
from typing import Optional

from app.schemas.attendance import (
    AttendanceRecord,
    AttendanceSettings,
    AttendanceStatus,
    AuditLogEntry,
    ClassAttendanceSummary,
    ClassInfo,
    MarkAttendanceRequest,
    CorrectAttendanceRequest,
    ParentNotification,
    StudentAttendanceSummary,
    StudentInfo,
)


class AttendanceService:
    def __init__(self) -> None:
        self.classes: dict[str, ClassInfo] = {
            "CLS-10A": ClassInfo(id="CLS-10A", name="Grade 10 - Section A", grade="10", section="A"),
            "CLS-10B": ClassInfo(id="CLS-10B", name="Grade 10 - Section B", grade="10", section="B"),
        }
        self.students: dict[str, StudentInfo] = {
            "STU-001": StudentInfo(id="STU-001", roll_no="10A-01", name="Aarav Patel", class_id="CLS-10A", parent_name="Rajesh Patel", parent_contact="+91-9876543210"),
            "STU-002": StudentInfo(id="STU-002", roll_no="10A-02", name="Diya Nair", class_id="CLS-10A", parent_name="Meera Nair", parent_contact="+91-9876543211"),
            "STU-003": StudentInfo(id="STU-003", roll_no="10A-03", name="Kabir Verma", class_id="CLS-10A", parent_name="Sanjay Verma", parent_contact="+91-9876543212"),
            "STU-004": StudentInfo(id="STU-004", roll_no="10A-04", name="Ishita Rao", class_id="CLS-10A", parent_name="Sunita Rao", parent_contact="+91-9876543213"),
            "STU-005": StudentInfo(id="STU-005", roll_no="10A-05", name="Rohan Kulkarni", class_id="CLS-10A", parent_name="Vikram Kulkarni", parent_contact="+91-9876543214"),
            "STU-006": StudentInfo(id="STU-006", roll_no="10A-06", name="Ananya Iyer", class_id="CLS-10A", parent_name="Karthik Iyer", parent_contact="+91-9876543215"),
            "STU-007": StudentInfo(id="STU-007", roll_no="10B-01", name="Vivaan Joshi", class_id="CLS-10B", parent_name="Neha Joshi", parent_contact="+91-9876543216"),
            "STU-008": StudentInfo(id="STU-008", roll_no="10B-02", name="Saanvi Menon", class_id="CLS-10B", parent_name="Arjun Menon", parent_contact="+91-9876543217"),
            "STU-009": StudentInfo(id="STU-009", roll_no="10B-03", name="Aditya Deshmukh", class_id="CLS-10B", parent_name="Pooja Deshmukh", parent_contact="+91-9876543218"),
        }
        self.settings = AttendanceSettings(threshold_percent=75.0, notify_parents_on_absent=True)
        # Key: (student_id, date_iso, session)
        self.records: dict[tuple[str, str, str], AttendanceRecord] = {}
        self.audit_logs: list[AuditLogEntry] = []
        self.notifications: list[ParentNotification] = []
        self._seed_history()

    def _seed_history(self) -> None:
        today = date.today()
        patterns = {
            "STU-001": [AttendanceStatus.PRESENT] * 10,
            "STU-002": [AttendanceStatus.PRESENT, AttendanceStatus.PRESENT, AttendanceStatus.LATE] * 4,
            "STU-003": [AttendanceStatus.ABSENT, AttendanceStatus.PRESENT, AttendanceStatus.ABSENT, AttendanceStatus.ABSENT, AttendanceStatus.PRESENT] * 2,  # Low attendance (~40%)
            "STU-004": [AttendanceStatus.PRESENT] * 9 + [AttendanceStatus.LATE],
            "STU-005": [AttendanceStatus.ABSENT, AttendanceStatus.ABSENT, AttendanceStatus.PRESENT, AttendanceStatus.LATE, AttendanceStatus.ABSENT] * 2,  # Low attendance (~40%)
            "STU-006": [AttendanceStatus.PRESENT] * 8 + [AttendanceStatus.ABSENT, AttendanceStatus.PRESENT],
            "STU-007": [AttendanceStatus.PRESENT] * 10,
            "STU-008": [AttendanceStatus.ABSENT, AttendanceStatus.ABSENT, AttendanceStatus.PRESENT] * 4,
            "STU-009": [AttendanceStatus.PRESENT, AttendanceStatus.LATE] * 5,
        }
        for day_offset in range(1, 11):
            d = today - timedelta(days=day_offset)
            if d.weekday() >= 5:
                continue
            for sid, student in self.students.items():
                pat = patterns.get(sid, [AttendanceStatus.PRESENT])
                status = pat[day_offset % len(pat)]
                key = (sid, d.isoformat(), "Morning")
                self.records[key] = AttendanceRecord(
                    id=str(uuid.uuid4())[:8],
                    student_id=sid,
                    student_name=student.name,
                    roll_no=student.roll_no,
                    class_id=student.class_id,
                    date=d,
                    session="Morning",
                    status=status,
                    marked_by="Prof. Ananya Sharma",
                    marked_at=datetime.combine(d, datetime.min.time()) + timedelta(hours=9),
                )

    def get_classes(self) -> list[ClassInfo]:
        return list(self.classes.values())

    def get_students(self, class_id: Optional[str] = None) -> list[StudentInfo]:
        if class_id:
            return [s for s in self.students.values() if s.class_id == class_id]
        return list(self.students.values())

    def get_records_for_session(self, class_id: str, target_date: date, session: str = "Morning") -> list[AttendanceRecord]:
        students = self.get_students(class_id)
        result: list[AttendanceRecord] = []
        for s in students:
            key = (s.id, target_date.isoformat(), session)
            if key in self.records:
                result.append(self.records[key])
        return result

    def _maybe_notify_parent(self, student: StudentInfo, target_date: date, session: str) -> Optional[ParentNotification]:
        if not self.settings.notify_parents_on_absent:
            return None
        notif = ParentNotification(
            id=f"NTF-{str(uuid.uuid4())[:6].upper()}",
            timestamp=datetime.now(),
            student_id=student.id,
            student_name=student.name,
            parent_name=student.parent_name,
            parent_contact=student.parent_contact,
            date=target_date,
            session=session,
            message=f"Alert: {student.name} ({student.roll_no}) was marked Absent on {target_date.isoformat()} ({session} session).",
            status="Sent",
        )
        self.notifications.insert(0, notif)
        return notif

    def mark_attendance(self, payload: MarkAttendanceRequest) -> dict:
        saved: list[AttendanceRecord] = []
        notifications_sent: list[ParentNotification] = []
        now = datetime.now()

        for item in payload.records:
            student = self.students.get(item.student_id)
            if not student:
                continue
            key = (student.id, payload.date.isoformat(), payload.session)
            existing = self.records.get(key)
            record = AttendanceRecord(
                id=existing.id if existing else str(uuid.uuid4())[:8],
                student_id=student.id,
                student_name=student.name,
                roll_no=student.roll_no,
                class_id=payload.class_id,
                date=payload.date,
                session=payload.session,
                status=item.status,
                marked_by=payload.teacher_name,
                marked_at=now,
            )
            self.records[key] = record
            saved.append(record)

            if item.status == AttendanceStatus.ABSENT:
                notif = self._maybe_notify_parent(student, payload.date, payload.session)
                if notif:
                    notifications_sent.append(notif)

        return {
            "saved_count": len(saved),
            "records": saved,
            "notifications_sent": len(notifications_sent),
        }

    def correct_attendance(self, payload: CorrectAttendanceRequest) -> dict:
        student = self.students.get(payload.student_id)
        if not student:
            raise ValueError(f"Student {payload.student_id} not found")

        key = (student.id, payload.date.isoformat(), payload.session)
        existing = self.records.get(key)
        old_status = existing.status if existing else None
        now = datetime.now()

        updated = AttendanceRecord(
            id=existing.id if existing else str(uuid.uuid4())[:8],
            student_id=student.id,
            student_name=student.name,
            roll_no=student.roll_no,
            class_id=payload.class_id,
            date=payload.date,
            session=payload.session,
            status=payload.new_status,
            marked_by=payload.teacher_name,
            marked_at=now,
        )
        self.records[key] = updated

        audit = AuditLogEntry(
            id=f"AUD-{str(uuid.uuid4())[:6].upper()}",
            timestamp=now,
            student_id=student.id,
            student_name=student.name,
            class_id=payload.class_id,
            date=payload.date,
            session=payload.session,
            old_status=old_status,
            new_status=payload.new_status,
            changed_by=payload.teacher_name,
            reason=payload.reason,
        )
        self.audit_logs.insert(0, audit)

        notif = None
        if payload.new_status == AttendanceStatus.ABSENT and old_status != AttendanceStatus.ABSENT:
            notif = self._maybe_notify_parent(student, payload.date, payload.session)

        return {"record": updated, "audit_log": audit, "notification": notif}

    def get_summary(self, class_id: str, period: str = "weekly", ref_date: Optional[date] = None) -> ClassAttendanceSummary:
        end_date = ref_date or date.today()
        if period == "daily":
            start_date = end_date
        elif period == "monthly":
            start_date = end_date - timedelta(days=29)
        else:
            period = "weekly"
            start_date = end_date - timedelta(days=6)

        cls = self.classes.get(class_id)
        class_name = cls.name if cls else class_id
        students = self.get_students(class_id)
        threshold = self.settings.threshold_percent

        student_summaries: list[StudentAttendanceSummary] = []
        for s in students:
            recs = [
                r for r in self.records.values()
                if r.student_id == s.id and start_date <= r.date <= end_date
            ]
            present = sum(1 for r in recs if r.status == AttendanceStatus.PRESENT)
            absent = sum(1 for r in recs if r.status == AttendanceStatus.ABSENT)
            late = sum(1 for r in recs if r.status == AttendanceStatus.LATE)
            total = len(recs)
            pct = round(((present + late) / total) * 100, 1) if total > 0 else 100.0
            flagged = total > 0 and pct < threshold

            student_summaries.append(
                StudentAttendanceSummary(
                    student_id=s.id,
                    roll_no=s.roll_no,
                    student_name=s.name,
                    present_count=present,
                    absent_count=absent,
                    late_count=late,
                    total_sessions=total,
                    attendance_percentage=pct,
                    flagged=flagged,
                )
            )

        avg_pct = (
            round(sum(st.attendance_percentage for st in student_summaries) / len(student_summaries), 1)
            if student_summaries
            else 0.0
        )
        flagged_count = sum(1 for st in student_summaries if st.flagged)

        return ClassAttendanceSummary(
            class_id=class_id,
            class_name=class_name,
            period=period,
            start_date=start_date,
            end_date=end_date,
            total_students=len(student_summaries),
            average_attendance_percentage=avg_pct,
            flagged_count=flagged_count,
            threshold_percent=threshold,
            students=student_summaries,
        )

    def export_csv(self, class_id: str, period: str = "weekly", ref_date: Optional[date] = None) -> str:
        summary = self.get_summary(class_id, period, ref_date)
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(["Class", summary.class_name, "Period", summary.period, "Range", f"{summary.start_date} to {summary.end_date}"])
        writer.writerow(["Roll No", "Student Name", "Present", "Absent", "Late", "Total Sessions", "Attendance %", "Flagged"])
        for st in summary.students:
            writer.writerow([
                st.roll_no,
                st.student_name,
                st.present_count,
                st.absent_count,
                st.late_count,
                st.total_sessions,
                f"{st.attendance_percentage}%",
                "YES" if st.flagged else "NO",
            ])
        return buf.getvalue()

    def export_pdf(self, class_id: str, period: str = "weekly", ref_date: Optional[date] = None) -> bytes:
        summary = self.get_summary(class_id, period, ref_date)
        lines = [
            f"Attendance Report - {summary.class_name}",
            f"Period: {summary.period.upper()} ({summary.start_date} to {summary.end_date})",
            f"Threshold: {summary.threshold_percent}% | Average: {summary.average_attendance_percentage}% | Flagged: {summary.flagged_count}",
            "-" * 78,
            f"{'Roll No':<10} {'Student Name':<22} {'P':>4} {'A':>4} {'L':>4} {'Tot':>5} {'Pct':>7} {'Flag'}",
            "-" * 78,
        ]
        for st in summary.students:
            flag = "BELOW" if st.flagged else "OK"
            lines.append(
                f"{st.roll_no:<10} {st.student_name[:20]:<22} {st.present_count:>4} {st.absent_count:>4} {st.late_count:>4} {st.total_sessions:>5} {st.attendance_percentage:>6.1f}% {flag}"
            )
        return self._build_simple_pdf(lines)

    @staticmethod
    def _build_simple_pdf(lines: list[str]) -> bytes:
        def esc(text: str) -> str:
            return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")

        text_ops = ["BT", "/F1 10 Tf", "40 760 Td", "14 TL"]
        for i, line in enumerate(lines):
            if i == 0:
                text_ops.append(f"({esc(line)}) Tj")
            else:
                text_ops.append(f"T* ({esc(line)}) Tj")
        text_ops.append("ET")
        stream_data = "\n".join(text_ops).encode("latin-1", errors="replace")

        objects: list[bytes] = []
        objects.append(b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n")
        objects.append(b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n")
        objects.append(
            b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            b"/Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n"
        )
        objects.append(
            f"4 0 obj\n<< /Length {len(stream_data)} >>\nstream\n".encode("ascii")
            + stream_data
            + b"\nendstream\nendobj\n"
        )
        objects.append(
            b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n"
        )

        pdf = bytearray(b"%PDF-1.4\n")
        offsets = [0]
        for obj in objects:
            offsets.append(len(pdf))
            pdf.extend(obj)
        xref_pos = len(pdf)
        pdf.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
        pdf.extend(b"0000000000 65535 f \n")
        for off in offsets[1:]:
            pdf.extend(f"{off:010d} 00000 n \n".encode("ascii"))
        pdf.extend(
            f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
        )
        return bytes(pdf)


attendance_service = AttendanceService()
