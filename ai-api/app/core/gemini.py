import json
import time
from typing import Callable, Literal, TypeVar
import httpx
from google import genai
from google.genai import errors, types
from pydantic import BaseModel, ValidationError
from app.core.config import settings

T = TypeVar("T", bound=BaseModel)
EMBEDDING_DIMENSIONS = 768
RETRYABLE_STATUS_CODES = {429, 500, 502, 503, 504}


class GeminiUnavailableError(RuntimeError):
    """Gemini is temporarily unavailable after exhausting retries."""


class GeminiResponseError(RuntimeError):
    """Gemini returned a response that could not be used by the app."""


_cached_client: genai.Client | None = None
_cached_client_key: tuple[str, int] | None = None


def get_gemini_client() -> genai.Client:
    global _cached_client, _cached_client_key
    if not settings.gemini_api_key:
        raise RuntimeError("GEMINI_API_KEY is not configured in ai-api/.env")
    cache_key = (settings.gemini_api_key, settings.gemini_timeout_ms)
    if _cached_client is None or _cached_client_key != cache_key:
        _cached_client = genai.Client(
            api_key=settings.gemini_api_key,
            http_options=types.HttpOptions(timeout=settings.gemini_timeout_ms),
        )
        _cached_client_key = cache_key
    return _cached_client


def _is_retryable(exc: Exception) -> bool:
    if isinstance(exc, errors.APIError):
        code = getattr(exc, "code", None)
        if code in RETRYABLE_STATUS_CODES:
            return True
        status = getattr(exc, "status", None)
        return isinstance(status, str) and status.upper() in {
            "UNAVAILABLE",
            "RESOURCE_EXHAUSTED",
            "DEADLINE_EXCEEDED",
            "INTERNAL",
        }
    return isinstance(
        exc,
        (
            TimeoutError,
            httpx.TimeoutException,
            httpx.ConnectError,
            httpx.ReadError,
            httpx.RemoteProtocolError,
        ),
    )


def _call_with_retry(
    operation: Callable[[], T],
    *,
    invalid_response: bool = False,
) -> T:
    attempts = max(1, settings.gemini_max_retries + 1)
    invalid_types = (ValidationError, json.JSONDecodeError, GeminiResponseError)
    last_exc: Exception | None = None

    for attempt in range(attempts):
        try:
            return operation()
        except Exception as exc:  # noqa: BLE001 - classified below
            last_exc = exc
            retryable = _is_retryable(exc) or (
                invalid_response and isinstance(exc, invalid_types)
            )
            if not retryable or attempt == attempts - 1:
                break
            time.sleep(settings.gemini_retry_delay_seconds * (2 ** attempt))

    assert last_exc is not None
    if _is_retryable(last_exc):
        raise GeminiUnavailableError(
            "Gemini service is temporarily unavailable. Please try again."
        ) from last_exc
    if invalid_response and isinstance(last_exc, invalid_types):
        raise GeminiResponseError(
            "Gemini returned an invalid structured response. Please try again."
        ) from last_exc
    if isinstance(last_exc, GeminiResponseError):
        raise last_exc
    raise last_exc


def generate_structured(prompt: str, response_schema: type[T], model: str | None = None) -> T:
    client = get_gemini_client()

    def operation() -> T:
        response = client.models.generate_content(
            model=model or settings.default_model,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=response_schema,
            ),
        )
        text = response.text
        if not text:
            raise GeminiResponseError("Gemini returned an empty structured response.")
        return response_schema.model_validate_json(text)

    return _call_with_retry(operation, invalid_response=True)


def generate_text(prompt: str, system_instruction: str | None = None, model: str | None = None) -> str:
    client = get_gemini_client()

    def operation() -> str:
        response = client.models.generate_content(
            model=model or settings.default_model,
            contents=prompt,
            config=types.GenerateContentConfig(system_instruction=system_instruction),
        )
        text = response.text
        if not text:
            raise GeminiResponseError("Gemini returned an empty response.")
        return text

    return _call_with_retry(operation, invalid_response=True)


def format_embedding_document(content: str, title: str | None = None) -> str:
    """Format study material for asymmetric retrieval with Gemini Embedding 2."""
    return f"title: {title or 'none'} | text: {content}"


def format_embedding_query(query: str, task: str = "search result") -> str:
    """Format a retrieval query; task must match the retrieval use case."""
    return f"task: {task} | query: {query}"


def embed_text(
    text: str,
    *,
    kind: Literal["document", "query"] = "document",
    title: str | None = None,
    task: str = "search result",
) -> list[float]:
    client = get_gemini_client()
    contents = (
        format_embedding_document(text, title)
        if kind == "document"
        else format_embedding_query(text, task)
    )

    def operation() -> list[float]:
        result = client.models.embed_content(
            model=settings.embedding_model,
            contents=contents,
            config=types.EmbedContentConfig(output_dimensionality=EMBEDDING_DIMENSIONS),
        )
        values = list(result.embeddings[0].values)
        if len(values) != EMBEDDING_DIMENSIONS:
            raise RuntimeError(
                f"Expected {EMBEDDING_DIMENSIONS}-dimensional embedding, got {len(values)}"
            )
        return values

    return _call_with_retry(operation)
