from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.api.v1.endpoints import student_notifications as endpoints
from app.main import app
from app.services.notification_store import StudentNotificationStore


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    temp_store = StudentNotificationStore(db_path=tmp_path / "test_notifications.db")
    monkeypatch.setattr(endpoints, "notification_store", temp_store)
    return TestClient(app)


def _login(client: TestClient, student_id: str = "STU2026001", password: str = "Student@123") -> str:
    res = client.post(
        "/api/v1/student-notifications/auth/login",
        json={"student_id": student_id, "password": password},
    )
    assert res.status_code == 200
    return res.json()["access_token"]


def test_login_and_invalid_credentials(client: TestClient) -> None:
    bad = client.post(
        "/api/v1/student-notifications/auth/login",
        json={"student_id": "STU2026001", "password": "wrong-password"},
    )
    assert bad.status_code == 401

    res = client.post(
        "/api/v1/student-notifications/auth/login",
        json={"student_id": "stu2026001", "password": "Student@123"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["student"]["student_id"] == "STU2026001"
    assert body["student"]["is_attendance_low"] is True
    assert body["access_token"]


def test_list_categories_read_unread_and_history(client: TestClient) -> None:
    token = _login(client)
    headers = {"Authorization": f"Bearer {token}"}

    active = client.get("/api/v1/student-notifications/", headers=headers)
    assert active.status_code == 200
    data = active.json()
    assert data["unread_count"] >= 4
    assert set(data["category_counts"].keys()) == {"Assignment", "Attendance", "Examination", "Event"}

    first_unread = next(item for item in data["items"] if not item["is_read"])
    mark_read = client.patch(
        f"/api/v1/student-notifications/{first_unread['id']}/read",
        headers=headers,
        json={"is_read": True},
    )
    assert mark_read.status_code == 200
    assert mark_read.json()["is_read"] is True

    archive = client.patch(
        f"/api/v1/student-notifications/{first_unread['id']}/archive",
        headers=headers,
        json={"is_archived": True},
    )
    assert archive.status_code == 200
    assert archive.json()["is_archived"] is True

    history = client.get("/api/v1/student-notifications/?view=history", headers=headers)
    assert history.status_code == 200
    assert any(item["id"] == first_unread["id"] for item in history.json()["items"])


def test_attendance_below_75_triggers_alert_and_logout_revokes_token(client: TestClient) -> None:
    token = _login(client, student_id="STU2026002")
    headers = {"Authorization": f"Bearer {token}"}

    check = client.post(
        "/api/v1/student-notifications/attendance-check",
        headers=headers,
        json={"attendance_percentage": 72.0, "course_name": "Computer Networks"},
    )
    assert check.status_code == 200
    payload = check.json()
    assert payload["alert_triggered"] is True
    assert payload["notification"]["category"] == "Attendance"
    assert payload["student"]["is_attendance_low"] is True

    sim = client.post(
        "/api/v1/student-notifications/simulate",
        headers=headers,
        json={"category": "Event"},
    )
    assert sim.status_code == 201
    assert sim.json()["category"] == "Event"

    logout = client.post("/api/v1/student-notifications/auth/logout", headers=headers)
    assert logout.status_code == 200

    after_logout = client.get("/api/v1/student-notifications/auth/me", headers=headers)
    assert after_logout.status_code == 401
