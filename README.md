# StudyOS — AI-Powered Learning Intelligence Platform

StudyOS is a full-stack academic workspace that converts uploaded lectures (audio, video, PDFs, and text notes) into searchable transcripts, structured study guides, timed MCQ quizzes, draggable concept maps, and a RAG-grounded AI tutor—backed by role-based access control (`Student` and `Admin`).

---

## Architecture

```text
StudyOS/
├── Frontend/             # React 19 + TypeScript + Vite + Tailwind CSS (port 3000)
│   └── src/
│       ├── components/   # Student views & Role-Based Admin Console
│       ├── lib/          # apiClient.ts (JWT Bearer client)
│       └── types.ts      # Shared domain interfaces
├── backend/              # Node.js + Express + TypeScript + Prisma ORM (port 4000)
│   ├── prisma/           # schema.prisma (22 models + pgvector) & seed.ts
│   └── src/
│       ├── clients/      # Typed internal client -> ai-api/
│       ├── middleware/   # JWT auth & requireRole('Admin') RBAC
│       └── modules/      # auth, users, subjects, lectures, notes, study-guides,
│                         # quizzes, concept-maps, chat, search, analytics, notifications, admin
├── ai-api/               # Python + FastAPI + google-genai + asyncpg/pgvector (port 8000)
│   └── app/
│       ├── core/         # Settings, X-Internal-Service-Key guard, Gemini helpers
│       ├── db/           # asyncpg pool + pgvector codec & HNSW index setup
│       ├── pipelines/    # Lecture ingestion/embedding & semantic search/RAG retrieval
│       ├── routers/      # /ai/* endpoints
│       └── schemas/      # Pydantic contracts aligned with Frontend/src/types.ts
├── docker-compose.yml    # Full stack: postgres (:5439), redis (:6379), backend (:4000), ai-api (:8000), frontend (:3000)
└── check_db.py           # PostgreSQL connectivity, IPv4/IPv6, and pgvector diagnostic script
```

**Request flow:** `Frontend (:3000)` → `backend (:4000, JWT + RBAC)` → `PostgreSQL/pgvector (:5439)` & `ai-api (:8000, X-Internal-Service-Key)` → `Google Gemini API`.

---

## Features

### Student Workspace

- **Lecture Library & Ingestion**: Upload `.mp3`, `.mp4`, `.wav`, `.m4a`, `.pdf`, `.txt`, or `.md` files; `ai-api` extracts transcripts, summaries, key topics, and glossary definitions, then chunks and embeds them into `pgvector` (`gemini-embedding-2`, 768 dims).
- **AI Note Synthesizer**: Compiles rough class notes into structured summaries, bullet highlights, and glossary cards.
- **Study Guides, Quizzes & Concept Maps**: Generate multi-chapter study guides (with viva questions & common mistakes), timed MCQ quizzes with score tracking, and interactive SVG concept maps with persisted drag-and-drop node positions and inline edits.
- **RAG AI Tutor**: Global and lecture-scoped chat threads grounded in `lecture_chunks` with configurable tutor style (`concise`, `elaborate`, `interactive`).
- **Semantic Search & Analytics**: Cosine-similarity search across uploaded lectures plus daily study activity charts and recent activity logs.

### Admin Console (`Role: Admin`)

- Manage student accounts (search, suspend/activate, change subscription tier).
- Moderate and delete uploaded study materials (automatically reclaims user storage quota).
- Configure platform-wide AI parameters (`aiModel`, `ragEnabled`, `maxUploadMB`).
- Broadcast targeted system notifications (`All`, `Free`, `Pro`, `Enterprise`) and inspect system audit logs.

---

## Prerequisites

- **Node.js** 20+
- **Python** 3.11+
- **Docker Desktop** (for PostgreSQL + `pgvector` and Redis)
- A **Google Gemini API Key**

---

## Environment Setup

### 1. `backend/.env`

```env
PORT=4000
DATABASE_URL="postgresql://studyos:123@localhost:5439/studyos?schema=public"
REDIS_URL="redis://localhost:6379"
JWT_SECRET="replace-with-a-strong-random-secret"
JWT_EXPIRES_IN="7d"
CORS_ORIGIN="http://localhost:3000"
AI_API_URL="http://localhost:8000"
INTERNAL_SERVICE_KEY="studyos-internal-dev-key"
```

### 2. `ai-api/.env`

```env
GEMINI_API_KEY="your-real-gemini-api-key"
DATABASE_URL="postgresql://studyos:123@localhost:5439/studyos"
INTERNAL_SERVICE_KEY="studyos-internal-dev-key"
DEFAULT_MODEL="gemini-3.8-flash"
EMBEDDING_MODEL="gemini-embedding-2"
```

