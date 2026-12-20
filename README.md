# Madad — NGO Smart Resource Allocation

> **A centralized, human-in-the-loop disaster-relief platform for coordinating NGOs, volunteers, and essential relief supplies during emergencies.**

[![GitHub](https://img.shields.io/badge/GitHub-Repository-black?logo=github)](https://github.com/cde-ksh/ngo-smart-resource-allocation)
[![Frontend](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-123B36?logo=react)](#tech-stack)
[![Backend](https://img.shields.io/badge/Backend-FastAPI-3E8E7E?logo=fastapi)](#tech-stack)
[![Database](https://img.shields.io/badge/Database-MySQL%20%2F%20SQLite-800020?logo=mysql)](#database-configuration)

---

## Overview

During disasters and emergencies, NGOs operate under tight time and resource constraints. **Madad** centralizes disaster requests, volunteer coordination, field verification, and physical relief supply inventory into one real-time platform.

Instead of blind automation, **all allocation actions are human-in-the-loop**: weighted scoring algorithms rank the best volunteers and most-needed missions, and NGO officials explicitly approve every assignment and supply dispatch.

---

## Key Features

### NGO Operations Hub (`/ngo-dashboard`)
- **Mission Management (CRUD):** Create, search, update, fulfill, and delete disaster requests.
  - Requests are automatically prioritized by urgency (`critical` → `high` → `medium` → `low`) and then recency.
  - Number of people required is optional for `high` and `critical` missions (defaults to `3` and `5` respectively) and mandatory for `low` and `medium`.
- **Human-in-the-Loop Volunteer Allocation:**
  - **Allocate / Auto-Allocate** previews the top weighted-score candidates and requests confirmation before assigning.
  - **Willing Volunteers** lets NGO officials directly assign any available volunteer, even on high-priority missions without strict skill cutoffs.
- **Relief Supply Inventory & Dispatch:**
  - Track `food` (`quantity`), `medicines` (`kits`), `clothing` (`people`), `shelter` (`people`), and `essentials` (`units`).
  - Optional **batch codes** and **expiry dates** with visual `Expired` / `Exp. Soon` (30-day) badges and server-side blocking of expired stock dispatches.
  - Two score-based dispatch flows:
    - **Dispatch:** Lists all open missions sorted by requirement and keyword match score for manual selection and quantity entry.
    - **Quick Dispatch:** Highlights the top 3 most-needed missions (`Most Needed` badge on #1) and asks for confirmation before deducting stock.
  - Negation-aware keyword matching (e.g., `"food not required"` or `"without water"` will not falsely match).
  - Row-level database locking (`SELECT ... FOR UPDATE`) to prevent race conditions during concurrent dispatches.
- **Per-Request Supply-Demand Tracking:** `request_supply_needs` tracks `quantity_needed` vs `quantity_fulfilled` per request and category, boosting unfulfilled missions (`+40`) in dispatch scoring.
- **Action Proof Gallery:** Displays verified field reports submitted by volunteers.

### Volunteer Hub (`/volunteer-dashboard`)
- **Smart Disaster Recommendations:** Ranked list of open disaster locations based on:
  1. Skills (highest priority, with synonym matching such as `first aid` ↔ `medical`)
  2. Location (district / state match)
  3. Distance (Haversine km)
  4. Experience (`completed_tasks`, lowest priority)
- **Live Autocomplete Search:** Floating suggestions dropdown for both emergencies (by title, skills, district, state) and registered NGOs.
- **Multi-Assignment Tracking:** Tracks up to `MAX_TASKS = 3` concurrent active missions per volunteer via `volunteer_assignments`.
- **Live Map Visualization:** Interactive Leaflet map with red SVG location pointers for `high` and `critical` priority missions.
- **Field Reports & Profile:** Submit verified impact reports and manage availability status (`Available` / `Busy`).

### Real-Time Sync & Security
- **Concurrent Dashboards:** Server-Sent Events (`GET /events`) broadcast `missions_updated` on mission, assignment, fulfillment, field report, and supply changes, backed by 5-second fallback polling and window-focus sync.
- **Consistent Mission Counts:** Both NGO and Volunteer dashboards compute `Total Missions`, `High Priority`, and `Active Missions` from the same unfiltered `/requests/` dataset.
- **Role-Based Authentication:** Signed HMAC-SHA256 bearer tokens with separate browser storage keys (`impactsync_ngo_token` and `impactsync_volunteer_token`), `require_role` guards on protected routes, IDOR ownership checks on volunteer profile updates/deletes, and configurable `CORS_ORIGINS`.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, Vite 8, Tailwind CSS 4, React Router (lazy route code splitting), Framer Motion, Leaflet / React-Leaflet, Lucide Icons |
| **Backend** | Python 3.13, FastAPI, SQLAlchemy 2, Pydantic v2, Uvicorn |
| **Database** | MySQL (`PyMySQL` + `cryptography`) with automatic SQLite WAL-mode fallback |
| **Real-Time Sync** | Server-Sent Events (SSE) + polling |
| **Auth** | PBKDF2-SHA256 password hashing (NGOs), HMAC-SHA256 signed bearer tokens |

---

## Project Structure

```text
ngo-smart-resource-allocation/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, SSE /events, startup schema checks
│   │   ├── database.py          # MySQL / SQLite SQLAlchemy engine
│   │   ├── models/              # NGOs, Volunteers, Requests, FieldReports, Resources, VolunteerAssignments, RequestSupplyNeeds
│   │   ├── schemas/             # Pydantic validation schemas
│   │   ├── routes/              # REST API routers
│   │   ├── services/            # Weighted allocation, recommendations, assignment, fulfillment, seed data
│   │   └── utils/               # auth.py (tokens & RBAC), events.py (SSE), geocode.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.jsx              # Lazy-loaded routes & role-aware PrivateRoute
│   │   ├── api/api.jsx          # API client, separated role tokens, SSE subscriber
│   │   ├── components/          # Madad-themed dashboards, shared NGOHeader & VolunteerHeader, ImpactMap, FieldReport, etc.
│   │   └── utils/               # Leaflet setup, toast context
│   └── package.json
└── README.md
```

---

## Setup & Running Locally

### 1. Database Configuration (MySQL)

Create a database named `ngo_allocation` in MySQL (e.g., via MySQL Workbench or CLI):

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

*(If MySQL variables are omitted, the backend automatically falls back to local SQLite `backend/ngo_allocation.db` in WAL mode. For MySQL 8+ `caching_sha2_password` auth, install `cryptography` in the virtual environment.)*

### 2. Start the Backend

From the project root:

```bash
cd backend && ../venv/bin/python -m uvicorn app.main:app --reload --port 8000
```

Tables are created and seeded automatically on startup (including idempotent column checks for `resources.batch_code` and `resources.expiry_date`).

### 3. Start the Frontend

In a second terminal from the project root:

```bash
cd frontend && npm install && npm run dev
```

Open **http://localhost:5173/** in your browser.

---

## Main API Endpoints

| Method & Path | Access | Description |
| --- | --- | --- |
| `POST /ngos/register`, `POST /ngos/login` | Public | Register or login an NGO (returns signed `ngo` token) |
| `POST /volunteers/`, `POST /volunteers/login` | Public | Register or login a volunteer (returns signed `volunteer` token) |
| `GET /volunteers/{id}/recommendations` | Public | Ranked disaster recommendations for a volunteer |
| `GET /volunteers/{id}/assignments` | Public | Active & completed mission assignments for a volunteer |
| `PUT /volunteers/{id}`, `DELETE /volunteers/{id}` | NGO or owning Volunteer | Update or delete volunteer profile |
| `GET /requests/`, `GET /requests/search/?q=` | Public | List/search requests sorted by urgency |
| `POST /requests/`, `PUT /requests/{id}`, `DELETE /requests/{id}` | NGO | Create, update, or delete requests |
| `GET /match-volunteers/{request_id}` | Public | Preview weighted-score volunteer matches |
| `POST /allocation/{request_id}` | NGO | Allocate top-scoring volunteers to a request |
| `POST /assign/{request_id}/{volunteer_id}` | NGO or Volunteer | Assign a specific volunteer to a request |
| `POST /mark-fulfilled/{request_id}` | NGO | Mark request fulfilled and update volunteer tasks |
| `GET /resources/`, `POST /resources/`, `PUT /resources/{id}`, `DELETE /resources/{id}` | Public (GET) / NGO (write) | Manage relief supply inventory (with batch & expiry) |
| `GET /resources/{id}/recommendations` | Public | Score open requests for Dispatch / Quick Dispatch |
| `POST /resources/{id}/allocate/{request_id}` | NGO | Allocate supply stock (blocks expired items, updates demand) |
| `GET /resources/needs/{request_id}`, `POST /resources/needs/{request_id}` | Public (GET) / NGO (write) | Track per-request supply demand & fulfillment |
| `GET /field-reports/`, `POST /field-reports/` | Public (GET) / NGO or Volunteer (POST) | List or submit verified field reports |
| `GET /events` | Public | Server-Sent Events stream for real-time updates |
| `GET /health` | Public | Health check |

---

## Key Security & Production Notes

- Set a strong `APP_SECRET_KEY` in `backend/.env` before deploying (a dev fallback is used locally).
- Set `CORS_ORIGINS` to your production frontend domain(s).
- Email and phone validation check format/syntax only; live OTP/SMTP verification requires an external provider.

---

## License

See [backend/LICENSE](backend/LICENSE).
