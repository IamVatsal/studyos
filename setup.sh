#!/usr/bin/env bash
# StudyOS setup for macOS/Linux (including Arch/Omarchy/Ubuntu).
# Run from the repository root: bash ./setup.sh
set -Eeuo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

step() { printf '\n\033[1;36m==> %s\033[0m\n' "$1"; }
fail() { printf '\n\033[1;31mERROR: %s\033[0m\n' "$1" >&2; exit 1; }
command -v node >/dev/null 2>&1 || fail "Node.js 20+ is required. Install it from https://nodejs.org/."
command -v npm >/dev/null 2>&1 || fail "npm is required (normally installed with Node.js)."
command -v python3 >/dev/null 2>&1 || fail "Python 3.11+ is required."
command -v docker >/dev/null 2>&1 || fail "Docker is required. Install Docker Engine/Desktop and the Compose plugin."
command -v openssl >/dev/null 2>&1 || fail "OpenSSL is required to generate local secrets."
node_major="$(node -p 'Number(process.versions.node.split(".")[0])')"
(( node_major >= 20 )) || fail "Node.js 20+ required; found $(node --version)."
python_version="$(python3 -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')"
python3 -c 'import sys; raise SystemExit(0 if sys.version_info >= (3,11) else 1)' || fail "Python 3.11+ required; found $python_version."
docker info >/dev/null 2>&1 || fail "Docker is installed but the daemon is not running. Start Docker and retry."
docker compose version >/dev/null 2>&1 || fail "Docker Compose v2 plugin is required."
[[ -f "$ROOT/docker-compose.yml" ]] || fail "docker-compose.yml not found at repository root."
for dir in backend ai-api Frontend; do [[ -d "$ROOT/$dir" ]] || fail "Expected directory '$dir' not found."; done

step "Checking prerequisites"
printf 'Node %s | Python %s | Docker Compose available\n' "$(node --version)" "$python_version"

make_secret() { openssl rand -hex 32; }
# Add a key only when absent. Existing environment values are intentionally preserved.
set_env_if_missing() {
  local file="$1" key="$2" value="$3"
  touch "$file"
  if ! grep -qE "^[[:space:]]*${key}[[:space:]]*=" "$file"; then
    printf '%s="%s"\n' "$key" "$value" >> "$file"
    printf '  Added %s to %s\n' "$key" "$file"
  else
    printf '  Preserved existing %s in %s\n' "$key" "$file"
  fi
}
read_env_value() {
  local file="$1" key="$2"
  [[ -f "$file" ]] || return 0
  sed -nE "s/^[[:space:]]*${key}[[:space:]]*=[[:space:]]*['\"]?([^'\"]*)['\"]?[[:space:]]*$/\\1/p" "$file" | head -n1
}

step "Creating environment files (existing values are preserved)"
BACKEND_ENV="$ROOT/backend/.env"
AI_ENV="$ROOT/ai-api/.env"
FRONTEND_ENV="$ROOT/Frontend/.env"
INTERNAL_KEY="$(read_env_value "$BACKEND_ENV" INTERNAL_SERVICE_KEY)"
[[ -n "$INTERNAL_KEY" ]] || INTERNAL_KEY="$(read_env_value "$AI_ENV" INTERNAL_SERVICE_KEY)"
[[ -n "$INTERNAL_KEY" ]] || INTERNAL_KEY="$(make_secret)"
JWT_SECRET="$(make_secret)"

set_env_if_missing "$BACKEND_ENV" PORT "4000"
set_env_if_missing "$BACKEND_ENV" DATABASE_URL "postgresql://studyos:123@localhost:5439/studyos?schema=public"
set_env_if_missing "$BACKEND_ENV" REDIS_URL "redis://localhost:6379"
set_env_if_missing "$BACKEND_ENV" JWT_SECRET "$JWT_SECRET"
set_env_if_missing "$BACKEND_ENV" JWT_EXPIRES_IN "7d"
set_env_if_missing "$BACKEND_ENV" CORS_ORIGIN "http://localhost:3000"
set_env_if_missing "$BACKEND_ENV" AI_API_URL "http://localhost:8000"
set_env_if_missing "$BACKEND_ENV" INTERNAL_SERVICE_KEY "$INTERNAL_KEY"

