import asyncpg
from pgvector.asyncpg import register_vector
from app.core.config import settings

_pool: asyncpg.Pool | None = None


async def _init_connection(conn: asyncpg.Connection) -> None:
    await register_vector(conn)


async def init_db_pool() -> asyncpg.Pool:
    global _pool
    if _pool is not None:
        return _pool

    # Strip Prisma-specific ?schema=public query param if present
    dsn = settings.database_url.split("?")[0]
    _pool = await asyncpg.create_pool(
        dsn=dsn,
        min_size=2,
        max_size=10,
        init=_init_connection,
    )

    async with _pool.acquire() as conn:
        await conn.execute("CREATE EXTENSION IF NOT EXISTS vector;")
        # Create HNSW cosine index if lecture_chunks table already exists
        table_exists = await conn.fetchval(
            "SELECT to_regclass('public.lecture_chunks') IS NOT NULL;"
        )
        if table_exists:
            await conn.execute(
                """
                CREATE INDEX IF NOT EXISTS lecture_chunks_embedding_hnsw_idx
                ON lecture_chunks
                USING hnsw (embedding vector_cosine_ops);
                """
            )

    return _pool


async def close_db_pool() -> None:
    global _pool
    if _pool is not None:
        await _pool.close()
        _pool = None


def get_db_pool() -> asyncpg.Pool:
    if _pool is None:
        raise RuntimeError("Database pool is not initialized. Ensure FastAPI lifespan ran.")
    return _pool
