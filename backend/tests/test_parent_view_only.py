from __future__ import annotations

import asyncio
from typing import Any

import httpx
import pytest

from app.main import app


def _request(method: str, path: str, **kwargs: Any) -> httpx.Response:
    async def _run() -> httpx.Response:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            return await client.request(method, path, **kwargs)

    return asyncio.run(_run())


def _login_parent(
    email: str = "meera.sharma@parent.proximaclass.edu",
    password: str = "Parent@123",
) -> dict[str, Any]:
    response = _request(
        "POST",
        "/api/v1/parents/login",
        json={"email": email, "password": password},
    )
    assert response.status_code == 200
    return response.json()


def test_parent_overview_health() -> None:
    response = _request("GET", "/api/v1/parents/")
    assert response.status_code == 200
    data = response.json()
    assert data["role"] == "parent"
    assert data["access_mode"] == "VIEW_ONLY"
    assert data["read_only"] is True


def test_unauthenticated_requests_rejected() -> None:
    assert _request("GET", "/api/v1/parents/children").status_code == 401
    assert _request("GET", "/api/v1/parents/access-policy").status_code == 401
    assert _request("GET", "/api/v1/parents/announcements").status_code == 401


def test_invalid_login_rejected() -> None:
    response = _request(
        "POST",
        "/api/v1/parents/login",
        json={"email": "meera.sharma@parent.proximaclass.edu", "password": "wrong"},
    )
    assert response.status_code == 401


def test_parent_can_only_view_linked_children() -> None:
    login_data = _login_parent()
    headers = {"Authorization": f"Bearer {login_data['access_token']}"}

    children_res = _request("GET", "/api/v1/parents/children", headers=headers)
    assert children_res.status_code == 200
    child_ids = {child["id"] for child in children_res.json()["children"]}
    assert child_ids == {"STU-001", "STU-007"}

    # Linked child succeeds
    overview_res = _request("GET", "/api/v1/parents/children/STU-001/overview", headers=headers)
    assert overview_res.status_code == 200
    assert overview_res.json()["access_mode"] == "VIEW_ONLY"
    assert overview_res.json()["student"]["name"] == "Aarav Sharma"

    # Unlinked child (belongs to PAR-202) is forbidden
    forbidden_res = _request("GET", "/api/v1/parents/children/STU-002/overview", headers=headers)
    assert forbidden_res.status_code == 403


def test_read_only_resources_and_filters() -> None:
    login_data = _login_parent()
    headers = {"Authorization": f"Bearer {login_data['access_token']}"}

    att_res = _request(
        "GET",
        "/api/v1/parents/children/STU-001/attendance",
        params={"month": "December"},
        headers=headers,
    )
    assert att_res.status_code == 200
    assert all(row["month"] == "December" for row in att_res.json()["records"])

    marks_res = _request(
        "GET",
        "/api/v1/parents/children/STU-001/marks",
        params={"term": "Mid-Term"},
        headers=headers,
    )
    assert marks_res.status_code == 200
    assert all(row["term"] == "Mid-Term" for row in marks_res.json()["records"])

    tt_res = _request("GET", "/api/v1/parents/children/STU-001/timetable", headers=headers)
    assert tt_res.status_code == 200
    assert len(tt_res.json()["schedule"]) > 0

    fees_res = _request("GET", "/api/v1/parents/children/STU-001/fees", headers=headers)
    assert fees_res.status_code == 200
    assert fees_res.json()["summary"]["pending_balance"] == 12500

    ann_res = _request("GET", "/api/v1/parents/announcements", headers=headers)
    assert ann_res.status_code == 200
    assert len(ann_res.json()["announcements"]) >= 3


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("PATCH", "/api/v1/parents/children/STU-001"),
        ("PUT", "/api/v1/parents/children/STU-001/attendance"),
        ("POST", "/api/v1/parents/children/STU-001/marks"),
        ("DELETE", "/api/v1/parents/children/STU-001/fees"),
        ("POST", "/api/v1/parents/announcements"),
        ("PUT", "/api/v1/parents/access-policy"),
    ],
)
def test_write_operations_blocked_with_403_and_audited(method: str, path: str) -> None:
    login_data = _login_parent()
    headers = {"Authorization": f"Bearer {login_data['access_token']}"}

    response = _request(method, path, headers=headers, json={"attempt": "edit"})
    assert response.status_code == 403
    assert "View-only access enforced" in response.json()["detail"]

    audit_res = _request("GET", "/api/v1/parents/audit-log", headers=headers)
    assert audit_res.status_code == 200
    attempts = audit_res.json()["blocked_attempts"]
    assert any(a["method"] == method and a["path"] == path for a in attempts)


def test_logout_invalidates_session() -> None:
    login_data = _login_parent("rajesh.patel@parent.proximaclass.edu", "Parent@123")
    headers = {"Authorization": f"Bearer {login_data['access_token']}"}

    assert _request("GET", "/api/v1/parents/children", headers=headers).status_code == 200
    assert _request("POST", "/api/v1/parents/logout", headers=headers).status_code == 200
    assert _request("GET", "/api/v1/parents/children", headers=headers).status_code == 401
