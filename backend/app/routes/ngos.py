import hashlib
import hmac
import secrets
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.ngos import NGOs
from app.schemas.ngos import NGORegister, NGOLogin, NGOOut
from app.utils.auth import create_access_token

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
        location=payload.location or "New Delhi, India",
        website=payload.website,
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
def list_ngos(db: Session = Depends(get_db)):
    return db.query(NGOs).all()


@router.get("/{ngo_id}", response_model=NGOOut)
def get_ngo(ngo_id: int, db: Session = Depends(get_db)):
    ngo = db.query(NGOs).filter(NGOs.id == ngo_id).first()
    if not ngo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="NGO not found",
        )
    return ngo
