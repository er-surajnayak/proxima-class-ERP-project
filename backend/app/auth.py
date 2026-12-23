from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import time
from fastapi import Cookie, HTTPException, status

from .models import SessionUser

SESSION_COOKIE_NAME = "proxima_parent_session"
SESSION_TTL_SECONDS = 60 * 60 * 24 * 7


def _get_session_secret() -> str:
    return os.environ.get(
        "SESSION_SECRET",
        "proxima-class-erp-parent-portal-secret-2026",
    )


def hash_password(password: str, salt: str = "proxima-static-salt-v1") -> str:
    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt.encode("utf-8"),
        n=16384,
        r=8,
        p=1,
        dklen=32,
    ).hex()
    return f"{salt}:{derived}"


def verify_password(password: str, stored_hash: str) -> bool:
    parts = stored_hash.split(":", 1)
    if len(parts) != 2:
        return False
    salt, expected_hex = parts
    candidate = hash_password(password, salt)
    return hmac.compare_digest(candidate, f"{salt}:{expected_hex}")


def create_session_token(user: SessionUser, now_ts: int | None = None) -> str:
    issued_at = now_ts if now_ts is not None else int(time.time())
    payload = {
        "userId": user.userId,
        "name": user.name,
        "username": user.username,
        "email": user.email,
        "role": user.role,
        "wardIds": list(user.wardIds),
        "exp": issued_at + SESSION_TTL_SECONDS,
    }
    encoded = base64.urlsafe_b64encode(
        json.dumps(payload, separators=(",", ":")).encode("utf-8")
    ).decode("ascii").rstrip("=")
    signature = hmac.new(
        _get_session_secret().encode("utf-8"),
        encoded.encode("ascii"),
        hashlib.sha256,
    ).digest()
    encoded_sig = base64.urlsafe_b64encode(signature).decode("ascii").rstrip("=")
    return f"{encoded}.{encoded_sig}"


def verify_session_token(token: str | None, now_ts: int | None = None) -> SessionUser | None:
    if not token or "." not in token:
        return None
    encoded_payload, signature = token.split(".", 1)
    if not encoded_payload or not signature:
        return None

    expected_sig_bytes = hmac.new(
        _get_session_secret().encode("utf-8"),
        encoded_payload.encode("ascii"),
        hashlib.sha256,
    ).digest()
    expected_sig = base64.urlsafe_b64encode(expected_sig_bytes).decode("ascii").rstrip("=")

    if not hmac.compare_digest(signature, expected_sig):
        return None

    try:
        padding = "=" * (-len(encoded_payload) % 4)
        raw = base64.urlsafe_b64decode(encoded_payload + padding).decode("utf-8")
        data = json.loads(raw)
        current = now_ts if now_ts is not None else int(time.time())
        if int(data.get("exp", 0)) < current:
            return None
        return SessionUser(
            userId=data["userId"],
            name=data["name"],
            username=data["username"],
            email=data["email"],
            role=data["role"],
            wardIds=list(data.get("wardIds", [])),
        )
    except Exception:
        return None


def get_optional_session(
    proxima_parent_session: str | None = Cookie(default=None, alias=SESSION_COOKIE_NAME),
) -> SessionUser | None:
    return verify_session_token(proxima_parent_session)


def require_session(
    proxima_parent_session: str | None = Cookie(default=None, alias=SESSION_COOKIE_NAME),
) -> SessionUser:
    session = verify_session_token(proxima_parent_session)
    if not session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Please sign in to access the Parents Portal.",
        )
    return session


def assert_ward_access(session: SessionUser, ward_id: str) -> None:
    if session.role == "faculty":
        return
    if ward_id not in session.wardIds:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: Parents can only view academic records of their linked ward(s).",
        )
