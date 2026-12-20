import asyncio
from dataclasses import dataclass
from app.core.gemini import embed_text
from app.db.pool import get_db_pool
from app.schemas.contracts import SemanticSearchHit


@dataclass
class RetrievedChunk:
    chunk_id: str
    lecture_id: str
    lecture_title: str
    subject_name: str
    professor: str
    lecture_summary: str
    content: str
    start_time: str | None
    related_concepts: list[str]
    similarity: float


async def retrieve_relevant_chunks(
    user_id: str,
    query: str,
    top_k: int = 5,
    lecture_id: str | None = None,
    task: str = "search result",
) -> list[RetrievedChunk]:
    query_embedding = await asyncio.to_thread(embed_text, query, kind="query", task=task)
    pool = get_db_pool()

    sql = """
        SELECT
            c.id::text AS chunk_id,
            c.lecture_id::text AS lecture_id,
            l.title AS lecture_title,
            s.name AS subject_name,
            l.professor AS professor,
            COALESCE(l.summary, '') AS lecture_summary,
            c.content AS content,
            c.start_time AS start_time,
            COALESCE(c.related_concepts, ARRAY[]::text[]) AS related_concepts,
            1 - (c.embedding <=> $1::vector) AS similarity
        FROM lecture_chunks c
        INNER JOIN lectures l ON l.id = c.lecture_id
        INNER JOIN subjects s ON s.id = l.subject_id
        WHERE c.user_id = $2::uuid
          AND c.embedding IS NOT NULL
          AND ($3::uuid IS NULL OR c.lecture_id = $3::uuid)
        ORDER BY c.embedding <=> $1::vector ASC
        LIMIT $4;
    """

    async with pool.acquire() as conn:
        rows = await conn.fetch(sql, query_embedding, user_id, lecture_id, top_k)

    return [
        RetrievedChunk(
            chunk_id=row["chunk_id"],
            lecture_id=row["lecture_id"],
            lecture_title=row["lecture_title"],
            subject_name=row["subject_name"],
            professor=row["professor"],
            lecture_summary=row["lecture_summary"],
            content=row["content"],
            start_time=row["start_time"],
            related_concepts=list(row["related_concepts"] or []),
            similarity=float(row["similarity"] or 0.0),
        )
        for row in rows
    ]


def _extract_highlight(content: str, query: str, max_len: int = 160) -> str:
    lower_content = content.lower()
    terms = [t for t in query.lower().split() if len(t) > 2]
    for term in terms:
        idx = lower_content.find(term)
        if idx != -1:
            start = max(0, idx - 40)
            end = min(len(content), start + max_len)
            highlight = content[start:end].strip()
            if highlight:
                return highlight
    return content[:max_len].strip()


async def semantic_search_lectures(
    user_id: str,
    query: str,
    top_k: int = 5,
) -> list[SemanticSearchHit]:
    # Fetch extra chunks so we can deduplicate to top_k distinct lectures
    chunks = await retrieve_relevant_chunks(user_id=user_id, query=query, top_k=top_k * 3)

    seen_lectures: set[str] = set()
    hits: list[SemanticSearchHit] = []

    for ch in chunks:
        if ch.lecture_id in seen_lectures:
            continue
        seen_lectures.add(ch.lecture_id)

        confidence = max(0, min(100, round(ch.similarity * 100)))
        match_segment = ch.content[:400].strip() or ch.content[:400]
        highlight_text = _extract_highlight(match_segment, query) or match_segment[:160]
        hits.append(
            SemanticSearchHit(
                lectureId=ch.lecture_id,
                lectureTitle=ch.lecture_title,
                subjectName=ch.subject_name,
                professor=ch.professor,
                confidence=confidence,
                matchSegment=match_segment,
                highlightText=highlight_text,
                summary=ch.lecture_summary or ch.content[:220],
                relatedConcepts=ch.related_concepts[:6],
            )
        )
        if len(hits) >= top_k:
            break

    return hits


def build_rag_context(chunks: list[RetrievedChunk]) -> tuple[str, list[str]]:
    if not chunks:
        return "", []

    context_lines: list[str] = []
    citations: list[str] = []

    for idx, ch in enumerate(chunks, start=1):
        ts = f" @ {ch.start_time}" if ch.start_time else ""
        label = f"{ch.lecture_title} ({ch.subject_name}{ts})"
        citations.append(label)
        context_lines.append(f"[{idx}] {label}\n{ch.content}")

    return "\n\n".join(context_lines), citations