_(Keep `INTERNAL_SERVICE_KEY` identical in `backend/.env` and `ai-api/.env`.)_

### 3. `Frontend/.env` _(optional)_

Defaults to `http://localhost:4000/api`. Override only if your backend runs elsewhere:

```env
VITE_API_URL="http://localhost:4000/api"
```

---

## Automated Setup

**Windows:**

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\setup.ps1
```

**Linux:**

```bash
chmod +x setup.sh
./setup.sh
```

## Quick Start

### Option A — Full Stack with Docker Compose (Recommended)

Ensure `backend/.env` (with `JWT_SECRET` and `INTERNAL_SERVICE_KEY`) and `ai-api/.env` (with `GEMINI_API_KEY` and the matching `INTERNAL_SERVICE_KEY`) exist, then start all services with one command:

```bash
docker compose up --build
```

Add `-d` to run in the background (`docker compose up --build -d`). On startup, `backend` automatically runs `prisma migrate deploy` and seeds the initial demo accounts if the database is empty (override with `SEED_DB=true` or `SEED_DB=false`). Uploaded lecture files are shared between `backend` and `ai-api` via the `uploads_data` volume mounted at `/app/uploads`, and the frontend proxies `/api/*` directly to `backend:4000`.

- **Frontend**: `http://localhost:3000`
- **Backend API**: `http://localhost:4000/api/health`
- **AI API docs**: `http://localhost:8000/docs`

### Option B — Local Development

### Step 1 — Start PostgreSQL (`pgvector`) & Redis

```bash
docker compose up -d postgres redis
python check_db.py
```

`check_db.py` verifies TCP connectivity, credentials, Docker Linux Postgres vs. local Postgres, and `pgvector` availability.

### Step 2 — Run Core Backend (`http://localhost:4000`)

```bash
cd backend
npm install
npm run prisma:generate
npm run prisma:migrate -- --name init
npm run prisma:seed
npm run dev
```

### Step 3 — Run AI Microservice (`http://localhost:8000`)

```bash
cd ai-api
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Interactive OpenAPI docs are available at `http://localhost:8000/docs`.

### Step 4 — Run Frontend (`http://localhost:3000`)

```bash
cd Frontend
npm install
npm run dev
```

Open **`http://localhost:3000`** in your browser.

---

## Seeded Demo Accounts

| Role        | Email                   | Password     |
| :---------- | :---------------------- | :----------- |
| **Student** | `vatsal@university.edu` | `student123` |
| **Admin**   | `admin@studyos.edu`     | `admin123`   |

_(Public registration via `/api/auth/register` is locked to the `Student` role.)_

---

## API Overview

### Core Backend (`backend/`, `/api/*`)

- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- **Users**: `GET /api/users/me`, `PATCH /api/users/me`, `PATCH /api/users/me/settings`
- **Academic**: `/api/subjects`, `/api/lectures` (`POST /upload`, `GET /:id/status`), `/api/notes/synthesize`, `/api/study-guides`, `/api/quizzes` (`POST /:id/attempts`), `/api/concept-maps` (`PATCH /:id/nodes/:nodeId`)
- **AI & Insights**: `/api/chat/threads`, `POST /api/search/semantic`, `GET /api/analytics/overview`, `/api/notifications`
- **Admin** _(Admin JWT required)_: `/api/admin/overview`, `/api/admin/users`, `/api/admin/materials`, `/api/admin/config`, `/api/admin/notifications/broadcast`, `/api/admin/audit-logs`

### AI Microservice (`ai-api/`, `/ai/*`, requires `X-Internal-Service-Key`)

- `POST /ai/lectures/process` — Async extraction, chunking, and `pgvector` embedding (`202 Accepted`)
- `POST /ai/notes/synthesize` — Structured summary, highlights, and glossary
- `POST /ai/generate/study-guide` | `/quiz` | `/concept-map` — Structured Gemini JSON generation
- `POST /ai/search/semantic` — `pgvector` cosine similarity search
- `POST /ai/chat/respond` — RAG-grounded tutor reply with citations

---

## Troubleshooting

- **Prisma `P1000` authentication error**: PostgreSQL only applies `POSTGRES_PASSWORD` on first volume creation. After changing the password in `docker-compose.yml`, reset the volume with `docker compose down -v && docker compose up -d`.
- **Port conflict on Windows (`5432` / `5433`)**: `docker-compose.yml` uses host port **`5439`** to avoid colliding with local Windows PostgreSQL services. Run `python check_db.py` to confirm you are connecting to the Docker container.
- **CORS blocked in browser**: Access the frontend at `http://localhost:3000` matching `CORS_ORIGIN` in `backend/.env`.
- **AI endpoints return 500**: Confirm `ai-api` is running on port `8000` and `GEMINI_API_KEY` in `ai-api/.env` is set to a valid key.
