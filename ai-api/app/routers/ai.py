import asyncio
import logging
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from app.core.gemini import (
    GeminiResponseError,
    GeminiUnavailableError,
    generate_structured,
    generate_text,
)
from app.core.security import verify_internal_key
from app.pipelines.ingestion import process_lecture_pipeline
from app.pipelines.rag import (
    build_rag_context,
    retrieve_relevant_chunks,
    semantic_search_lectures,
)
from app.schemas.contracts import (
    ChatRespondRequest,
    ChatRespondResponse,
    ConceptEdgeOut,
    ConceptNodeOut,
    GenerateConceptMapRequest,
    GenerateConceptMapResponse,
    GenerateQuizRequest,
    GenerateQuizResponse,
    GenerateStudyGuideRequest,
    GenerateStudyGuideResponse,
    ProcessLectureRequest,
    SemanticSearchHit,
    SemanticSearchRequest,
    SynthesizeNotesRequest,
    SynthesizeNotesResponse,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/ai", tags=["AI"], dependencies=[Depends(verify_internal_key)])

TUTOR_STYLES = {
    "concise": "Respond with crisp, high-density review bullets and minimal fluff.",
    "elaborate": "Respond in heavy academic detail with step-by-step derivations, formulas, and code examples.",
    "interactive": "Respond in Socratic style: explain the core concept briefly, then ask 1 probing follow-up question.",
}

# The frontend concept-map SVG uses viewBox="0 0 540 460".
CONCEPT_CANVAS_WIDTH = 540
CONCEPT_CANVAS_HEIGHT = 460
CONCEPT_X_RANGE = (40.0, 500.0)
CONCEPT_Y_RANGE = (48.0, 420.0)


def _raise_gemini_http_error(exc: Exception) -> None:
    if isinstance(exc, GeminiUnavailableError):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc
    if isinstance(exc, GeminiResponseError):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)
        ) from exc
    logger.exception("AI endpoint failed")
    raise HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail="AI generation failed.",
    ) from exc


def _clamp(value: float, bounds: tuple[float, float]) -> float:
    low, high = bounds
    return max(low, min(high, float(value)))


def normalize_concept_map(result: GenerateConceptMapResponse) -> GenerateConceptMapResponse:
    """Clamp coordinates to the frontend canvas and prune broken graph references."""
    nodes: list[ConceptNodeOut] = []
    remap: dict[str, str] = {}
    seen_ids: set[str] = set()

    for index, node in enumerate(result.nodes):
        label = node.label.strip() or f"Node {index + 1}"
        raw_id = node.id.strip() or f"node-{index + 1}"
        unique_id = raw_id
        suffix = 2
        while unique_id in seen_ids:
            unique_id = f"{raw_id}-{suffix}"
            suffix += 1
        seen_ids.add(unique_id)
        remap.setdefault(node.id, unique_id)
        remap.setdefault(raw_id, unique_id)

        nodes.append(
            ConceptNodeOut(
                id=unique_id,
                label=label,
                description=node.description.strip() or label,
                type=node.type,
                x=_clamp(node.x, CONCEPT_X_RANGE),
                y=_clamp(node.y, CONCEPT_Y_RANGE),
            )
        )

    if nodes and not any(node.type == "root" for node in nodes):
        nodes[0] = nodes[0].model_copy(update={"type": "root"})

    edges: list[ConceptEdgeOut] = []
    edge_ids: set[str] = set()
    edge_pairs: set[tuple[str, str]] = set()

    for edge in result.edges:
        source = remap.get(edge.source, edge.source)
        target = remap.get(edge.target, edge.target)
        if source not in seen_ids or target not in seen_ids or source == target:
            continue
        if (source, target) in edge_pairs:
            continue
        edge_pairs.add((source, target))

        edge_id = edge.id.strip() or f"edge-{len(edges) + 1}"
        suffix = 2
        while edge_id in edge_ids:
            edge_id = f"{edge.id.strip() or 'edge'}-{suffix}"
            suffix += 1
        edge_ids.add(edge_id)

        label = edge.label.strip() if edge.label and edge.label.strip() else None
        edges.append(
            ConceptEdgeOut(id=edge_id, source=source, target=target, label=label)
        )

    title = result.title.strip() or "Concept Map"
    return GenerateConceptMapResponse(title=title, nodes=nodes, edges=edges)


def _validate_quiz(
    quiz: GenerateQuizResponse, num_questions: int, *, require_exact_count: bool
) -> tuple[GenerateQuizResponse | None, str | None]:
    if not quiz.questions:
        return None, "Return at least 1 multiple-choice question."

    if require_exact_count and len(quiz.questions) != num_questions:
        return (
            None,
            f"Return exactly {num_questions} questions; you returned {len(quiz.questions)}.",
        )

    cleaned_questions = []
    for index, question in enumerate(quiz.questions[:num_questions]):
        question_text = question.question.strip()
        explanation = question.explanation.strip()
        options = [option.strip() for option in question.options]
        if not question_text or not explanation:
            return None, f"Question {index + 1} must have non-empty question and explanation text."
        if len(options) != 4 or any(not option for option in options):
            return None, f"Question {index + 1} must have exactly 4 non-empty options."
        if len(set(option.lower() for option in options)) != 4:
            return None, f"Question {index + 1} must have 4 distinct options."
        cleaned_questions.append(
            question.model_copy(
                update={
                    "question": question_text,
                    "options": options,
                    "explanation": explanation,
                }
            )
        )

    return (
        quiz.model_copy(
            update={
                "title": quiz.title.strip() or "Lecture Quiz",
                "questions": cleaned_questions,
            }
        ),
        None,
    )


