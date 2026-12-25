"""Teacher class-admin tests: a teacher has complete admin access over
classes they created — edit/delete the class, add/edit/move/remove
students, and track the roster — and no access to other teachers' classes.
"""

import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from fastapi.testclient import TestClient  # noqa: E402

from app.api.v1.endpoints import teachers  # noqa: E402
from app.main import app  # noqa: E402

client = TestClient(app)


def seed_teacher(email: str, token: str) -> dict:
    teachers._TEACHERS_DB[email] = {
        "id": "TCH-TEST",
        "name": "Test Teacher",
        "email": email,
        "password_hash": "",
        "department": "Faculty",
        "phone": "",
        "office_room": "Main Block",
        "bio": "",
        "assigned_classes": [],
    }
    teachers._ACTIVE_SESSIONS[token] = email
    return {"Authorization": f"Bearer {token}"}


class TeacherClassAdminTests(unittest.TestCase):
    def setUp(self):
        teachers._CLASSES_DB.clear()
        teachers._CLASS_STUDENTS_DB.clear()
        self.headers = seed_teacher("owner@proximaclass.edu", "owner-token")
        self.other = seed_teacher("other@proximaclass.edu", "other-token")

    def create_class(self, name="B.Tech CSE 3A"):
        res = client.post(
            "/api/v1/teachers/classes",
            json={"name": name, "subject": "AI", "schedule": "Mon 9 AM"},
            headers=self.headers,
        )
        assert res.status_code == 201, res.text
        return res.json()

    def add_student(self, class_id, name="Asha Rao", roll="101"):
        res = client.post(
            "/api/v1/teachers/students",
            json={"class_id": class_id, "name": name, "roll_number": roll},
            headers=self.headers,
        )
        assert res.status_code == 201, res.text
        return res.json()

    def test_full_class_admin_flow(self):
        cls = self.create_class()
        stu = self.add_student(cls["id"])
        self.add_student(cls["id"], name="Ravi Kumar", roll="102")

        # Admin detail tracks the roster.
        res = client.get(f"/api/v1/teachers/classes/{cls['id']}", headers=self.headers)
        self.assertEqual(res.status_code, 200)
        detail = res.json()
        self.assertEqual(detail["stats"]["student_count"], 2)
        self.assertEqual(len(detail["students"]), 2)
        self.assertIn("attendance_percent", detail["students"][0])
        self.assertIn("marks_percent", detail["students"][0])

        # Edit the class.
        res = client.put(
            f"/api/v1/teachers/classes/{cls['id']}",
            json={"name": "B.Tech CSE 3B", "subject": "ML", "schedule": "Tue 10 AM"},
            headers=self.headers,
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["name"], "B.Tech CSE 3B")

        # Edit a student and move them to another owned class.
        cls2 = self.create_class(name="B.Tech CSE 4A")
        res = client.put(
            f"/api/v1/teachers/students/{stu['id']}",
            json={
                "class_id": cls2["id"],
                "name": "Asha R. Rao",
                "roll_number": "201",
                "email": "asha@proximaclass.edu",
            },
            headers=self.headers,
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["class_id"], cls2["id"])
        res = client.get(f"/api/v1/teachers/classes/{cls['id']}", headers=self.headers)
        self.assertEqual(res.json()["stats"]["student_count"], 1)

        # Remove a student, then delete the class with its roster.
        remaining = res.json()["students"][0]
        res = client.delete(
            f"/api/v1/teachers/students/{remaining['id']}", headers=self.headers
        )
        self.assertEqual(res.status_code, 200)
        res = client.delete(f"/api/v1/teachers/classes/{cls2['id']}", headers=self.headers)
        self.assertEqual(res.status_code, 200)
        res = client.get("/api/v1/teachers/students", headers=self.headers)
        self.assertEqual(res.json()["students"], [])

    def test_other_teacher_has_no_access(self):
        cls = self.create_class()
        stu = self.add_student(cls["id"])
        for method, url, body in [
            ("GET", f"/api/v1/teachers/classes/{cls['id']}", None),
            (
                "PUT",
                f"/api/v1/teachers/classes/{cls['id']}",
                {"name": "Hijacked", "subject": "XX", "schedule": ""},
            ),
            ("DELETE", f"/api/v1/teachers/classes/{cls['id']}", None),
            (
                "PUT",
                f"/api/v1/teachers/students/{stu['id']}",
                {"class_id": cls["id"], "name": "Hijacked", "roll_number": "9"},
            ),
            ("DELETE", f"/api/v1/teachers/students/{stu['id']}", None),
        ]:
            res = client.request(method, url, json=body, headers=self.other)
            self.assertEqual(res.status_code, 404, f"{method} {url}: {res.text}")

    def test_unauthenticated_rejected(self):
        cls = self.create_class()
        res = client.get(f"/api/v1/teachers/classes/{cls['id']}")
        self.assertEqual(res.status_code, 401)


if __name__ == "__main__":
    unittest.main()
