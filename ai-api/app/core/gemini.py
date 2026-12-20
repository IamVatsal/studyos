from typing import TypeVar
from google import genai
from google.genai import types
from pydantic import BaseModel
from app.core.config import settings

T = TypeVar("T", bound=BaseModel)


def get_gemini_client() -> genai.Client:
    if not settings.gemini_api_key:
        raise RuntimeError("GEMINI_API_KEY is not configured in ai-api/.env")
    return genai.Client(api_key=settings.gemini_api_key)


def generate_structured(prompt: str, response_schema: type[T], model: str | None = None) -> T:
    client = get_gemini_client()
    response = client.models.generate_content(
        model=model or settings.default_model,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=response_schema,
        ),
    )
    return response_schema.model_validate_json(response.text)


def generate_text(prompt: str, system_instruction: str | None = None, model: str | None = None) -> str:
    client = get_gemini_client()
    response = client.models.generate_content(
        model=model or settings.default_model,
        contents=prompt,
        config=types.GenerateContentConfig(system_instruction=system_instruction),
    )
    return response.text or ""


def embed_text(text: str) -> list[float]:
    client = get_gemini_client()
    result = client.models.embed_content(
        model=settings.embedding_model,
        contents=text,
    )
    return list(result.embeddings[0].values)
