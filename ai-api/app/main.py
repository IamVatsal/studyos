from contextlib import asynccontextmanager
from fastapi import FastAPI
from app.db.pool import close_db_pool, get_db_pool, init_db_pool
from app.routers.ai import router as ai_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await init_db_pool()
    try:
        yield
    finally:
        await close_db_pool()


app = FastAPI(title="StudyOS AI API", version="1.0.0", lifespan=lifespan)
app.include_router(ai_router)


@app.get("/health")
async def health():
    pool = get_db_pool()
    async with pool.acquire() as conn:
        await conn.fetchval("SELECT 1;")
    return {"status": "ok", "service": "studyos-ai-api", "database": "connected"}
