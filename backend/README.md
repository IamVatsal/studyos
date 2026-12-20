# StudyOS Backend (`backend/`)

Core REST API, JWT authentication & RBAC (`Student` / `Admin`), PostgreSQL + `pgvector` via Prisma, and proxy client to `ai-api/`.

## Environment Variables (`backend/.env`)

Create a `.env` file inside `backend/`:

```env
PORT=4000
DATABASE_URL="postgresql://studyos:studyos_dev_password@localhost:5432/studyos?schema=public"
REDIS_URL="redis://localhost:6379"
JWT_SECRET="replace-with-a-strong-random-secret"
JWT_EXPIRES_IN="7d"
CORS_ORIGIN="http://localhost:3000"
AI_API_URL="http://localhost:8000"
INTERNAL_SERVICE_KEY="studyos-internal-dev-key"
```

## Quick Start

```bash
# 1. Start PostgreSQL (pgvector) + Redis from the repo root
docker compose up -d

# 2. Install dependencies & push schema
cd backend
npm install
npm run prisma:generate
npm run prisma:migrate -- --name init
npm run prisma:seed

# 3. Start dev server (http://localhost:4000)
npm run dev
```
