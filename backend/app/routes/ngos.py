import hashlib
import hmac
import os
import secrets
import uuid
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.ngos import NGOs
from app.schemas.ngos import NGORegister, NGOLogin, NGOUpdate, NGOOut
from app.utils.auth import create_access_token, require_role, verify_access_token
from app.utils.uploads import save_validated_image

_optional_bearer = HTTPBearer(auto_error=False)


def _get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_optional_bearer),
) -> dict | None:
    if not credentials or not credentials.credentials:
        return None
    return verify_access_token(credentials.credentials)


def _serialize_ngo(ngo: NGOs, include_email: bool) -> NGOOut:
    out = NGOOut.model_validate(ngo)
    if not include_email:
        out.email = None
    return out

router = APIRouter(
    prefix="/ngos",
    tags=["NGOs"],
)


def _hash_password(password: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        100_000,
    ).hex()
    return f"{salt}${digest}"


def _verify_password(password: str, stored_hash: str) -> bool:
    if "$" not in stored_hash:
        return False
    salt, expected = stored_hash.split("$", 1)
    candidate = _hash_password(password, salt).split("$", 1)[1]
    return hmac.compare_digest(candidate, expected)


@router.post("/register", response_model=NGOOut, status_code=status.HTTP_201_CREATED)
def register_ngo(payload: NGORegister, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    existing = db.query(NGOs).filter(func.lower(NGOs.email) == email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An NGO with this email is already registered",
        )

    ngo = NGOs(
        organization_name=payload.organization_name.strip(),
        email=email,
        password_hash=_hash_password(payload.password),
        location=payload.location.strip(),
        website=payload.website.strip(),
        phone=payload.phone.strip(),
        registration_number=payload.registration_number.strip(),
        focus_area=payload.focus_area.strip(),
        address=payload.address.strip(),
        description=payload.description.strip(),
    )
    db.add(ngo)
    db.commit()
    db.refresh(ngo)
    out = NGOOut.model_validate(ngo)
    out.token = create_access_token(ngo.id, "ngo")
    return out


@router.post("/login", response_model=NGOOut)
def login_ngo(payload: NGOLogin, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    ngo = db.query(NGOs).filter(func.lower(NGOs.email) == email).first()
    if not ngo or not _verify_password(payload.password, ngo.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    out = NGOOut.model_validate(ngo)
    out.token = create_access_token(ngo.id, "ngo")
    return out


@router.get("/", response_model=list[NGOOut])
def list_ngos(
    db: Session = Depends(get_db),
    user: dict | None = Depends(_get_optional_user),
):
    is_ngo = bool(user and user.get("role") == "ngo")
    user_sub = user.get("sub") if user else None
    return [
        _serialize_ngo(ngo, include_email=is_ngo and ngo.id == user_sub)
        for ngo in db.query(NGOs).all()
    ]


@router.post("/upload-image")
async def upload_ngo_image(
    file: UploadFile = File(...),
    _user: dict = Depends(require_role("ngo")),
):
    logo_url = await save_validated_image(file, prefix="ngo")
    return {"logo_url": logo_url}


@router.put("/{ngo_id}", response_model=NGOOut)
def update_ngo(
    ngo_id: int,
    payload: NGOUpdate,
    db: Session = Depends(get_db),
    user: dict = Depends(require_role("ngo")),
):
    if user.get("sub") != ngo_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only update your own NGO profile",
        )
    ngo = db.query(NGOs).filter(NGOs.id == ngo_id).first()
    if not ngo:
        raise HTTPException(status_code=404, detail="NGO not found")
    data = payload.model_dump(exclude_unset=True)
    if "email" in data and data["email"]:
        data["email"] = data["email"].strip().lower()
        dup = (
            db.query(NGOs)
            .filter(func.lower(NGOs.email) == data["email"], NGOs.id != ngo_id)
            .first()
        )
        if dup:
            raise HTTPException(status_code=400, detail="Email is already in use by another NGO")
    for k, v in data.items():
        setattr(ngo, k, v)
    db.commit()
    db.refresh(ngo)
    return ngo


@router.get("/{ngo_id}", response_model=NGOOut)
def get_ngo(
    ngo_id: int,
    db: Session = Depends(get_db),
    user: dict | None = Depends(_get_optional_user),
):
    ngo = db.query(NGOs).filter(NGOs.id == ngo_id).first()
    if not ngo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="NGO not found",
        )
    include_email = bool(user and user.get("role") == "ngo" and user.get("sub") == ngo.id)
    return _serialize_ngo(ngo, include_email=include_email)
