import asyncio
import logging
import os
from pathlib import Path
import time
import uuid
from google.genai import types
from pydantic import BaseModel
from app.core.config import settings
from app.core.gemini import (
    GeminiResponseError,
    GeminiUnavailableError,
    _call_with_retry,
    embed_text,
    get_gemini_client,
)
from app.db.pool import get_db_pool
from app.schemas.contracts import ProcessLectureRequest, TermDefinition

logger = logging.getLogger(__name__)


class TranscriptSegmentOut(BaseModel):
    speaker: str
    time: str
    text: str


class ExtractedLecturePayload(BaseModel):
    summary: str
    key_topics: list[str]
    definitions: list[TermDefinition]
    transcript: list[TranscriptSegmentOut]


def chunk_transcript(
    segments: list[TranscriptSegmentOut],
    max_chars: int = 1200,
    overlap_segments: int = 1,
) -> list[tuple[str, str | None]]:
    """Groups transcript segments into overlapping chunks with their starting timestamp."""
    if not segments:
        return []

    chunks: list[tuple[str, str | None]] = []
    i = 0
    n = len(segments)

    while i < n:
        buf: list[str] = []
        total_len = 0
        start_time = segments[i].time
        j = i

        while j < n:
            line = f"{segments[j].speaker} ({segments[j].time}): {segments[j].text}"
            if buf and total_len + len(line) > max_chars:
                break
            buf.append(line)
            total_len += len(line) + 1
            j += 1

        chunks.append(("\n".join(buf), start_time))
        if j >= n:
            break
        i = max(i + 1, j - overlap_segments)

    return chunks


def _file_state_name(uploaded) -> str | None:
    state = getattr(uploaded, "state", None)
    if state is None:
        return None
    value = getattr(state, "value", state)
    return str(value).upper().split(".")[-1]


def _wait_for_file_active(client, uploaded):
    deadline = time.monotonic() + settings.file_processing_timeout_seconds
    while True:
        state = _file_state_name(uploaded)
        if state in (None, "ACTIVE"):
            return uploaded
        if "FAILED" in state:
            raise GeminiResponseError("Gemini failed to process the uploaded lecture file.")
        if time.monotonic() >= deadline:
            raise GeminiUnavailableError(
                "Timed out waiting for Gemini to finish processing the lecture file."
            )
        time.sleep(settings.file_poll_interval_seconds)
        uploaded = client.files.get(name=uploaded.name)


def _validate_upload_path(file_url: str) -> str:
    resolved = Path(file_url).resolve()
    allowed_dir = settings.allowed_upload_dir.strip()
    if allowed_dir:
        base = Path(allowed_dir).resolve()
        if not resolved.is_relative_to(base):
            raise ValueError(f"Refusing to read file outside allowed upload directory: {base}")
    return str(resolved)


def _extract_lecture_with_gemini(file_url: str, mime_type: str, model: str | None) -> ExtractedLecturePayload:
    safe_path = _validate_upload_path(file_url)
    client = get_gemini_client()
    chosen_model = model or settings.default_model
    uploaded = None

    instruction = (
        "Analyze this lecture material (audio, video, PDF, or text) and return structured JSON containing:\n"
        "1. summary: concise 2-4 sentence academic overview.\n"
        "2. key_topics: 4-8 core topic tags.\n"
        "3. definitions: key glossary terms and clear definitions.\n"
        "4. transcript: ordered segments with speaker, timestamp (MM:SS or page/section label), and text."
    )

    try:
        if mime_type.startswith("text/") and os.path.exists(safe_path):
            with open(safe_path, "r", encoding="utf-8", errors="ignore") as f:
                raw_text = f.read()
            contents = [instruction, raw_text]
        else:
            if not os.path.exists(safe_path):
                raise FileNotFoundError(f"Lecture file not found: {safe_path}")
            uploaded = client.files.upload(
                file=safe_path,
                config=types.UploadFileConfig(mime_type=mime_type),
            )
            uploaded = _wait_for_file_active(client, uploaded)
            contents = [uploaded, instruction]

        response = _call_with_retry(
            lambda: client.models.generate_content(
                model=chosen_model,
                contents=contents,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=ExtractedLecturePayload,
                ),
            ),
            invalid_response=True,
        )
        text = response.text
        if not text:
            raise GeminiResponseError("Gemini returned an empty lecture extraction.")
        return ExtractedLecturePayload.model_validate_json(text)
    finally:
        if uploaded is not None and getattr(uploaded, "name", None):
            try:
                client.files.delete(name=uploaded.name)
            except Exception:  # noqa: BLE001 - cleanup must not mask extraction errors
                logger.debug("Could not delete uploaded Gemini file %s", uploaded.name)


