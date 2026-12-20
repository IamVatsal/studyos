# AGENTS.md

## Shape and execution flow
- Three independent packages; **no root `package.json`/workspace**. Run `npm`/`pip` commands from the package directory: `Frontend/` (React 19 + Vite, :3000), `backend/` (Express + Prisma, :4000), `ai-api/` (FastAPI, :8000).
- Flow: `Frontend/src/lib/apiClient.ts` → `backend/src/routes/index.ts` (`/api/*`, JWT + RBAC) → Postgres/pgvector and `ai-api/app/routers/ai.py` (`/ai/*`, internal key) → Gemini.
- `backend/src/routes/index.ts` is the auth map: nearly every router is behind `requireAuth`; `/api/admin/*` also requires `Admin`. Public `/api/auth/register` always creates a `Student`.
- Lecture upload is fire-and-forget: `backend/src/modules/lectures/lectures.routes.ts` writes to `uploads/` resolved from **`process.cwd()`**, then sends that local file path to `/ai/lectures/process` (202 + FastAPI BackgroundTask). Launch backend with cwd `backend/` and run both services on the same filesystem.

## Setup and commands
- Root `README.md` + `docker-compose.yml` + the existing `.env` files are the sources of truth. The per-package READMEs are stale (5432 URLs) or AI Studio boilerplate (frontend `GEMINI_API_KEY`); ignore those for local runs.
- Infra: `docker compose up -d` (Postgres+pgvector on host **5439**, Redis 6379), then `python check_db.py`. `check_db.py` needs `asyncpg`; on Windows use `ai-api\.venv\Scripts\python.exe check_db.py`. It can take a DSN argument, else reads `backend/.env` then `ai-api/.env`.
- Backend, from `backend/`: `npm install` → `npm run prisma:generate` → `npm run prisma:migrate -- --name init` → `npm run prisma:seed` → `npm run dev`. `prisma:generate` is mandatory before dev/build because route code imports generated Prisma enums.
- AI API, from `ai-api/`: create venv, `pip install -r requirements-dev.txt` (includes `requirements.txt` plus pytest tooling; production-only installs can use `requirements.txt`), `uvicorn app.main:app --reload --port 8000`; OpenAPI at `/docs`. `GEMINI_API_KEY` belongs in `ai-api/.env` only.
- `INTERNAL_SERVICE_KEY` must match in `backend/.env` and `ai-api/.env`; every `/ai/*` route rejects mismatches with 401. Backend env is validated via Zod at startup; missing/short values fail fast.
- AI models: generation is pinned to `gemini-3.8-flash` (AI API default, `ai-api/.env`, and the DB `system_config` row passed by backend). Embeddings use `gemini-embedding-2` with `output_dimensionality=768` to match `lecture_chunks.embedding vector(768)`. Old `text-embedding-004` vectors are incompatible; after switching models run `ai-api\.venv\Scripts\python.exe -m scripts.reembed_lecture_chunks` from `ai-api/` during a maintenance window (back up Postgres first). Admin UI only offers valid Gemini model IDs.
- Frontend, from `Frontend/`: `npm install` → `npm run dev`; `VITE_API_URL` defaults to `http://localhost:4000/api`.
- After seeding: student `vatsal@university.edu` / `student123`, admin `admin@studyos.edu` / `admin123`.

## Verification and gotchas
- No CI, ESLint, or Prettier is configured. Verification: from `backend/` run `npm run build` and `npm test` (Vitest: mocks plus a live Postgres smoke test that skips if DB is unreachable); from `Frontend/` run `npm run lint`, `npm test` (Vitest), `npm run build`, and optionally `npm run test:e2e` (set `E2E_BASE_URL` to a running frontend; install Playwright's Chromium with `npx playwright install chromium` on first use); from `ai-api/` run `python -m pytest -q` (Pytest: mocked Gemini/asyncpg plus live DB diagnostics). Also check `GET /api/health` and `GET /health` (AI API, DB-dependent).
- `Frontend/vite.config.ts` intentionally disables HMR and file watching when `DISABLE_HMR=true` (AI Studio). Don't "fix" that block; restart the dev server to pick up edits in that mode.
- `Frontend`'s `npm run clean` uses `rm -rf`; it fails in the stock Windows shell.
- Prisma `P1000` after changing the Docker password: `docker compose down -v && docker compose up -d` (the `POSTGRES_PASSWORD` is only applied on first volume creation).
- `Frontend/src/lib/mockServices.ts` is unused; real data comes from `apiClient.ts`. Only `PLATFORM_GROWTH_DATA` from `mockData.ts` is still used (admin chart).

## Testing Standards
- **Unit & Integration Framework**: Vitest (backend + Frontend), Pytest (`ai-api/` + root `check_db.py`)
- **E2E Framework**: Playwright
- **Naming & Location**: Co-locate unit/integration tests as `*.test.ts` (Node) or `test_*.py` under `ai-api/tests/`; place E2E specs in `Frontend/tests/e2e/*.spec.ts`.
- **Rules**: Mock external network calls (Gemini, backend/AI API HTTP, Prisma/asyncpg pools); cover happy paths, edge cases, and error states. Real DB smoke tests skip cleanly when Postgres is unavailable.
