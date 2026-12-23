from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path

# Point SQLite DB to an isolated temp file for test runs
_TEST_DB = Path(tempfile.gettempdir()) / "proxima_portal_test.db"
os.environ["PORTAL_DB_PATH"] = str(_TEST_DB)

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from fastapi import HTTPException  # noqa: E402
from app.auth import assert_ward_access, create_session_token, verify_session_token  # noqa: E402
from app.calculations import evaluate_subject_mark, summarize_semester_result  # noqa: E402
from app.models import FacultyMarkActionRequest, RawSubjectMarkInput  # noqa: E402
from app.pdf_generator import generate_internal_report_pdf, generate_semester_report_pdf  # noqa: E402
from app.store import (  # noqa: E402
    DEFAULT_CONFIG,
    authenticate_user,
    get_authorized_wards,
    get_notifications_for_session,
    get_ward_internal_marks,
    get_ward_progress,
    get_ward_semester_results,
    publish_or_update_internal_mark,
    publish_or_update_semester_result,
    reset_portal_state,
)


class ParentsPortalBackendTests(unittest.TestCase):
    def setUp(self) -> None:
        reset_portal_state()

    def test_parent_auth_and_session_token(self) -> None:
        user = authenticate_user("parent.sharma", "Parent@123")
        self.assertIsNotNone(user)
        assert user is not None
        self.assertEqual(user.userId, "user-parent-sharma")

        by_email = authenticate_user("sharma.parent@proxima.edu", "Parent@123")
        self.assertIsNotNone(by_email)

        self.assertIsNone(authenticate_user("parent.sharma", "wrong-pass"))

        token = create_session_token(user)
        verified = verify_session_token(token)
        self.assertIsNotNone(verified)
        assert verified is not None
        self.assertEqual(verified.wardIds, ["ward-aarav", "ward-ananya"])
        self.assertIsNone(verify_session_token(token[:-4] + "xxxx"))

    def test_parent_to_ward_access_isolation(self) -> None:
        sharma = authenticate_user("parent.sharma", "Parent@123")
        verma = authenticate_user("parent.verma", "Parent@123")
        assert sharma is not None and verma is not None

        self.assertEqual(len(get_authorized_wards(sharma)), 2)
        verma_wards = get_authorized_wards(verma)
        self.assertEqual(len(verma_wards), 1)
        self.assertEqual(verma_wards[0].id, "ward-rohan")

        with self.assertRaises(HTTPException) as ctx:
            assert_ward_access(verma, "ward-aarav")
        self.assertEqual(ctx.exception.status_code, 403)

    def test_section4_example_output_totals(self) -> None:
        sharma = authenticate_user("parent.sharma", "Parent@123")
        assert sharma is not None
        res_data = get_ward_semester_results(sharma, "ward-aarav", 5)
        results = res_data["results"]
        self.assertEqual(len(results), 1)
        sem5 = results[0]
        self.assertEqual(sem5.totalMarks, 426)
        self.assertEqual(sem5.maxTotal, 500)
        self.assertEqual(sem5.percentage, 85.2)
        self.assertEqual(sem5.resultStatus, "Pass")

    def test_subject_pass_fail_rules(self) -> None:
        failing = evaluate_subject_mark("21CS52", "Physics", 25, 30, 20, 70, DEFAULT_CONFIG)
        self.assertEqual(failing.status, "Fail")
        self.assertEqual(failing.grade, "F")
        passing = evaluate_subject_mark("21CS51", "Mathematics", 25, 30, 60, 70, DEFAULT_CONFIG)
        summary = summarize_semester_result([passing, failing])
        self.assertEqual(summary["resultStatus"], "Fail")

    def test_faculty_publish_updates_and_notifications(self) -> None:
        parent = authenticate_user("parent.sharma", "Parent@123")
        faculty = authenticate_user("faculty.admin", "Faculty@123")
        assert parent is not None and faculty is not None

        with self.assertRaises(HTTPException) as ctx:
            publish_or_update_internal_mark(
                parent,
                FacultyMarkActionRequest(
                    action="internal",
                    wardId="ward-aarav",
                    semester=5,
                    assessmentCode="IA-3",
                    assessmentName="Internal Assessment 3",
                    examDate="2026-11-05",
                    subjectCode="21CS52",
                    subjectName="Physics",
                    maxMarks=30,
                    marksObtained=14,
                ),
            )
        self.assertEqual(ctx.exception.status_code, 403)

        outcome = publish_or_update_internal_mark(
            faculty,
            FacultyMarkActionRequest(
                action="internal",
                wardId="ward-aarav",
                semester=5,
                assessmentCode="IA-3",
                assessmentName="Internal Assessment 3",
                examDate="2026-11-05",
                subjectCode="21CS52",
                subjectName="Physics",
                maxMarks=30,
                marksObtained=14,
            ),
        )
        self.assertEqual(outcome["entry"].previousMarks, 22)
        self.assertEqual(outcome["entry"].marksObtained, 14)
        self.assertEqual(len(outcome["notificationsCreated"]), 2)

        notifs = get_notifications_for_session(parent, "ward-aarav")["notifications"]
        self.assertEqual({n.type for n in notifs[:2]}, {"low_score_alert", "mark_updated"})

        res_outcome = publish_or_update_semester_result(
            faculty,
            FacultyMarkActionRequest(
                action="result",
                wardId="ward-ananya",
                semester=2,
                subjects=[
                    RawSubjectMarkInput(
                        subjectCode="21EC21",
                        subjectName="Signals & Systems",
                        internalMarks=15,
                        maxInternal=30,
                        externalMarks=32,
                        maxExternal=70,
                    )
                ],
            ),
        )
        self.assertEqual(res_outcome["result"].resultStatus, "Pass")

    def test_pdf_generation_bytes(self) -> None:
        sharma = authenticate_user("parent.sharma", "Parent@123")
        assert sharma is not None
        progress = get_ward_progress(sharma, "ward-aarav")
        sem5 = get_ward_semester_results(sharma, "ward-aarav", 5)["results"][0]
        internals = get_ward_internal_marks(sharma, "ward-aarav", 5)["entries"]

        sem_pdf = generate_semester_report_pdf(
            DEFAULT_CONFIG.institutionName, progress.ward, sharma.name, sem5
        )
        self.assertTrue(sem_pdf.startswith(b"%PDF-"))
        self.assertGreater(len(sem_pdf), 400)

        int_pdf = generate_internal_report_pdf(
            DEFAULT_CONFIG.institutionName, progress.ward, sharma.name, "Semester 5", internals
        )
        self.assertTrue(int_pdf.startswith(b"%PDF-"))
        self.assertGreater(len(int_pdf), 400)


if __name__ == "__main__":
    unittest.main()
