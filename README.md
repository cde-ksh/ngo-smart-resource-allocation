# Madad — NGO Smart Resource Allocation

> **A centralized, human-in-the-loop disaster-relief platform for coordinating NGOs, skilled volunteers, and essential relief supplies during disasters and emergencies.**

[![GitHub](https://img.shields.io/badge/GitHub-Repository-black?logo=github)](https://github.com/cde-ksh/ngo-smart-resource-allocation)
[![Frontend](https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite-123B36?logo=react)](#tech-stack)
[![Backend](https://img.shields.io/badge/Backend-FastAPI-3E8E7E?logo=fastapi)](#tech-stack)
[![Database](https://img.shields.io/badge/Database-MySQL%20%2F%20SQLite-800020?logo=mysql)](#database-configuration)
[![Real-Time](https://img.shields.io/badge/Sync-SSE%20%2B%20Polling-123B36)](#real-time-coordination--concurrency)

---

## Table of Contents

- [Overview](#overview)
- [Problem Statement](#problem-statement)
- [Key Objectives](#key-objectives)
- [System Architecture & Flow Diagrams](#system-architecture--flow-diagrams)
- [Core Features](#core-features)
- [Weighted Scoring Algorithms](#weighted-scoring-algorithms)
- [Real-Time Coordination & Concurrency](#real-time-coordination--concurrency)
- [Security & Validation](#security--validation)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Setup & Running Locally](#setup--running-locally)
- [Database Schema Overview](#database-schema-overview)
- [Main API Endpoints](#main-api-endpoints)
- [Known Limitations & Production Notes](#known-limitations--production-notes)
- [License](#license)

---

## Overview

During disasters and emergencies, NGOs and relief organizations face a critical challenge: **limited volunteers and physical supplies must be allocated quickly, fairly, and accurately to the areas that need them most.**

Information about people, locations, disaster requirements, available supplies, and ongoing relief work is often fragmented across disconnected channels. **Madad** solves this by centralizing:

- Disaster requests (missions) prioritized automatically by urgency
- Volunteer registration, skill profiles, locations, and multi-mission assignments
- Physical relief supply inventory (`food`, `medicines`, `clothing`, `shelter`, `essentials`) with batch codes and expiry dates
- Per-request supply-demand tracking (`request_supply_needs`)
- Verified field reports and live map visualization

By design, **all allocation decisions are human-in-the-loop**: weighted scoring algorithms rank the best volunteers and most-needed missions, and NGO officials explicitly approve every assignment and supply dispatch before changes are committed.

---

## Problem Statement

Traditional disaster-relief coordination often suffers from:

1. **Inefficient Resource Distribution:** Limited supplies and volunteers do not always reach the areas with the greatest need.
2. **Manual Request Management:** Tracking multiple requests manually causes delays, duplicates, and errors.
3. **Volunteer Coordination Complexity:** Matching volunteers by skills, geographical distance, availability, and workload is difficult at scale.
4. **Lack of Prioritization:** Critical and high-urgency emergencies may be buried behind lower-priority requests.
5. **Poor Visibility & Fragmented Data:** NGOs and volunteers frequently operate out of sync without live status tracking.

**Madad** addresses all five issues in one full-stack web application with transparent, score-based decision support.

---

## Key Objectives

1. **Centralized Management:** Manage NGOs, volunteers, disaster requests, field reports, and relief supply inventory in a single database.
2. **Need-Based Prioritization:** Automatically rank requests by urgency (`critical` → `high` → `medium` → `low`) and score matches using skills, distance, demand, and context.
3. **Human-in-the-Loop Control:** Recommend the best matches while keeping final allocation approval in the hands of NGO officials.
4. **Real-Time Alignment:** Keep NGO and Volunteer dashboards synchronized concurrently via Server-Sent Events (`GET /events`) and fallback polling.
5. **Safe & Auditable Operations:** Enforce role-based access control, IDOR ownership checks, expired-stock blocking, and row-level locking on stock dispatches.

---

## System Architecture & Flow Diagrams

### High-Level Architecture

```text
                    ┌───────────────────────────┐
                    │       React + Vite        │
                    │  (Madad UI & Live Maps)   │
                    │                           │
                    │  • NGO Hub                │
                    │  • Volunteer Hub          │
                    │  • Impact Map (Leaflet)   │
                    │  • Field Reports          │
                    └─────────────┬─────────────┘
                                  │ REST APIs (Bearer Token)
                                  │ + SSE Stream (/events)
                                  ▼
                    ┌───────────────────────────┐
                    │     FastAPI Backend       │
                    │                           │
                    │  • RBAC & Input Schemas   │
                    │  • Weighted Scoring       │
                    │  • Negation-Aware Match   │
                    │  • Supply Demand Engine   │
                    │  • SSE Event Broadcaster  │
                    └─────────────┬─────────────┘
                                  │ SQLAlchemy ORM
                                  │ (Row-Level Locking)
                                  ▼
                    ┌───────────────────────────┐
                    │   MySQL (Primary DB)      │
                    │   or SQLite (WAL Fallback)│
                    └───────────────────────────┘
```

### End-to-End Application Flow

```mermaid
flowchart TD
    A["Landing Page (Madad)"] --> B{"Select Role"}
    B -->|"NGO / Social Group"| C["NGO Login / Register (/ngo-login)"]
    B -->|"Volunteer"| D["Volunteer Login / Register (/volunteer-login)"]

    C --> E["NGO Dashboard (/ngo-dashboard)"]
    D --> F["Volunteer Dashboard (/volunteer-dashboard)"]

    E --> E1["Create Mission (Urgency + Skills + Optional Headcount for High/Critical)"]
    E --> E2["Manage Relief Supply Inventory (Category Units + Batch # + Expiry Date)"]
    E --> E3["Volunteer Allocation (Preview & Human Confirm / Willing Volunteers)"]
    E --> E4["Supply Dispatch (Manual Dispatch / Quick Dispatch Top 3)"]

    F --> F1["Ranked Disaster Recommendations (Skills, Location, Distance, Experience)"]
    F --> F2["Live Autocomplete Search (Emergencies & NGOs)"]
    F --> F3["Join Mission (Up to 3 Concurrent Tasks)"]
    F --> F4["Submit Verified Field Report (/field-report)"]

    E1 --> G["FastAPI REST Backend"]
    E2 --> G
    E3 --> G
    E4 --> G
    F3 --> G
    F4 --> G

    G --> H["MySQL Database (Tables + Row Locks)"]
    G --> I["SSE Broadcaster (/events: missions_updated)"]
    I --> E
    I --> F
```

### Human-in-the-Loop Supply & Volunteer Allocation Flow

```mermaid
flowchart LR
    subgraph VolunteerAllocation["Volunteer Allocation Flow"]
        V1["NGO clicks Allocate / Match"] --> V2["Weighted Scoring Engine\n(Skills, Synonyms, Distance,\nUrgency, Workload, Experience)"]
        V2 --> V3["Preview Recommended\nVolunteers & Scores"]
        V3 --> V4{"NGO Official\nApproves?"}
        V4 -->|"Yes"| V5["Assign & Log in\nvolunteer_assignments"]
        V4 -->|"No / Cancel"| V6["No Changes Made"]
    end

    subgraph SupplyDispatch["Supply Dispatch Flow"]
        S1["NGO clicks Dispatch\nor Quick Dispatch"] --> S2["Check Expiry Date\n(Block Expired Stock)"]
        S2 --> S3["Negation-Aware Keyword,\nCategory, Urgency, Location\n& Unfulfilled Demand Scoring"]
        S3 --> S4["Show Ranked Missions\n(All or Top 3 Most Needed)"]
        S4 --> S5{"NGO Official\nConfirms Qty?"}
        S5 -->|"Allocate"| S6["SELECT ... FOR UPDATE\nDeduct Stock & Update\nrequest_supply_needs"]
        S5 -->|"Cancel / Skip"| S7["No Stock Deducted"]
    end
```

---

## Core Features

### NGO Hub (`/ngo-dashboard`)
- **Consistent Madad Navigation (`NGOHeader`):** Shared sticky header and floating glass pill nav across `Dashboard`, `Live Need Map`, `Volunteer Network`, and `NGO Profile`.
- **Mission Management (CRUD):**
  - Launch, search, inspect, fulfill, and delete disaster requests.
  - Requests are automatically sorted by urgency (`critical` → `high` → `medium` → `low`) and then `requested_at` descending.
  - **Flexible Headcount:** `volunteers_required` can be entered for all mission categories, is **required** for `low` and `medium`, and is **optional** for `high` and `critical` (defaults to `3` for `high` and `5` for `critical` when omitted).
- **Human-in-the-Loop Volunteer Allocation:**
  - **Allocate / Auto-Allocate:** Calls `GET /match-volunteers/{request_id}` to preview top recommended candidates and scores, then asks for explicit confirmation (`Confirm Volunteer Allocation`) before assigning.
  - **Willing Volunteers:** Shows both skill-matched candidates and all available/willing volunteers so officials can assign volunteers directly—even on high-priority missions.
- **Relief Supply Inventory:**
  - Category-aware units:
    - **Food** → `Quantity` (`quantity`)
    - **Medicines** → `Kits` (`kits`)
    - **Clothing** → `People` (`people`)
    - **Shelter** → `People` (`people`)
    - **Essentials** → `Units` (`units`)
  - **Batch & Expiry Tracking:** Optional `batch_code` and `expiry_date` fields. Supply cards display `Expired` (red) or `Exp. Soon` (amber, within 30 days) badges, and expired stock cannot be dispatched (enforced on both UI and backend).
  - **Dispatch (Manual):** Opens a modal listing **all** open missions sorted by match score so the official can choose any mission and quantity.
  - **Quick Dispatch:** Highlights the **top 3 most-needed** missions (`Most Needed` badge on #1) and lets the official click **Allocate** or **Cancel / Skip**.
- **Action Proof Gallery:** Displays verified field reports submitted by volunteers, including beneficiary counts and verification labels.

### Volunteer Hub (`/volunteer-dashboard`)
- **Consistent Madad Navigation (`VolunteerHeader`):** Shared sticky header and floating glass pill nav across `Dashboard`, `My Profile`, `Field Report`, and `Impact Map`, with live `Available` / `Busy` toggle and `Exit`.
- **Smart Disaster Recommendations:** Ranked top matches tailored to the logged-in volunteer's skills, district/state, distance, and experience.
- **Eye-Catching Priority Highlighting:** Active `critical` and `high` priority missions are highlighted with red left borders, soft red gradients, solid red badges (pulsing dot on `critical`), red pin icons, and red action buttons.
- **Live Autocomplete Search:** Floating `top-full` dropdown showing matching emergencies (by title, skills, district, state) and registered NGOs (by name, location) without shifting the page layout.
- **Interactive Mission Map:** Leaflet map with custom red SVG location pointers for `high` and `critical` priority missions.
- **Multi-Assignment Tracking:** Tracks up to `MAX_TASKS = 3` concurrent active missions per volunteer in `volunteer_assignments` without blocking volunteers from joining a second mission.
- **Field Reports (`/field-report`):** Submit verified impact reports and optionally mark the linked mission as fulfilled.

### Shared Public & Directory Views
- **Landing Page (`/`)**: Branded **Madad** entry with `Sign in to Madad` role selector modal (always routes to `/volunteer-login` or `/ngo-login` so users can enter credentials or choose demo access).
- **Volunteer Network (`/volunteers`)**: Searchable, filterable volunteer directory styled with `NGOHeader`.
- **NGO Profile (`/ngo-profile/:id`)**: Organization overview and mission/report counts styled with `NGOHeader`.
- **Live Need / Impact Map (`/impact-map`)**: Full-screen tactical map showing requests, risk zones, and mapped volunteers, dynamically displaying `NGOHeader` or `VolunteerHeader` based on the active role.

---

## Weighted Scoring Algorithms

### 1. Volunteer → Request Allocation (`backend/app/services/allocation_service.py`)

Scores available volunteers against a disaster request using:
- **Skill Match** (`WEIGHTS["skill"] = 10`, with `SKILL_SYNONYMS` such as `medical` ↔ `first aid`, `doctor`, `nurse`; `rescue` ↔ `evacuation`, `search`; `food` ↔ `water`, `cooking`; `logistics` ↔ `driving`, `transport`)
- **Hard Cutoff Relaxed on Urgent Missions:** Volunteers with `0` matched skills are skipped for `low`/`medium` requests, but remain eligible (at lower score) for `high`/`critical` requests.
- **Distance Score:** Haversine formula up to `MAX_DISTANCE = 50 km`.
- **Experience Score:** `completed_tasks * WEIGHTS["experience"]`.
- **Workload Penalty:** `- active_tasks * WEIGHTS["workload"]`.
- **Context Score:** Incorporates `population_map`, `rainfall_map`, and `URGENCY_WEIGHT` (`low: 1`, `medium: 1.5`, `high: 2`, `critical: 3`).

### 2. Volunteer-Side Disaster Recommendations (`recommend_requests_for_volunteer`)

Strict priority order:
1. **Skills (Highest):** `matched_skills * 100`
2. **Location:** `+40` same district, `+20` same state
3. **Distance:** `max(0.0, MAX_DISTANCE - distance_km) * 0.5` (up to `25`)
4. **Experience (Lowest):** `min(completed_tasks, 20) * 0.25` (up to `5`)

### 3. Supply → Request Scoring (`GET /resources/{id}/recommendations`)

Extracts keywords from each open request's `title`, `description`, and `required_skills`:
- **Supply Name Keyword Match:** `+60` per positive match (up to 4)
- **Category / Need Synonym Match:** `+25` per positive match (up to 4)
- **Negation-Aware Matching:** Uses word boundaries and rejects negated phrases such as `"food not required"`, `"no water needed"`, or `"without rice"`
- **Urgency Bonus:** `critical` `+45`, `high` `+30`, `medium` `+15`, `low` `+5`
- **Location Bonus:** `+20` same district, `+10` same state
- **Unfulfilled Supply Demand:** `+40` if `request_supply_needs` shows remaining quantity needed for that category
- **Request Scale:** `+2` per `volunteers_required` (up to `+20`)

---

## Real-Time Coordination & Concurrency

- **Server-Sent Events (`GET /events`):** Implemented in `backend/app/utils/events.py` using per-client `asyncio.Queue` subscribers. State mutations (creating/deleting requests, assigning/allocating volunteers, fulfilling missions, submitting field reports, managing/dispatching supplies) broadcast `missions_updated`.
- **Fallback Sync:** Both dashboards also run 5-second background polling and re-sync on window `focus`.
- **Aligned Stats:** Both `NGODashboard` and `VolunteerDashboard` calculate `Total Missions`, `High Priority`, and `Active Missions` from the full unfiltered `/requests/` list so numbers stay identical even while searching.
- **Database Concurrency:**
  - Row-level locking (`.with_for_update()`) on `Resources` during dispatch, update, and delete operations prevents simultaneous over-allocation on MySQL.
  - SQLite fallback enables `PRAGMA journal_mode=WAL` and `PRAGMA busy_timeout=5000`.

---

## Security & Validation

- **Signed Bearer Tokens (`backend/app/utils/auth.py`):** HMAC-SHA256 signed tokens with expiration, verified via `hmac.compare_digest`.
- **Separated Role Token Keys:** Frontend stores `impactsync_ngo_token` and `impactsync_volunteer_token` independently so switching between NGO and Volunteer dashboards in the same browser never causes `403 Insufficient permissions`.
- **RBAC & IDOR Protection:**
  - `require_role("ngo")` protects request creation/update/deletion, volunteer allocation, mission fulfillment, and supply management/dispatch.
  - `require_role("ngo", "volunteer")` protects `POST /assign/{request_id}/{volunteer_id}`, `POST /field-reports/`, and `PUT`/`DELETE /volunteers/{id}` (volunteers can only modify or delete their own profile).
  - Unauthenticated `GET /volunteers/{id}` does **not** issue tokens.
- **Password Hashing:** NGO accounts use `PBKDF2-HMAC-SHA256` with per-user 16-byte random salt and 100,000 iterations.
- **CORS:** Configured via `CORS_ORIGINS` env var (defaults to `http://localhost:5173,http://127.0.0.1:5173`).
- **Input Validation:** Both Pydantic schemas and frontend forms validate volunteer name, phone (10–15 digits, optional leading `+`), email format (supports all domains: Gmail, Outlook/Bing, Yahoo, custom), district, state, address, and skills.

---

## Tech Stack

| Component | Technology |
| --- | --- |
| **Frontend** | React 19, Vite 8, Tailwind CSS 4, React Router 7 (lazy route code splitting), Framer Motion, Leaflet / React-Leaflet, Lucide React |
| **Backend** | Python 3.13, FastAPI, SQLAlchemy 2, Pydantic v2, Uvicorn |
| **Database** | MySQL (`PyMySQL` + `cryptography`) with automatic SQLite WAL-mode fallback |
| **API Architecture** | REST APIs + Server-Sent Events (SSE) |
| **Matching Logic** | Weighted Scoring Algorithm + Negation-Aware Keyword Matching |

---

## Project Structure

```text
ngo-smart-resource-allocation/
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI app, CORS, SSE /events, startup column checks
│   │   ├── database.py              # MySQL / SQLite SQLAlchemy engine & WAL pragma
│   │   ├── models/
│   │   │   ├── ngos.py              # NGOs table
│   │   │   ├── volunteers.py        # Volunteers table
│   │   │   ├── requests.py          # Disaster requests (ngo_requests) table
│   │   │   ├── assignments.py       # Multi-assignment tracking (volunteer_assignments)
│   │   │   ├── resources.py         # Resources, ResourceAllocations, RequestSupplyNeeds
│   │   │   └── field_reports.py     # FieldReports table
│   │   ├── schemas/                 # Pydantic validation schemas
│   │   ├── routes/                  # volunteers, requests, allocation, matching, assignment, fulfillment, ngos, field_reports, resources
│   │   ├── services/                # allocation_service, matching, assignment, fulfillment, data_loader, seed
│   │   └── utils/                   # auth.py (tokens & RBAC), events.py (SSE), geocode.py
│   ├── requirements.txt
│   └── LICENSE
├── frontend/
│   ├── src/
│   │   ├── App.jsx                  # Lazy-loaded routes & role-aware PrivateRoute
│   │   ├── api/api.jsx              # Fetch wrapper, separated role tokens, SSE subscriber
│   │   ├── components/
│   │   │   ├── Landingpage.jsx      # Madad landing page
│   │   │   ├── PublicLayout.jsx     # Shared public header, floating glass nav, RoleModal
│   │   │   ├── NGOHeader.jsx        # Shared Madad header for NGO pages
│   │   │   ├── VolunteerHeader.jsx  # Shared Madad header for Volunteer pages
│   │   │   ├── NGODashboard.jsx     # Missions, willing volunteers, supply inventory, Dispatch/Quick Dispatch
│   │   │   ├── VolunteerDashboard.jsx # Recommendations, autocomplete search, priority cards, map
│   │   │   ├── Volunteer.jsx        # Volunteer Network directory
│   │   │   ├── VolunteerForm.jsx    # Registration with validation
│   │   │   ├── VolunteerLogin.jsx   # Volunteer login
│   │   │   ├── VolunteerProfile.jsx # Volunteer profile view
│   │   │   ├── LoginCredential.jsx  # NGO login/register
│   │   │   ├── NgoProfile.jsx       # NGO profile view
│   │   │   ├── FieldReport.jsx      # Verified field report submission
│   │   │   └── ImpactMap.jsx        # Tactical Leaflet heatmap
│   │   └── utils/                   # leafletSetup, toastContext
│   └── package.json
└── README.md
```

---

## Setup & Running Locally

### 1. Database Configuration (MySQL)

Create the database in MySQL Workbench or the MySQL CLI:

```sql
CREATE DATABASE ngo_allocation;
```

Create `backend/.env`:

```env
DB_USER=root
DB_PASSWORD=your_password
DB_HOST=127.0.0.1
DB_NAME=ngo_allocation
APP_SECRET_KEY=replace-with-a-strong-random-secret
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

> **Notes:**
> - Using `DB_USER`, `DB_PASSWORD`, `DB_HOST`, and `DB_NAME` automatically URL-encodes special characters in passwords.
> - MySQL 8+ `caching_sha2_password` auth requires `cryptography` in the virtual environment (`./venv/bin/python -m pip install cryptography`).
> - If MySQL env vars are omitted, the backend falls back to local SQLite (`backend/ngo_allocation.db`) in WAL mode.

### 2. Start the Backend

From the project root:

```bash
cd backend && ../venv/bin/python -m uvicorn app.main:app --reload --port 8000
```

On startup, SQLAlchemy automatically creates all tables, runs idempotent column checks for `resources.batch_code` and `resources.expiry_date`, and seeds initial sample data if empty.

### 3. Start the Frontend

In a second terminal from the project root:

```bash
cd frontend && npm install && npm run dev
```

Open **http://localhost:5173/**.

---

## Database Schema Overview

| Table | Purpose |
| --- | --- |
| `ngos` | Registered NGOs, hashed passwords, locations, status |
| `volunteers` | Volunteer profiles, skills, coordinates, availability, task counts |
| `ngo_requests` | Disaster relief missions with urgency, skills, location, fulfillment status |
| `volunteer_assignments` | Individual active/completed assignments supporting up to 3 concurrent missions per volunteer |
| `resources` | Relief supplies with category, quantity, unit, `batch_code`, and `expiry_date` |
| `resource_allocations` | Audit log of supply quantities dispatched to requests |
| `request_supply_needs` | Per-request supply demand (`quantity_needed` vs `quantity_fulfilled`) by category |
| `field_reports` | Verified impact reports submitted by volunteers |

---

## Main API Endpoints

| Method & Path | Access | Description |
| --- | --- | --- |
| `POST /ngos/register`, `POST /ngos/login` | Public | Register or login an NGO (returns signed `ngo` token) |
| `GET /ngos/`, `GET /ngos/{ngo_id}` | Public | List or fetch NGO details |
| `POST /volunteers/`, `POST /volunteers/login` | Public | Register or login a volunteer (returns signed `volunteer` token) |
| `GET /volunteers/`, `GET /volunteers/{id}` | Public | List or fetch volunteer profiles (no token leaked) |
| `PUT /volunteers/{id}`, `DELETE /volunteers/{id}` | NGO or owning Volunteer | Update or delete a volunteer profile |
| `GET /volunteers/{id}/recommendations` | Public | Ranked disaster recommendations for a volunteer |
| `GET /volunteers/{id}/assignments` | Public | Active & completed mission assignments for a volunteer |
| `GET /requests/`, `GET /requests/search/?q=` | Public | List/search requests sorted by urgency (`critical` → `low`) |
| `POST /requests/`, `PUT /requests/{id}`, `DELETE /requests/{id}` | NGO | Create, update, or delete disaster requests |
| `GET /match-volunteers/{request_id}` | Public | Read-only preview of weighted-score volunteer matches |
| `POST /allocation/{request_id}` | NGO | Allocate top-scoring volunteers to a request |
| `POST /assign/{request_id}/{volunteer_id}` | NGO or Volunteer | Assign a specific volunteer to a request |
| `POST /mark-fulfilled/{request_id}` | NGO | Mark request fulfilled and update volunteer tasks |
| `GET /resources/` | Public | List relief supply inventory |
| `POST /resources/`, `PUT /resources/{id}`, `DELETE /resources/{id}` | NGO | Create, update, or delete relief supplies (with batch & expiry) |
| `GET /resources/{id}/recommendations` | Public | Score open requests for Dispatch / Quick Dispatch |
| `POST /resources/{id}/allocate/{request_id}` | NGO | Dispatch stock (row-locked, blocks expired items, updates demand) |
| `GET /resources/needs/{request_id}`, `POST /resources/needs/{request_id}` | Public (GET) / NGO (write) | View or set supply-demand targets per request |
| `GET /resources/allocations` | Public | Audit log of supply allocations |
| `GET /field-reports/`, `POST /field-reports/` | Public (GET) / NGO or Volunteer (POST) | List or submit verified field reports |
| `GET /events` | Public | Server-Sent Events stream for real-time updates |
| `GET /health` | Public | Health check |

---

## Known Limitations & Production Notes

- Set a strong `APP_SECRET_KEY` in `backend/.env` before deploying (a dev fallback is used locally).
- Set `CORS_ORIGINS` to your production frontend origin(s).
- Distance calculations use Haversine straight-line distance rather than a live road-routing API.
- Email and phone validation check format/syntax only; live OTP/SMTP verification requires an external provider.
- Scoring weights and category keywords are currently defined in code rather than per-NGO database settings.

---

## License

See [backend/LICENSE](backend/LICENSE).
