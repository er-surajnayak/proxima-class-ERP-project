"""Integration tests for the merged student/parent/teacher modules.

Covers the security fixes that came with integrating PRs #9-#17:
parent password is checked, parent tokens cannot be forged, teacher
modules require a teacher token, student/parent views are scoped to
the authenticated identity, and chat sender role comes from the token.
"""

import base64
import json
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

client = TestClient(app)


def parent_token() -> str:
    res = client.post(
        "/api/v1/auth/login",
        json={"email": "parent@proximaclass.edu", "password": "Parent@123"},
    )
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def student_token() -> str:
    res = client.post(
        "/api/v1/auth/login",
        json={"email": "siddarth.r@proximaclass.edu", "password": "Student@2026"},
    )
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


class ParentAuthTests(unittest.TestCase):
    def test_parent_login_requires_correct_password(self):
        res = client.post(
            "/api/v1/auth/login",
            json={"email": "parent@proximaclass.edu", "password": "wrong"},
        )
        self.assertEqual(res.status_code, 401)

    def test_any_parent_like_email_is_not_accepted(self):
        res = client.post(
            "/api/v1/auth/login",
            json={"email": "someparent@proximaclass.edu", "password": "Parent@123"},
        )
        self.assertEqual(res.status_code, 401)

    def test_forged_unsigned_parent_token_rejected(self):
        forged = base64.urlsafe_b64encode(
            json.dumps({"sub": "par_001", "role": "parent"}).encode()
        ).decode()
        res = client.get(
            "/api/v1/parents/me", headers={"Authorization": f"Bearer {forged}"}
        )
        self.assertEqual(res.status_code, 401)

    def test_parent_me_and_ward_views(self):
        headers = {"Authorization": f"Bearer {parent_token()}"}
        me = client.get("/api/v1/parents/me", headers=headers)
        self.assertEqual(me.status_code, 200)
        ward_id = me.json()["students"][0]["id"]
        for module in ("attendance", "marks"):
            res = client.get(f"/api/v1/parents/wards/{ward_id}/{module}", headers=headers)
            self.assertEqual(res.status_code, 200, res.text)
            self.assertEqual(res.json()["student"]["id"], ward_id)

    def test_parent_cannot_access_unlinked_student(self):
        headers = {"Authorization": f"Bearer {parent_token()}"}
        res = client.get("/api/v1/parents/wards/stu_999/marks", headers=headers)
        self.assertEqual(res.status_code, 404)


class TeacherModuleAuthTests(unittest.TestCase):
    def test_teacher_modules_require_auth(self):
        for path in (
            "/api/v1/marks/subjects",
            "/api/v1/teachers/attendance/classes",
            "/api/v1/teacher-hub/announcements",
            "/api/v1/materials",
        ):
            res = client.get(path)
            self.assertEqual(res.status_code, 401, path)

    def test_student_token_cannot_use_teacher_modules(self):
        headers = {"Authorization": f"Bearer {student_token()}"}
        res = client.get("/api/v1/marks/subjects", headers=headers)
        self.assertEqual(res.status_code, 401)

    def test_calendar_mutation_requires_teacher(self):
        res = client.post(
            "/api/v1/calendar/events",
            headers={"X-User-Role": "principal"},
            json={
                "title": "Spoofed event",
                "category": "event",
                "start_date": "2026-12-30",
            },
        )
        self.assertEqual(res.status_code, 401)


class StudentModuleTests(unittest.TestCase):
    def test_student_module_views(self):
        headers = {"Authorization": f"Bearer {student_token()}"}
        for path in (
            "/api/v1/students/attendance",
            "/api/v1/students/marks",
            "/api/v1/students/timetable",
            "/api/v1/students/notifications",
        ):
            res = client.get(path, headers=headers)
            self.assertEqual(res.status_code, 200, f"{path}: {res.text}")

    def test_student_views_require_auth(self):
        for path in ("/api/v1/students/attendance", "/api/v1/students/marks"):
            self.assertEqual(client.get(path).status_code, 401)

    def test_student_report_pdf(self):
        headers = {"Authorization": f"Bearer {student_token()}"}
        res = client.get("/api/v1/students/marks/report.pdf", headers=headers)
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.content.startswith(b"%PDF"))


class ChatboxTests(unittest.TestCase):
    def test_chat_requires_auth(self):
        self.assertEqual(client.get("/api/v1/chatbox/conversations").status_code, 401)

    def test_parent_chat_flow_and_isolation(self):
        headers = {"Authorization": f"Bearer {parent_token()}"}
        me = client.get("/api/v1/parents/me", headers=headers).json()
        ward_id = me["students"][0]["id"]

        res = client.post(
            "/api/v1/chatbox/conversations",
            headers=headers,
            json={
                "teacher_email": "teacher@proximaclass.edu",
                "teacher_name": "Class Teacher",
                "student_id": ward_id,
                "message": "Hello, how is my child doing?",
                # Attempted impersonation must be ignored:
                "sender_role": "teacher",
            },
        )
        self.assertEqual(res.status_code, 201, res.text)
        conv_id = res.json()["conversation"]["id"]
        messages = res.json()["messages"]
        self.assertEqual(messages[-1]["sender_role"], "parent")

        # A student token is not a chat participant.
        student_headers = {"Authorization": f"Bearer {student_token()}"}
        res = client.get(f"/api/v1/chatbox/conversations/{conv_id}", headers=student_headers)
        self.assertEqual(res.status_code, 401)

    def test_parent_cannot_chat_about_unlinked_student(self):
        headers = {"Authorization": f"Bearer {parent_token()}"}
        res = client.post(
            "/api/v1/chatbox/conversations",
            headers=headers,
            json={
                "teacher_email": "teacher@proximaclass.edu",
                "student_id": "stu_999",
                "message": "hi",
            },
        )
        self.assertEqual(res.status_code, 404)


if __name__ == "__main__":
    unittest.main()
