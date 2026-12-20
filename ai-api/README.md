# StudyOS AI API (`ai-api/`)

Dedicated Python + FastAPI + `google-genai` microservice for note synthesis, structured study guide/quiz/concept-map generation, `pgvector` semantic search, RAG tutoring chat, and lecture ingestion.

## Environment Variables (`ai-api/.env`)

Create a `.env` file inside `ai-api/`:

```env
GEMINI_API_KEY="your-gemini-api-key"
DATABASE_URL="postgresql://studyos:studyos_dev_password@localhost:5432/studyos"
INTERNAL_SERVICE_KEY="studyos-internal-dev-key"
DEFAULT_MODEL="gemini-3.8-flash"
EMBEDDING_MODEL="gemini-embedding-2"
```

## Quick Start

```bash
cd ai-api
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt

# Start dev server (http://localhost:8000, docs at /docs)
uvicorn app.main:app --reload --port 8000
```