async def process_lecture_pipeline(req: ProcessLectureRequest) -> None:
    pool = get_db_pool()
    try:
        async with pool.acquire() as conn:
            lecture_title = await conn.fetchval(
                "SELECT title FROM lectures WHERE id = $1::uuid;", req.lecture_id
            )
            if lecture_title is None:
                logger.warning("Skipping ingestion for missing lecture %s", req.lecture_id)
                return
            await conn.execute(
                "UPDATE lectures SET status = 'Processing', progress = 25, updated_at = NOW() WHERE id = $1::uuid;",
                req.lecture_id,
            )

        extracted = await asyncio.to_thread(
            _extract_lecture_with_gemini,
            req.file_url,
            req.mime_type,
            req.model,
        )

        # Compute every embedding before touching existing lecture data so a failure
        # (e.g. Gemini rate limits) preserves the previous transcript and chunks.
        chunks = chunk_transcript(extracted.transcript)
        if not chunks and extracted.summary.strip():
            chunks = [(extracted.summary.strip(), "00:00")]

        if not chunks:
            raise GeminiResponseError("Gemini returned empty transcript and summary for lecture.")

        semaphore = asyncio.Semaphore(max(1, settings.embedding_concurrency))

        async def _embed_chunk(idx: int, chunk_text: str, start_time: str | None):
            async with semaphore:
                vec = await asyncio.to_thread(
                    embed_text, chunk_text, kind="document", title=lecture_title
                )
            return (
                str(uuid.uuid4()),
                req.lecture_id,
                req.user_id,
                idx,
                chunk_text,
                start_time,
                extracted.key_topics[:5],
                vec,
            )

        chunk_rows = list(
            await asyncio.gather(
                *(_embed_chunk(idx, text, start) for idx, (text, start) in enumerate(chunks))
            )
        )

        async with pool.acquire() as conn:
            async with conn.transaction():
                await conn.execute("DELETE FROM lecture_definitions WHERE lecture_id = $1::uuid;", req.lecture_id)
                await conn.execute("DELETE FROM lecture_transcript_segments WHERE lecture_id = $1::uuid;", req.lecture_id)
                await conn.execute("DELETE FROM lecture_chunks WHERE lecture_id = $1::uuid;", req.lecture_id)

                if extracted.definitions:
                    await conn.executemany(
                        """
                        INSERT INTO lecture_definitions (id, lecture_id, term, definition)
                        VALUES ($1::uuid, $2::uuid, $3, $4);
                        """,
                        [(str(uuid.uuid4()), req.lecture_id, d.term, d.definition) for d in extracted.definitions],
                    )

                if extracted.transcript:
                    await conn.executemany(
                        """
                        INSERT INTO lecture_transcript_segments (id, lecture_id, seq_index, speaker, timestamp_label, text)
                        VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6);
                        """,
                        [
                            (str(uuid.uuid4()), req.lecture_id, idx, seg.speaker, seg.time, seg.text)
                            for idx, seg in enumerate(extracted.transcript)
                        ],
                    )

                if chunk_rows:
                    await conn.executemany(
                        """
                        INSERT INTO lecture_chunks
                            (id, lecture_id, user_id, chunk_index, content, start_time, related_concepts, embedding)
                        VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7, $8::vector);
                        """,
                        chunk_rows,
                    )

                await conn.execute(
                    """
                    UPDATE lectures
                    SET summary = $2, key_topics = $3, status = 'Ready', progress = 100, updated_at = NOW()
                    WHERE id = $1::uuid;
                    """,
                    req.lecture_id,
                    extracted.summary,
                    extracted.key_topics,
                )

        logger.info("Lecture %s processed successfully (%d vector chunks).", req.lecture_id, len(chunk_rows))

    except Exception:
        logger.exception("Failed to process lecture %s", req.lecture_id)
        try:
            async with pool.acquire() as conn:
                await conn.execute(
                    "UPDATE lectures SET status = 'Failed', progress = 0, updated_at = NOW() WHERE id = $1::uuid;",
                    req.lecture_id,
                )
        except Exception:
            logger.exception("Failed to mark lecture %s as Failed", req.lecture_id)
