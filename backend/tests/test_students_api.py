from pathlib import Path
import sys
import unittest

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402


class StudentPortalAPITests(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app)

    def test_overview_endpoint(self) -> None:
        response = self.client.get("/api/v1/students/")
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["role"], "student")
        self.assertEqual(body["status"], "ready")

    def test_login_dashboard_submit_and_logout_flow(self) -> None:
        # Unauthenticated dashboard request is rejected
        unauth = self.client.get("/api/v1/students/dashboard")
        self.assertEqual(unauth.status_code, 401)

        # Invalid credentials return 401
        bad_login = self.client.post(
            "/api/v1/students/login",
            json={"identifier": "STU-2026-0412", "password": "wrong-password"},
        )
        self.assertEqual(bad_login.status_code, 401)

        # Login with student ID
        login = self.client.post(
            "/api/v1/students/login",
            json={
                "identifier": "STU-2026-0412",
                "password": "Student@2026",
                "remember_me": True,
            },
        )
        self.assertEqual(login.status_code, 200)
        login_data = login.json()
        token = login_data["access_token"]
        self.assertEqual(login_data["student"]["student_code"], "STU-2026-0412")
        headers = {"Authorization": f"Bearer {token}"}

        # /me works with bearer token
        me = self.client.get("/api/v1/students/me", headers=headers)
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["email"], "siddarth.r@proximaclass.edu")

        # /dashboard returns KPIs and academic tables
        dash = self.client.get("/api/v1/students/dashboard", headers=headers)
        self.assertEqual(dash.status_code, 200)
        dash_data = dash.json()
        self.assertGreater(len(dash_data["timetable"]), 0)
        self.assertGreater(len(dash_data["attendance"]), 0)
        self.assertGreater(len(dash_data["assignments"]), 0)
        self.assertGreater(len(dash_data["grades"]), 0)

        # Submit a pending assignment
        pending = next(a for a in dash_data["assignments"] if a["status"] == "Pending")
        submit = self.client.patch(
            f"/api/v1/students/assignments/{pending['id']}",
            headers=headers,
            json={"submission_note": "Unit test submission"},
        )
        self.assertEqual(submit.status_code, 200)
        self.assertEqual(submit.json()["status"], "Submitted")

        # Logout revokes the token
        logout = self.client.post("/api/v1/students/logout", headers=headers)
        self.assertEqual(logout.status_code, 200)
        after_logout = self.client.get("/api/v1/students/me", headers=headers)
        self.assertEqual(after_logout.status_code, 401)


if __name__ == "__main__":
    unittest.main()
