"""Re-embed every lecture chunk with Gemini Embedding 2.

The old text-embedding-004 vectors are in a different embedding space, so all
rows must be rewritten before semantic search is used again. Run from ai-api/:

    .venv\\Scripts\\python.exe -m scripts.reembed_lecture_chunks
"""

import argparse
import asyncio
import logging

from app.core.config import settings
from app.core.gemini import EMBEDDING_DIMENSIONS, embed_text
from app.db.pool import close_db_pool, init_db_pool

logger = logging.getLogger("studyos.reembed")

FETCH_SQL = """
    SELECT c.id::text AS id,
           c.content AS content,
           COALESCE(l.title, 'none') AS lecture_title
    FROM lecture_chunks c
    LEFT JOIN lectures l ON l.id = c.lecture_id
    ORDER BY c.lecture_id, c.chunk_index;
"""

UPDATE_SQL = """
    UPDATE lecture_chunks
    SET embedding = $2::vector
    WHERE id = $1::uuid;
"""


async def fetch_chunks(pool) -> list[dict]:
    async with pool.acquire() as conn:
        return await conn.fetch(FETCH_SQL)


async def embed_chunks(rows: list[dict], batch_size: int) -> list[tuple[str, list[float]]]:
    vectors: list[tuple[str, list[float]]] = []
    for start in range(0, len(rows), batch_size):
        batch = rows[start : start + batch_size]
        embedded = await asyncio.gather(
            *(
                asyncio.to_thread(
                    embed_text,
                    row["content"],
                    kind="document",
                    title=row["lecture_title"],
                )
                for row in batch
            )
        )
        for row, vector in zip(batch, embedded):
            if len(vector) != EMBEDDING_DIMENSIONS:
                raise RuntimeError(
                    f"Chunk {row['id']} returned {len(vector)} dimensions; "
                    f"expected {EMBEDDING_DIMENSIONS}"
                )
            vectors.append((row["id"], vector))
        logger.info("Embedded %d/%d chunks", len(vectors), len(rows))
    return vectors


async def write_vectors(pool, vectors: list[tuple[str, list[float]]]) -> int:
    if not vectors:
        return 0
    async with pool.acquire() as conn:
        async with conn.transaction():
            await conn.executemany(UPDATE_SQL, vectors)
    return len(vectors)


async def run(batch_size: int = 16) -> int:
    pool = await init_db_pool()
    try:
        rows = await fetch_chunks(pool)
        if not rows:
            logger.info("No lecture chunks to re-embed.")
            return 0
        vectors = await embed_chunks(rows, batch_size)
        written = await write_vectors(pool, vectors)
        logger.info("Re-embedded %d lecture chunks with %s.", written, settings.embedding_model)
        return written
    finally:
        await close_db_pool()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--batch-size",
        type=int,
        default=16,
        help="Number of chunks to embed concurrently (default: 16).",
    )
    args = parser.parse_args()
    if args.batch_size < 1:
        parser.error("--batch-size must be at least 1")

    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    asyncio.run(run(args.batch_size))


if __name__ == "__main__":
    main()
