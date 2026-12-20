import sys
from pathlib import Path

import asyncpg
import pytest

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from check_db import load_database_url  # noqa: E402


async def test_live_database_has_pgvector_and_studyos_tables():
    dsn = load_database_url(ROOT / 'backend' / '.env')
    if not dsn:
        pytest.skip('backend/.env has no DATABASE_URL')

    try:
        conn = await asyncpg.connect(dsn.split('?')[0], timeout=5)
    except Exception as exc:
        pytest.skip(f'Postgres is not available: {exc}')

    try:
        assert await conn.fetchval('SELECT 1') == 1
        assert await conn.fetchval(
            "SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector')"
        ) is True
        tables = await conn.fetch(
            "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'"
        )
        names = {row['table_name'] for row in tables}
        assert {'users', 'lectures', 'lecture_chunks', 'system_config'} <= names
    finally:
        await conn.close()
