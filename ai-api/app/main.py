from fastapi import FastAPI
from app.routers.ai import router as ai_router

app = FastAPI(title="StudyOS AI API", version="1.0.0")
app.include_router(ai_router)


@app.get("/health")
def health():
    return {"status": "ok", "service": "studyos-ai-api"}
