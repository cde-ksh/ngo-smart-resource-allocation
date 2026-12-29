import os
import sys
import threading

_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)
import time
from collections import defaultdict, deque
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from app.utils.events import event_stream

from sqlalchemy import inspect, text
from app.database import engine, Base
from app.services.seed import seed_database_if_empty

# Ensure all models are imported before creating tables
from app.models import volunteers as volunteers_model  # noqa: F401
from app.models import requests as requests_model  # noqa: F401
from app.models import ngos as ngos_model  # noqa: F401
from app.models import field_reports as field_reports_model  # noqa: F401
from app.models import resources as resources_model  # noqa: F401
from app.models import assignments as assignments_model  # noqa: F401
from app.models import volunteer_requests as volunteer_requests_model  # noqa: F401

from app.routes import (
    auth,
    volunteers,
    requests,
    allocation,
    matching,
    assignment,
    fulfillment,
    ngos,
    field_reports,
    resources,
    volunteer_requests,
)

# =====================================
# CREATE TABLES
# =====================================

Base.metadata.create_all(bind=engine)


def _ensure_resource_columns():
    try:
        inspector = inspect(engine)
        table_names = inspector.get_table_names()
        with engine.begin() as conn:
            if "resources" in table_names:
                existing = {col["name"] for col in inspector.get_columns("resources")}
                for col_name, col_def in [
                    ("batch_code", "VARCHAR(100) NULL"),
                    ("expiry_date", "DATE NULL"),
                    ("storage_hub", "VARCHAR(200) NULL"),
                    ("low_stock_threshold", "INT NULL"),
                ]:
                    if col_name not in existing:
                        conn.execute(text(f"ALTER TABLE resources ADD COLUMN {col_name} {col_def}"))
            if "ngo_requests" in table_names:
                req_cols = {col["name"] for col in inspector.get_columns("ngo_requests")}
                extra_cols = [
                    ("image_url", "VARCHAR(500) NULL"),
                    ("address", "VARCHAR(500) NULL"),
                    ("contact_name", "VARCHAR(150) NULL"),
                    ("contact_phone", "VARCHAR(20) NULL"),
                    ("mission_category", "VARCHAR(100) NULL"),
                    ("start_datetime", "VARCHAR(50) NULL"),
                    ("estimated_duration", "VARCHAR(100) NULL"),
                    ("is_immediate", "BOOLEAN NOT NULL DEFAULT 1"),
                    ("transport_requirement", "VARCHAR(100) NULL"),
                    ("equipment_needed", "VARCHAR(500) NULL"),
                    ("safety_notes", "TEXT NULL"),
                ]
                for col_name, col_def in extra_cols:
                    if col_name not in req_cols:
                        conn.execute(text(f"ALTER TABLE ngo_requests ADD COLUMN {col_name} {col_def}"))
            if "ngos" in table_names:
                ngo_cols = {col["name"] for col in inspector.get_columns("ngos")}
                for col_name, col_def in [
                    ("logo_url", "VARCHAR(500) NULL"),
                    ("phone", "VARCHAR(30) NULL"),
                    ("registration_number", "VARCHAR(100) NULL"),
                    ("focus_area", "VARCHAR(200) NULL"),
                    ("address", "VARCHAR(500) NULL"),
                    ("description", "TEXT NULL"),
                ]:
                    if col_name not in ngo_cols:
                        conn.execute(text(f"ALTER TABLE ngos ADD COLUMN {col_name} {col_def}"))
            if "field_reports" in table_names:
                fr_cols = {col["name"] for col in inspector.get_columns("field_reports")}
                if "proof_image_url" not in fr_cols:
                    conn.execute(text("ALTER TABLE field_reports ADD COLUMN proof_image_url VARCHAR(500) NULL"))
            if "volunteer_requests" in table_names:
                vr_cols = {col["name"] for col in inspector.get_columns("volunteer_requests")}
                for col_name, col_def in [
                    ("latitude", "FLOAT NULL"),
                    ("longitude", "FLOAT NULL"),
                    ("media_urls", "TEXT NULL"),
                    ("voice_audio_url", "VARCHAR(500) NULL"),
                    ("voice_transcript", "TEXT NULL"),
                ]:
                    if col_name not in vr_cols:
                        conn.execute(text(f"ALTER TABLE volunteer_requests ADD COLUMN {col_name} {col_def}"))
                # Make urgency & volunteers_needed nullable so volunteers can omit them
                try:
                    conn.execute(text(
                        "ALTER TABLE volunteer_requests MODIFY COLUMN urgency ENUM('low','medium','high','critical') NULL"
                    ))
                    conn.execute(text(
                        "ALTER TABLE volunteer_requests MODIFY COLUMN volunteers_needed INT NULL"
                    ))
                except Exception:
                    pass
    except Exception as exc:
        print(f"[schema] Warning ensuring resource columns: {exc}")


_ensure_resource_columns()
seed_database_if_empty()

# =====================================
# FASTAPI APP
# =====================================

app = FastAPI(
    title="NGO Smart Resource Allocation API",
    version="1.0.0",
)


@app.middleware("http")
async def strip_api_prefix_middleware(request: Request, call_next):
    path = request.scope.get("path", "")
    if path == "/api":
        request.scope["path"] = "/"
    elif path.startswith("/api/"):
        request.scope["path"] = path[4:]
    return await call_next(request)

UPLOADS_DIR = (
    "/tmp/uploads"
    if os.getenv("VERCEL")
    else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "uploads")
)
os.makedirs(UPLOADS_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOADS_DIR), name="uploads")

# =====================================
# CORS
# =====================================

_cors_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_RATE_LIMITED_PATHS = {
    "/ngos/login",
    "/ngos/register",
    "/volunteers/login",
    "/volunteers/",
}
_RATE_LIMIT_MAX = int(os.getenv("AUTH_RATE_LIMIT_MAX", "20"))
_RATE_LIMIT_WINDOW = int(os.getenv("AUTH_RATE_LIMIT_WINDOW", "60"))
_rate_buckets: dict[str, deque[float]] = defaultdict(deque)
_rate_lock = threading.Lock()


@app.middleware("http")
async def auth_rate_limit_middleware(request: Request, call_next):
    raw_path = request.url.path
    norm_path = raw_path[4:] if raw_path.startswith("/api/") else raw_path
    if request.method == "POST" and norm_path in _RATE_LIMITED_PATHS:
        client_ip = request.client.host if request.client else "unknown"
        key = f"{client_ip}:{norm_path}"
        now = time.monotonic()
        with _rate_lock:
            bucket = _rate_buckets[key]
            while bucket and now - bucket[0] > _RATE_LIMIT_WINDOW:
                bucket.popleft()
            if len(bucket) >= _RATE_LIMIT_MAX:
                return JSONResponse(
                    status_code=429,
                    content={"detail": "Too many requests. Please try again shortly."},
                )
            bucket.append(now)
    return await call_next(request)


# =====================================
# ROOT
# =====================================

@app.get("/")
def root():
    return {
        "message": "NGO Smart Resource Allocation API is running"
    }


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/events")
async def sse_events():
    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )

# =====================================
# ROUTES
# =====================================

app.include_router(auth.router)
app.include_router(volunteers.router)
app.include_router(requests.router)
app.include_router(allocation.router)
app.include_router(matching.router)
app.include_router(assignment.router)
app.include_router(fulfillment.router)
app.include_router(ngos.router)
app.include_router(field_reports.router)
app.include_router(resources.router)
app.include_router(volunteer_requests.router)
