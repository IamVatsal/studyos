import asyncio
import socket
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import check_db  # noqa: E402


def test_load_database_url(tmp_path):
    env = tmp_path / '.env'
    env.write_text(
        '# comment\nPORT=4000\nDATABASE_URL="postgresql://studyos:pass@localhost:5439/studyos?schema=public"\n',
        encoding='utf-8',
    )
    assert check_db.load_database_url(env) == (
        'postgresql://studyos:pass@localhost:5439/studyos?schema=public'
    )
    assert check_db.load_database_url(tmp_path / 'missing.env') is None


def test_check_tcp_reports_ipv4_and_ipv6(monkeypatch):
    class FakeSocket:
        def __init__(self, connect_result):
            self.connect_result = connect_result

        def __enter__(self):
            return self

        def __exit__(self, *_exc):
            return False

        def settimeout(self, _seconds):
            return None

        def connect_ex(self, _addr):
            return self.connect_result

    monkeypatch.setattr(
        check_db.socket,
        'getaddrinfo',
        lambda host, port, family, socktype: [
            (family, socket.SOCK_STREAM, 6, '', ('127.0.0.1', port))
        ],
    )
    monkeypatch.setattr(
        check_db.socket,
        'socket',
        lambda family, socktype, proto: FakeSocket(0 if family == socket.AF_INET else 1),
    )
    assert check_db.check_tcp('localhost', 5439) == ['IPv4 (127.0.0.1:5439)']

    monkeypatch.setattr(check_db.socket, 'getaddrinfo', lambda *args: [])
    assert check_db.check_tcp('localhost', 5439) == []


def fake_asyncpg_module(connect):
    class InvalidPasswordError(Exception):
        pass

    class InvalidCatalogNameError(Exception):
        pass

    return SimpleNamespace(
        connect=connect,
        InvalidPasswordError=InvalidPasswordError,
        InvalidCatalogNameError=InvalidCatalogNameError,
    )


async def run_test_postgres(monkeypatch, connect):
    monkeypatch.setitem(sys.modules, 'asyncpg', fake_asyncpg_module(connect))
    monkeypatch.setattr(check_db, 'check_tcp', lambda host, port: ['IPv4 (127.0.0.1:5439)'])
    return await check_db.test_postgres(
        'postgresql://studyos:secret@localhost:5439/studyos?schema=public'
    )


async def test_postgres_diagnostic_success(monkeypatch, capsys):
    class Conn:
        async def fetchval(self, sql):
            if 'version()' in sql:
                return 'PostgreSQL 16.4 on x86_64-pc-linux-gnu'
            if 'current_user' in sql:
                return 'studyos'
            return True

        async def close(self):
            return None

    code = await run_test_postgres(monkeypatch, lambda **_kwargs: asyncio.sleep(0, result=Conn()))
    out = capsys.readouterr().out
    assert code == 0
    assert 'DOCKER / LINUX POSTGRES' in out
    assert 'pgvector: Available' in out


async def test_postgres_diagnostic_reports_bad_password(monkeypatch):
    password_error = fake_asyncpg_module(lambda **_kwargs: asyncio.sleep(0)).InvalidPasswordError

    def bad_connect(**_kwargs):
        raise password_error('password authentication failed')

    code = await run_test_postgres(monkeypatch, bad_connect)
    assert code == 1


def test_main_dsn_precedence(monkeypatch, tmp_path):
    seen = []

    async def fake_test(dsn):
        seen.append(dsn)
        return 0

    monkeypatch.setattr(check_db, 'test_postgres', fake_test)
    monkeypatch.setattr(check_db, 'load_database_url', lambda path: f'dsn-from-{path.parent.name}')
    monkeypatch.delenv('DATABASE_URL', raising=False)
    monkeypatch.setattr(sys, 'argv', ['check_db.py', 'cli-dsn'])

    with pytest.raises(SystemExit) as exc:
        check_db.main()
    assert exc.value.code == 0
    assert seen == ['cli-dsn']


async def test_live_postgres_connection_when_available():
    dsn = check_db.load_database_url(ROOT / 'backend' / '.env')
    if not dsn:
        pytest.skip('backend/.env has no DATABASE_URL')

    from urllib.parse import urlparse
    parsed = urlparse(dsn.split('?')[0])
    host = parsed.hostname or 'localhost'
    port = parsed.port or 5439
    if not check_db.check_tcp(host, port):
        pytest.skip(f'Postgres is not listening on {host}:{port}')

    try:
        code = await check_db.test_postgres(dsn)
    except Exception as exc:
        pytest.skip(f'Postgres is not available: {exc}')
    assert code == 0