def _validate_study_guide(
    guide: GenerateStudyGuideResponse,
) -> tuple[GenerateStudyGuideResponse | None, str | None]:
    if not guide.chapters:
        return None, "Return at least 1 study-guide chapter."

    cleaned_chapters = []
    for index, chapter in enumerate(guide.chapters):
        title = chapter.title.strip()
        content = chapter.content.strip()
        key_points = [point.strip() for point in chapter.keyPoints]
        examples = [example.strip() for example in chapter.examples]
        common_mistakes = [mistake.strip() for mistake in chapter.commonMistakes]
        definitions = [
            definition.model_copy(
                update={
                    "term": definition.term.strip(),
                    "definition": definition.definition.strip(),
                }
            )
            for definition in chapter.definitions
            if definition.term.strip() and definition.definition.strip()
        ]
        viva_questions = [
            viva.model_copy(
                update={
                    "question": viva.question.strip(),
                    "answer": viva.answer.strip(),
                }
            )
            for viva in chapter.vivaQuestions
        ]

        if not title or not content:
            return None, f"Chapter {index + 1} must have a non-empty title and content."
        if not key_points or any(not point for point in key_points):
            return None, f"Chapter {index + 1} must include non-empty keyPoints."
        if not examples or any(not example for example in examples):
            return None, f"Chapter {index + 1} must include at least 1 non-empty example."
        if not common_mistakes or any(not mistake for mistake in common_mistakes):
            return None, f"Chapter {index + 1} must include at least 1 common mistake."
        if not viva_questions or any(
            not viva.question or not viva.answer for viva in viva_questions
        ):
            return None, f"Chapter {index + 1} must include complete viva questions and answers."

        cleaned_chapters.append(
            chapter.model_copy(
                update={
                    "title": title,
                    "content": content,
                    "keyPoints": key_points,
                    "definitions": definitions,
                    "examples": examples,
                    "commonMistakes": common_mistakes,
                    "vivaQuestions": viva_questions,
                }
            )
        )

    return (
        guide.model_copy(
            update={
                "title": guide.title.strip() or "Study Guide",
                "chapters": cleaned_chapters,
            }
        ),
        None,
    )


def _validate_notes(
    notes: SynthesizeNotesResponse,
) -> tuple[SynthesizeNotesResponse | None, str | None]:
    if not notes.title.strip() or not notes.summary.strip():
        return None, "Return a non-empty title and summary."
    highlights = [highlight.strip() for highlight in notes.highlights if highlight.strip()]
    if not highlights:
        return None, "Return at least 1 non-empty highlight."
    terms = [
        term.model_copy(
            update={"term": term.term.strip(), "definition": term.definition.strip()}
        )
        for term in notes.terms
        if term.term.strip() and term.definition.strip()
    ]
    if not terms:
        return None, "Return at least 1 glossary term with a non-empty definition."
    return (
        notes.model_copy(
            update={
                "title": notes.title.strip(),
                "summary": notes.summary.strip(),
                "highlights": highlights,
                "terms": terms,
            }
        ),
        None,
    )


async def _generate_structured_validated(
    prompt: str,
    schema,
    model: str | None,
    validator,
):
    current_prompt = prompt
    problem: str | None = None
    for _attempt in range(2):
        candidate = await asyncio.to_thread(generate_structured, current_prompt, schema, model)
        result, problem = validator(candidate)
        if result is not None:
            return result
        current_prompt = f"{prompt}\n\nCorrection: {problem}"
    raise GeminiResponseError(problem or "Gemini returned an invalid structured response.")


@router.post("/notes/synthesize", response_model=SynthesizeNotesResponse)
async def synthesize_notes(req: SynthesizeNotesRequest):
    prompt = (
        "Compile the following rough student notes into a clean title, concise summary, "
        "at least 3 consolidated bullet highlights, and 2-5 core glossary terms with clear definitions. "
        "Do not return empty lists.\n\n"
        f"Rough Notes:\n{req.raw_notes}"
    )
    try:
        return await _generate_structured_validated(
            prompt, SynthesizeNotesResponse, req.model, _validate_notes
        )
    except Exception as exc:  # noqa: BLE001 - mapped to HTTP errors below
        _raise_gemini_http_error(exc)