GEMINI_KEY="${GEMINI_API_KEY:-$(read_env_value "$AI_ENV" GEMINI_API_KEY)}"
if [[ -z "$GEMINI_KEY" ]]; then
  read -r -p "Enter your Google Gemini API key (leave blank to configure later): " GEMINI_KEY
fi
[[ -n "$GEMINI_KEY" ]] || GEMINI_KEY="REPLACE_WITH_GEMINI_API_KEY"
set_env_if_missing "$AI_ENV" GEMINI_API_KEY "$GEMINI_KEY"
set_env_if_missing "$AI_ENV" DATABASE_URL "postgresql://studyos:123@localhost:5439/studyos"
set_env_if_missing "$AI_ENV" INTERNAL_SERVICE_KEY "$INTERNAL_KEY"
set_env_if_missing "$AI_ENV" DEFAULT_MODEL "gemini-3.8-flash"
set_env_if_missing "$AI_ENV" EMBEDDING_MODEL "gemini-embedding-2"
set_env_if_missing "$FRONTEND_ENV" VITE_API_URL "http://localhost:4000/api"

# Ensure the internal service key is identical in both files, without silently
# changing a pre-existing value. If both files already had different keys, stop.
BACKEND_KEY="$(read_env_value "$BACKEND_ENV" INTERNAL_SERVICE_KEY)"
AI_INTERNAL_KEY="$(read_env_value "$AI_ENV" INTERNAL_SERVICE_KEY)"
if [[ "$BACKEND_KEY" != "$AI_INTERNAL_KEY" ]]; then
  fail "INTERNAL_SERVICE_KEY differs between backend/.env and ai-api/.env. Set both to the same value, then rerun."
fi

step "Starting PostgreSQL/pgvector and Redis"
docker compose up -d

step "Waiting for PostgreSQL (5439) and Redis (6379)"
for _ in $(seq 1 60); do
  pg_ok=0; redis_ok=0
  (echo >/dev/tcp/127.0.0.1/5439) >/dev/null 2>&1 && pg_ok=1 || true
  (echo >/dev/tcp/127.0.0.1/6379) >/dev/null 2>&1 && redis_ok=1 || true
  if (( pg_ok && redis_ok )); then break; fi
  sleep 2
done
(( pg_ok && redis_ok )) || fail "PostgreSQL and Redis did not both become reachable within 120 seconds. Check 'docker compose ps' and logs."

step "Installing backend dependencies and preparing Prisma"
[[ -f "$ROOT/backend/package.json" ]] || fail "backend/package.json not found."
[[ -f "$ROOT/backend/prisma/schema.prisma" ]] || fail "backend/prisma/schema.prisma not found."
(
  cd "$ROOT/backend"
  npm install
  npm run prisma:generate
  npm run prisma:migrate -- --name init
  npm run prisma:seed
)

step "Installing AI API dependencies"
[[ -f "$ROOT/ai-api/requirements.txt" ]] || fail "ai-api/requirements.txt not found."
[[ -f "$ROOT/ai-api/app/main.py" ]] || fail "ai-api/app/main.py not found."
python3 -m venv "$ROOT/ai-api/.venv"
"$ROOT/ai-api/.venv/bin/python" -m pip install --upgrade pip
"$ROOT/ai-api/.venv/bin/python" -m pip install -r "$ROOT/ai-api/requirements.txt"

step "Installing frontend dependencies"
[[ -f "$ROOT/Frontend/package.json" ]] || fail "Frontend/package.json not found."
(cd "$ROOT/Frontend" && npm install)

printf '\n\033[1;32mStudyOS setup completed.\033[0m\n'
if [[ "$GEMINI_KEY" == "REPLACE_WITH_GEMINI_API_KEY" ]]; then
  printf '\033[1;33mIMPORTANT: Add a valid GEMINI_API_KEY to ai-api/.env before using AI features.\033[0m\n'
fi
cat <<EOF

Start each service in a separate terminal:
  Backend : cd "$ROOT/backend" && npm run dev
  AI API  : cd "$ROOT/ai-api" && source .venv/bin/activate && uvicorn app.main:app --reload --port 8000
  Frontend: cd "$ROOT/Frontend" && npm run dev

URLs: Frontend http://localhost:3000 | Backend http://localhost:4000 | AI docs http://localhost:8000/docs
EOF
