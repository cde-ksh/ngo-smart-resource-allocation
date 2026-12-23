import base64
import hashlib
import hmac
import json
import os
import secrets
import threading
import time
import uuid
import warnings
from typing import Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

_env_secret = os.getenv("APP_SECRET_KEY")
if _env_secret:
    SECRET_KEY = _env_secret.encode("utf-8")
elif os.getenv("APP_ENV", "").lower() == "production":
    raise RuntimeError("APP_SECRET_KEY must be set in production")
else:
    _secret_file = os.path.join(
        os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
        ".secret_key",
    )
    if os.path.exists(_secret_file):
        with open(_secret_file, "r", encoding="utf-8") as f:
            SECRET_KEY = f.read().strip().encode("utf-8")
    else:
        warnings.warn(
            "APP_SECRET_KEY is not set; generating a local dev secret key in backend/.secret_key.",
            RuntimeWarning,
            stacklevel=1,
        )
        _generated = secrets.token_urlsafe(32)
        with open(_secret_file, "w", encoding="utf-8") as f:
            f.write(_generated)
        SECRET_KEY = _generated.encode("utf-8")
_bearer_scheme = HTTPBearer(auto_error=False)

# In-memory revoked token store: {jti: expiry_timestamp}
_revoked_tokens: dict[str, int] = {}
_revoked_lock = threading.Lock()


def _prune_revoked_tokens(now: int) -> None:
    expired = [jti for jti, exp in _revoked_tokens.items() if exp < now]
    for jti in expired:
        _revoked_tokens.pop(jti, None)


def create_access_token(subject_id: int, role: str, ttl_seconds: int = 86400 * 7) -> str:
    payload = {
        "sub": subject_id,
        "role": role,
        "jti": uuid.uuid4().hex,
        "exp": int(time.time()) + ttl_seconds,
    }
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")
    sig = hmac.new(SECRET_KEY, b64.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}"


def verify_access_token(token: str) -> Optional[dict]:
    try:
        b64, sig = token.split(".", 1)
        expected = hmac.new(SECRET_KEY, b64.encode("ascii"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            return None
        padded = b64 + "=" * (-len(b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded).decode("utf-8"))
        now = int(time.time())
        if payload.get("exp", 0) < now:
            return None
        jti = payload.get("jti")
        if jti:
            with _revoked_lock:
                _prune_revoked_tokens(now)
                if jti in _revoked_tokens:
                    return None
        return payload
    except Exception:
        return None


def revoke_access_token(token: str) -> bool:
    payload = verify_access_token(token)
    if not payload:
        return False
    jti = payload.get("jti")
    exp = int(payload.get("exp", int(time.time())))
    if not jti:
        return False
    with _revoked_lock:
        _prune_revoked_tokens(int(time.time()))
        _revoked_tokens[jti] = exp
    return True


def clear_revoked_tokens() -> None:
    with _revoked_lock:
        _revoked_tokens.clear()


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
) -> dict:
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )
    payload = verify_access_token(credentials.credentials)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )
    return payload


def require_role(*roles: str):
    def _checker(user: dict = Depends(get_current_user)) -> dict:
        if user.get("role") not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions for this action",
            )
        return user

    return _checker