@router.post("/generate/quiz", response_model=GenerateQuizResponse)
async def generate_quiz(req: GenerateQuizRequest):
    prompt = (
        f"Create exactly {req.num_questions} multiple-choice quiz questions grounded strictly in this lecture transcript. "
        "Each question must have exactly 4 distinct non-empty options, a valid correctAnswerIndex (0-3), "
        "and a clear explanation. Do not add or omit questions.\n\n"
        f"Transcript:\n{req.transcript_text}"
    )
    try:
        candidate = await asyncio.to_thread(
            generate_structured, prompt, GenerateQuizResponse, req.model
        )
        quiz, problem = _validate_quiz(
            candidate, req.num_questions, require_exact_count=True
        )
        if problem:
            correction_prompt = f"{prompt}\n\nCorrection: {problem}"
            candidate = await asyncio.to_thread(
                generate_structured, correction_prompt, GenerateQuizResponse, req.model
            )
            quiz, problem = _validate_quiz(
                candidate, req.num_questions, require_exact_count=False
            )
        if quiz is None:
            raise GeminiResponseError(problem or "Gemini returned an unusable quiz.")
        return quiz
    except Exception as exc:  # noqa: BLE001 - mapped to HTTP errors below
        _raise_gemini_http_error(exc)


@router.post("/generate/study-guide", response_model=GenerateStudyGuideResponse)
async def generate_study_guide(req: GenerateStudyGuideRequest):
    prompt = (
        "Convert this lecture transcript into a structured multi-chapter study guide (2-6 chapters). "
        "Each chapter must include: a non-empty title and substantive content; at least 2 keyPoints; "
        "clear glossary definitions where relevant; at least 1 illustrative example; "
        "at least 1 common student mistake; and at least 2 vivaQuestions with both question and answer. "
        "Never return empty arrays or chapters.\n\n"
        f"Transcript:\n{req.transcript_text}"
    )
    try:
        return await _generate_structured_validated(
            prompt, GenerateStudyGuideResponse, req.model, _validate_study_guide
        )
    except Exception as exc:  # noqa: BLE001 - mapped to HTTP errors below
        _raise_gemini_http_error(exc)


@router.post("/generate/concept-map", response_model=GenerateConceptMapResponse)
async def generate_concept_map(req: GenerateConceptMapRequest):
    prompt = (
        "Build a hierarchical concept map (DAG) from this lecture transcript. "
        "Assign 1 root node, 2-4 category nodes, and child concept/detail nodes with clean non-overlapping "
        f"(x, y) coordinates on a {CONCEPT_CANVAS_WIDTH}x{CONCEPT_CANVAS_HEIGHT} canvas. "
        "Keep every node inside x 40-500 and y 48-420 with safe margins. "
        "Use unique node ids (e.g. root, category-1, concept-1) and only reference existing node ids in edges; "
        "label every edge with the relationship.\n\n"
        f"Transcript:\n{req.transcript_text}"
    )
    try:
        generated = await asyncio.to_thread(
            generate_structured, prompt, GenerateConceptMapResponse, req.model
        )
        return normalize_concept_map(generated)
    except Exception as exc:  # noqa: BLE001 - mapped to HTTP errors below
        _raise_gemini_http_error(exc)


@router.post("/chat/respond", response_model=ChatRespondResponse)
async def chat_respond(req: ChatRespondRequest):
    try:
        style_rule = TUTOR_STYLES[req.ai_creativity]
        rag_context = ""
        citations: list[str] = []

        if req.rag_enabled:
            chunks = await retrieve_relevant_chunks(
                user_id=req.user_id,
                query=req.message,
                top_k=5,
                lecture_id=req.lecture_id,
                task="question answering",
            )
            rag_context, citations = build_rag_context(chunks)

        history_block = "\n".join(f"{m.sender.upper()}: {m.text}" for m in req.history[-10:])
        context_section = f"Retrieved Study Context:\n{rag_context}\n\n" if rag_context else ""

        prompt = (
            f"{context_section}"
            f"Conversation history:\n{history_block}\n\n"
            f"Student question:\n{req.message}"
        )
        system_instruction = (
            "You are StudyOS AI Tutor. When Retrieved Study Context is provided, ground your answer in it "
            "and cite supporting sources inline using the bracketed markers [1], [2], ... from the context. "
            "Never invent citations or claim sources that are not present in the context. "
            "If no context is provided, answer from general knowledge without citation markers. "
            f"{style_rule}"
        )

        reply = await asyncio.to_thread(generate_text, prompt, system_instruction, req.model)
        return ChatRespondResponse(reply=reply, citations=citations)
    except Exception as exc:  # noqa: BLE001 - mapped to HTTP errors below
        _raise_gemini_http_error(exc)


@router.post("/search/semantic", response_model=list[SemanticSearchHit])
async def semantic_search(req: SemanticSearchRequest):
    query = req.query.strip()
    if not query:
        return []
    try:
        return await semantic_search_lectures(
            user_id=req.user_id,
            query=query,
            top_k=req.top_k,
        )
    except Exception as exc:  # noqa: BLE001 - mapped to HTTP errors below
        _raise_gemini_http_error(exc)


@router.post("/lectures/process", status_code=status.HTTP_202_ACCEPTED)
async def process_lecture(req: ProcessLectureRequest, background_tasks: BackgroundTasks):
    background_tasks.add_task(process_lecture_pipeline, req)
    return {"status": "accepted", "lecture_id": req.lecture_id}
