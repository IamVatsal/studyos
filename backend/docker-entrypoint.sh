#!/bin/sh
set -e

echo "[studyos-backend] Applying database migrations..."
npx prisma migrate deploy

SEED_MODE="${SEED_DB:-auto}"
if [ "$SEED_MODE" = "true" ]; then
  echo "[studyos-backend] Seeding database (SEED_DB=true)..."
  npx tsx prisma/seed.ts
elif [ "$SEED_MODE" = "auto" ]; then
  USER_COUNT=$(node -e "import('@prisma/client').then(async ({ PrismaClient }) => { const p = new PrismaClient(); try { console.log(await p.user.count()); } finally { await p.\$disconnect(); } }).catch(() => console.log(-1));" 2>/dev/null || echo "-1")
  if [ "$USER_COUNT" = "0" ]; then
    echo "[studyos-backend] Empty database detected; seeding initial demo accounts..."
    npx tsx prisma/seed.ts
  fi
fi

exec "$@"
