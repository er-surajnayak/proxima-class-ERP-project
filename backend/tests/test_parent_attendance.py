from pathlib import Path
import sys

from fastapi.testclient import TestClient
import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import settings
from app.db.attendance_db import init_attendance_db
from app.main import app


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_file = tmp_path / "test_attendance.db"
    monkeypatch.setattr(settings, "attendance_db_path", str(db_file))
    init_attendance_db()
    with TestClient(app) as test_client:
        yield test_client


def _login(client: TestClient, username: str, password: str) -> dict:
    response = client.post(
        "/api/v1/parents/login",
        json={"username": username, "password": password},
    )
    assert response.status_code == 200
    return response.json()


def test_parent_valid_login_with_username_and_email(client: TestClient) -> None:
    by_username = _login(client, "ananya.parent", "Parent@123")
    assert by_username["parent"]["name"] == "Ananya Sharma"
    assert by_username["ward"]["name"] == "Aarav Sharma"
    assert by_username["ward"]["usn"] == "1PX24CS014"
    assert by_username["read_only"] is True

    by_email = _login(client, "ananya.sharma@parent.proxima.edu", "Parent@123")
    assert by_email["parent"]["parent_id"] == by_username["parent"]["parent_id"]


def test_parent_invalid_login_rejected(client: TestClient) -> None:
    bad_password = client.post(
        "/api/v1/parents/login",
        json={"username": "ananya.parent", "password": "wrong-password"},
    )
    assert bad_password.status_code == 401

    bad_user = client.post(
        "/api/v1/parents/login",
        json={"username": "unknown.parent", "password": "Parent@123"},
    )
    assert bad_user.status_code == 401


def test_unauthenticated_dashboard_rejected(client: TestClient) -> None:
    response = client.get("/api/v1/parents/attendance/dashboard")
    assert response.status_code == 401


def test_parent_ward_isolation_and_dashboard_calculations(client: TestClient) -> None:
    p1 = _login(client, "ananya.parent", "Parent@123")
    p2 = _login(client, "rajesh.parent", "Parent@456")

    dash1 = client.get(
        "/api/v1/parents/attendance/dashboard",
        headers={"Authorization": f"Bearer {p1['access_token']}"},
    )
    assert dash1.status_code == 200
    data1 = dash1.json()
    assert data1["ward"]["name"] == "Aarav Sharma"
    assert data1["ward"]["usn"] == "1PX24CS014"
    assert data1["read_only"] is True

    subjects1 = {s["subject_name"]: s for s in data1["subjects"]}
    assert subjects1["Python"]["total_classes"] == 40
    assert subjects1["Python"]["attended_classes"] == 36
    assert subjects1["Python"]["absent_classes"] == 4
    assert subjects1["Python"]["attendance_percentage"] == 90.0
    assert subjects1["Python"]["is_low_attendance"] is False

    assert subjects1["Mathematics"]["attendance_percentage"] == 80.0
    assert subjects1["Physics"]["attendance_percentage"] == 90.0
    assert subjects1["English"]["attendance_percentage"] == 95.0

    assert subjects1["Chemistry"]["total_classes"] == 20
    assert subjects1["Chemistry"]["attended_classes"] == 14
    assert subjects1["Chemistry"]["absent_classes"] == 6
    assert subjects1["Chemistry"]["attendance_percentage"] == 70.0
    assert subjects1["Chemistry"]["is_low_attendance"] is True

    assert data1["overall"]["total_classes"] == 180
    assert data1["overall"]["attended_classes"] == 155
    assert data1["overall"]["absent_classes"] == 25
    assert data1["overall"]["attendance_percentage"] == 86.1
    assert [w["subject_name"] for w in data1["low_attendance_warnings"]] == ["Chemistry"]

    # Second parent sees ONLY their own linked ward (Diya Kulkarni), never Aarav
    dash2 = client.get(
        "/api/v1/parents/attendance/dashboard",
        headers={"Authorization": f"Bearer {p2['access_token']}"},
    )
    assert dash2.status_code == 200
    data2 = dash2.json()
    assert data2["ward"]["name"] == "Diya Kulkarni"
    assert data2["ward"]["usn"] == "1PX24CS029"
    assert [w["subject_name"] for w in data2["low_attendance_warnings"]] == [
        "Mathematics",
        "Physics",
    ]


def test_subject_daily_history_and_filters(client: TestClient) -> None:
    p1 = _login(client, "ananya.parent", "Parent@123")
    headers = {"Authorization": f"Bearer {p1['access_token']}"}

    # Chemistry (subject_id=5): 20 classes, 14 Present, 6 Absent
    all_chem = client.get("/api/v1/parents/attendance/subjects/5", headers=headers)
    assert all_chem.status_code == 200
    chem_data = all_chem.json()
    assert chem_data["ward"]["usn"] == "1PX24CS014"
    assert len(chem_data["records"]) == 20
    assert sum(1 for r in chem_data["records"] if r["status"] == "Present") == 14
    assert sum(1 for r in chem_data["records"] if r["status"] == "Absent") == 6

    absent_only = client.get(
        "/api/v1/parents/attendance/subjects/5?status_filter=Absent",
        headers=headers,
    )
    assert absent_only.status_code == 200
    assert len(absent_only.json()["records"]) == 6
    assert all(r["status"] == "Absent" for r in absent_only.json()["records"])


def test_parent_read_only_access_enforced(client: TestClient) -> None:
    p1 = _login(client, "ananya.parent", "Parent@123")
    headers = {"Authorization": f"Bearer {p1['access_token']}"}

    me_res = client.get("/api/v1/parents/me", headers=headers)
    assert me_res.status_code == 200
    assert me_res.json()["ward"]["usn"] == "1PX24CS014"
    assert me_res.json()["read_only"] is True

    history_res = client.get("/api/v1/parents/attendance/history?status_filter=Absent", headers=headers)
    assert history_res.status_code == 200
    assert history_res.json()["total_records"] == 25
    assert all(r["status"] == "Absent" for r in history_res.json()["records"])

    for method in ("post", "put", "patch", "delete"):
        res_dash = getattr(client, method)("/api/v1/parents/attendance/dashboard", headers=headers)
        assert res_dash.status_code == 405

        res_hist = getattr(client, method)("/api/v1/parents/attendance/history", headers=headers)
        assert res_hist.status_code == 405

        res_subj = getattr(client, method)("/api/v1/parents/attendance/subjects/1", headers=headers)
        assert res_subj.status_code == 405
