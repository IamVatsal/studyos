r"""
StudyOS PostgreSQL Connection & Credential Diagnostic Script
Run with:
    python check_db.py
Or using ai-api venv:
    ai-api\.venv\Scripts\python.exe check_db.py
"""

import asyncio
import os
import re
import socket
import sys
from pathlib import Path
from urllib.parse import urlparse


def load_database_url(env_path: Path) -> str | None:
    if not env_path.exists():
        return None
    for line in env_path.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        match = re.match(r"^DATABASE_URL\s*=\s*(.+)$", line)
        if match:
            val = match.group(1).strip().strip('"').strip("'")
            return val
    return None


def check_tcp(host: str, port: int) -> list[str]:
    reachable = []
    for family, label in [(socket.AF_INET, "IPv4"), (socket.AF_INET6, "IPv6")]:
        try:
            infos = socket.getaddrinfo(host, port, family, socket.SOCK_STREAM)
            for fam, socktype, proto, _, addr in infos:
                with socket.socket(fam, socktype, proto) as s:
                    s.settimeout(2)
                    if s.connect_ex(addr) == 0:
                        reachable.append(f"{label} ({addr[0]}:{port})")
                        break
        except OSError:
            pass
    return reachable


async def test_postgres(dsn: str) -> int:
    try:
        import asyncpg
    except ImportError:
        print("\n[!] 'asyncpg' is not installed in this Python environment.")
        print("    Install it with: pip install asyncpg")
        print("    Or run with ai-api venv: ai-api\\.venv\\Scripts\\python.exe check_db.py")
        return 1

    # Strip Prisma's ?schema=public query param for asyncpg
    clean_dsn = dsn.split("?")[0]
    parsed = urlparse(clean_dsn)
    host = parsed.hostname or "localhost"
    port = parsed.port or 5432
    user = parsed.username or ""
    password = parsed.password or ""
    dbname = (parsed.path or "/").lstrip("/")

    print("=== StudyOS DB Diagnostic ===")
    print(f"Host     : {host}")
    print(f"Port     : {port}")
    print(f"User     : {user}")
    print(f"Password : {'*' * len(password)} (length={len(password)})")
    print(f"Database : {dbname}")

    reachable = check_tcp(host, port)
    if not reachable:
        print(f"\n[FAIL] Nothing is listening on {host}:{port}.")
        print("       Start Docker Postgres with: docker compose up -d")
        return 1
    print(f"TCP Open : {', '.join(reachable)}")

    # Test connecting directly (and compare 127.0.0.1 vs ::1 if host is localhost)
    hosts_to_try = [host]
    if host == "localhost":
        hosts_to_try = ["127.0.0.1", "::1"]

    success = False
    for target_host in hosts_to_try:
        print(f"\n--- Testing PostgreSQL auth on {target_host}:{port} ---")
        try:
            conn = await asyncpg.connect(
                host=target_host,
                port=port,
                user=user,
                password=password,
                database=dbname,
                timeout=5,
            )
            version = await conn.fetchval("SELECT version();")
            current_user = await conn.fetchval("SELECT current_user;")
            has_vector = await conn.fetchval(
                "SELECT EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'vector');"
            )
            await conn.close()

            is_windows_pg = "Visual C++" in version or "Windows" in version
            server_type = "LOCAL WINDOWS POSTGRES (not Docker!)" if is_windows_pg else "DOCKER / LINUX POSTGRES"

            print(f"[OK] Connected as '{current_user}' to '{dbname}'")
            print(f"     Server  : {server_type}")
            print(f"     Version : {version}")
            print(f"     pgvector: {'Available' if has_vector else 'NOT installed'}")
            success = True
        except asyncpg.InvalidPasswordError as e:
            print(f"[FAIL] Password rejected on {target_host}:{port} -> {e}")
        except asyncpg.InvalidCatalogNameError as e:
            print(f"[FAIL] Auth succeeded, but database '{dbname}' does not exist -> {e}")
        except OSError as e:
            print(f"[SKIP] Could not reach {target_host}:{port} -> {e}")
        except Exception as e:
            print(f"[FAIL] {type(e).__name__}: {e}")

    if not success:
        print("\n=== Likely Fixes ===")
        print("1. If you changed POSTGRES_PASSWORD in docker-compose.yml after first run,")
        print("   Postgres ignores the new password until you reset the volume:")
        print("       docker compose down -v && docker compose up -d")
        print("2. If local Windows Postgres is also running on port 5432, map Docker to 5433")
        print('   in docker-compose.yml ("5433:5432") and update DATABASE_URL to localhost:5433.')
        return 1

    return 0


def main() -> None:
    root = Path(__file__).resolve().parent
    dsn = (
        sys.argv[1]
        if len(sys.argv) > 1
        else os.environ.get("DATABASE_URL")
        or load_database_url(root / "backend" / ".env")
        or load_database_url(root / "ai-api" / ".env")
    )

    if not dsn:
        print("[FAIL] Could not find DATABASE_URL in backend/.env, ai-api/.env, or CLI args.")
        sys.exit(1)

    sys.exit(asyncio.run(test_postgres(dsn)))


if __name__ == "__main__":
    main()
