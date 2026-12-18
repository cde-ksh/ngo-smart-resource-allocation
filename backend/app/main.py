from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from app.utils.events import event_stream

from app.database import engine, Base
from app.services.seed import seed_database_if_empty

# Ensure all models are imported before creating tables
from app.models import volunteers as volunteers_model  # noqa: F401
from app.models import requests as requests_model  # noqa: F401
from app.models import ngos as ngos_model  # noqa: F401
from app.models import field_reports as field_reports_model  # noqa: F401
from app.models import resources as resources_model  # noqa: F401
from app.models import assignments as assignments_model  # noqa: F401

from app.routes import (
    volunteers,
    requests,
    allocation,
    matching,
    assignment,
    fulfillment,
    ngos,
    field_reports,
    resources,
)

# =====================================
# CREATE TABLES
# =====================================

Base.metadata.create_all(bind=engine)
seed_database_if_empty()

# =====================================
# FASTAPI APP
# =====================================

app = FastAPI(
    title="NGO Smart Resource Allocation API",
    version="1.0.0"
)

# =====================================
# CORS
# =====================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # restrict later
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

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

app.include_router(volunteers.router)
app.include_router(requests.router)
app.include_router(allocation.router)
app.include_router(matching.router)
app.include_router(assignment.router)
app.include_router(fulfillment.router)
app.include_router(ngos.router)
app.include_router(field_reports.router)
app.include_router(resources.router)
