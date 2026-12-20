import pytest

from scripts import reembed_lecture_chunks as script


class _Ctx:
    def __init__(self, value):
        self.value = value

    async def __aenter__(self):
        return self.value

    async def __aexit__(self, *_exc):
        return False


class FakeConn:
    def __init__(self, rows):
        self.rows = rows
        self.executemany_calls = []
        self.transaction_count = 0

    async def fetch(self, sql):
        assert 'lecture_chunks' in sql
        return self.rows

    def transaction(self):
        self.transaction_count += 1
        return _Ctx(self)

    async def executemany(self, sql, rows):
        self.executemany_calls.append((sql, rows))


class FakePool:
    def __init__(self, conn):
        self.conn = conn

    def acquire(self):
        return _Ctx(self.conn)


def patch_pool(monkeypatch, conn):
    pool = FakePool(conn)
    closed = []

    async def fake_init():
        return pool

    async def fake_close():
        closed.append(True)

    monkeypatch.setattr(script, 'init_db_pool', fake_init)
    monkeypatch.setattr(script, 'close_db_pool', fake_close)
    return closed


def rows():
    return [
        {'id': '11111111-1111-1111-1111-111111111111', 'content': 'alpha', 'lecture_title': 'Lecture A'},
        {'id': '22222222-2222-2222-2222-222222222222', 'content': 'beta', 'lecture_title': 'none'},
    ]


@pytest.mark.asyncio
async def test_reembed_writes_all_chunks_as_documents(monkeypatch):
    conn = FakeConn(rows())
    closed = patch_pool(monkeypatch, conn)
    embed_calls = []

    def fake_embed(text, *, kind, title, task='search result'):
        embed_calls.append((text, kind, title, task))
        return [0.01] * 768

    monkeypatch.setattr(script, 'embed_text', fake_embed)

    assert await script.run(batch_size=1) == 2

    assert embed_calls == [
        ('alpha', 'document', 'Lecture A', 'search result'),
        ('beta', 'document', 'none', 'search result'),
    ]
    assert conn.transaction_count == 1
    assert len(conn.executemany_calls) == 1
    written = conn.executemany_calls[0][1]
    assert [row_id for row_id, _ in written] == [
        '11111111-1111-1111-1111-111111111111',
        '22222222-2222-2222-2222-222222222222',
    ]
    assert all(len(vector) == 768 for _, vector in written)
    assert closed == [True]


@pytest.mark.asyncio
async def test_reembed_no_chunks_is_noop(monkeypatch):
    conn = FakeConn([])
    closed = patch_pool(monkeypatch, conn)

    def fail_embed(*_args, **_kwargs):
        raise AssertionError('embed_text should not be called')

    monkeypatch.setattr(script, 'embed_text', fail_embed)

    assert await script.run() == 0
    assert conn.executemany_calls == []
    assert conn.transaction_count == 0
    assert closed == [True]


@pytest.mark.asyncio
async def test_reembed_rejects_wrong_dimensions_without_writing(monkeypatch):
    conn = FakeConn(rows()[:1])
    closed = patch_pool(monkeypatch, conn)
    monkeypatch.setattr(script, 'embed_text', lambda *a, **k: [0.01] * 32)

    with pytest.raises(RuntimeError, match='Chunk .* returned 32 dimensions'):
        await script.run()

    assert conn.executemany_calls == []
    assert closed == [True]
