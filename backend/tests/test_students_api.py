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
        me_data = me.json()
        self.assertEqual(me_data["email"], "siddarth.r@proximaclass.edu")
        self.assertTrue(me_data["guardian_name"])
        self.assertTrue(me_data["last_login"])

        # Update editable profile fields (phone + photo) while locked fields stay intact
        profile_patch = self.client.patch(
            "/api/v1/students/profile",
            headers=headers,
            json={
                "phone": "+91 99001 55443",
                "photo_data_url": "data:image/png;base64,iVBORw0KGgo=",
            },
        )
        self.assertEqual(profile_patch.status_code, 200)
        patched = profile_patch.json()
        self.assertEqual(patched["phone"], "+91 99001 55443")
        self.assertEqual(patched["photo_data_url"], "data:image/png;base64,iVBORw0KGgo=")
        self.assertEqual(patched["student_code"], "STU-2026-0412")

        # Change password and verify new password works (then restore original)
        pw_change = self.client.post(
            "/api/v1/students/change-password",
            headers=headers,
            json={
                "current_password": "Student@2026",
                "new_password": "NewStudent@2026",
            },
        )
        self.assertEqual(pw_change.status_code, 200)
        relogin = self.client.post(
            "/api/v1/students/login",
            json={"identifier": "STU-2026-0412", "password": "NewStudent@2026"},
        )
        self.assertEqual(relogin.status_code, 200)
        self.client.post(
            "/api/v1/students/change-password",
            headers={"Authorization": f"Bearer {relogin.json()['access_token']}"},
            json={
                "current_password": "NewStudent@2026",
                "new_password": "Student@2026",
            },
        )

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

    def test_register_and_onboarding_flow(self) -> None:
        reg = self.client.post(
            "/api/v1/students/register",
            json={
                "full_name": "Rohan Verma",
                "student_code": "STU-2026-0991",
                "email": "rohan.v@proximaclass.edu",
                "password": "RohanPass@2026",
                "program": "B.Tech AI & Data Science",
                "semester": 2,
                "section": "AI-A",
                "batch": "2025-2029",
                "guardian_name": "Mahesh Verma",
                "guardian_email": "mahesh.v@parent.proximaclass.edu",
                "guardian_phone": "+91 98111 99887",
                "photo_data_url": None,
            },
        )
        self.assertEqual(reg.status_code, 201)
        reg_data = reg.json()
        token = reg_data["access_token"]
        self.assertEqual(reg_data["student"]["student_code"], "STU-2026-0991")
        self.assertEqual(
            reg_data["student"]["guardian_email"],
            "mahesh.v@parent.proximaclass.edu",
        )
        self.assertEqual(reg_data["student"]["guardian_phone"], "+91 98111 99887")
        self.assertIsNone(reg_data["student"]["photo_data_url"])

        onboarding = self.client.post(
            "/api/v1/students/onboarding",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "phone": "+91 98111 22334",
                "guardian_name": "Mahesh Verma",
                "guardian_email": "mahesh.v@parent.proximaclass.edu",
                "guardian_phone": "+91 98111 99887",
                "mentor_name": "Dr. Priya Nair",
            },
        )
        self.assertEqual(onboarding.status_code, 200)
        profile = onboarding.json()
        self.assertEqual(profile["phone"], "+91 98111 22334")
        self.assertEqual(profile["guardian_name"], "Mahesh Verma")
        self.assertEqual(profile["mentor_name"], "Dr. Priya Nair")


if __name__ == "__main__":
    unittest.main()
