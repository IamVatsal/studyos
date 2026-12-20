import pytest

import app.db.pool as pool_module
from app.core.config import settings


class _Ctx:
    def __init__(self, value):
        self.value = value

    async def __aenter__(self):
        return self.value

    async def __aexit__(self, *_exc):
        return False


class FakeConn:
    def __init__(self, table_exists=True):
        self.table_exists = table_exists
        self.executes = []

    async def execute(self, sql):
        self.executes.append(sql)

    async def fetchval(self, sql):
        assert 'to_regclass' in sql
        return self.table_exists


class FakePool:
    def __init__(self, conn):
        self.conn = conn
        self.closed = False

    def acquire(self):
        return _Ctx(self.conn)

    async def close(self):
        self.closed = True


@pytest.fixture(autouse=True)
def reset_pool(monkeypatch):
    monkeypatch.setattr(pool_module, '_pool', None)


@pytest.mark.asyncio
@pytest.mark.parametrize('table_exists,expect_index', [(True, True), (False, False)])
async def test_init_db_pool_registers_vector_and_creates_hnsw_index(
    monkeypatch, table_exists, expect_index
):
    conn = FakeConn(table_exists)
    pool = FakePool(conn)
    captured = {}

    async def fake_create_pool(dsn, init, min_size, max_size):
        captured.update(dsn=dsn, min_size=min_size, max_size=max_size)
        await init(conn)
        return pool

    async def fake_register_vector(connection):
        captured['registered'] = connection is conn

    monkeypatch.setattr(pool_module.asyncpg, 'create_pool', fake_create_pool)
    monkeypatch.setattr(pool_module, 'register_vector', fake_register_vector)
    monkeypatch.setattr(
        settings,
        'database_url',
        'postgresql://studyos:secret@localhost:5439/studyos?schema=public',
    )

    result = await pool_module.init_db_pool()

    assert result is pool
    assert captured == {'dsn': 'postgresql://studyos:secret@localhost:5439/studyos', 'min_size': 2, 'max_size': 10, 'registered': True}
    assert any('CREATE EXTENSION' in sql for sql in conn.executes)
    has_index = any('hnsw' in sql.lower() for sql in conn.executes)
    assert has_index is expect_index
    assert pool_module.get_db_pool() is pool

    await pool_module.close_db_pool()
    assert pool.closed
    with pytest.raises(RuntimeError, match='Database pool is not initialized'):
        pool_module.get_db_pool()


@pytest.mark.asyncio
async def test_init_db_pool_is_idempotent(monkeypatch):
    conn = FakeConn()
    pool = FakePool(conn)
    calls = []

    async def fake_create_pool(**_kwargs):
        calls.append(1)
        return pool

    async def fake_register_vector(_connection):
        return None

    monkeypatch.setattr(pool_module.asyncpg, 'create_pool', fake_create_pool)
    monkeypatch.setattr(pool_module, 'register_vector', fake_register_vector)

    await pool_module.init_db_pool()
    await pool_module.init_db_pool()
    assert len(calls) == 1
