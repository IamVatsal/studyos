import asyncio
from fastapi import APIRouter, BackgroundTasks, Depends, status
from app.core.gemini import generate_structured, generate_text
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

router = APIRouter(prefix="/ai", tags=["AI"], dependencies=[Depends(verify_internal_key)])

TUTOR_STYLES = {
    "concise": "Respond with crisp, high-density review bullets and minimal fluff.",
    "elaborate": "Respond in heavy academic detail with step-by-step derivations, formulas, and code examples.",
    "interactive": "Respond in Socratic style: explain the core concept briefly, then ask 1 probing follow-up question.",
}


@router.post("/notes/synthesize", response_model=SynthesizeNotesResponse)
async def synthesize_notes(req: SynthesizeNotesRequest):
    prompt = (
        "Compile the following rough student notes into a clean title, concise summary, "
        "consolidated bullet highlights, and core glossary terms with definitions.\n\n"
        f"Rough Notes:\n{req.raw_notes}"
    )
    return await asyncio.to_thread(generate_structured, prompt, SynthesizeNotesResponse, req.model)


@router.post("/generate/quiz", response_model=GenerateQuizResponse)
async def generate_quiz(req: GenerateQuizRequest):
    prompt = (
        f"Create a {req.num_questions}-question multiple-choice quiz grounded strictly in this lecture transcript. "
        "Each question must have exactly 4 options, a valid correctAnswerIndex (0-3), and a clear explanation.\n\n"
        f"Transcript:\n{req.transcript_text}"
    )
    return await asyncio.to_thread(generate_structured, prompt, GenerateQuizResponse, req.model)


@router.post("/generate/study-guide", response_model=GenerateStudyGuideResponse)
async def generate_study_guide(req: GenerateStudyGuideRequest):
    prompt = (
        "Convert this lecture transcript into a structured multi-chapter study guide. "
        "Include content, keyPoints, definitions, examples, commonMistakes, and vivaQuestions per chapter.\n\n"
        f"Transcript:\n{req.transcript_text}"
    )
    return await asyncio.to_thread(generate_structured, prompt, GenerateStudyGuideResponse, req.model)


@router.post("/generate/concept-map", response_model=GenerateConceptMapResponse)
async def generate_concept_map(req: GenerateConceptMapRequest):
    prompt = (
        "Build a hierarchical concept map (DAG) from this lecture transcript. "
        "Assign 1 root node, 2-4 category nodes, and child concept/detail nodes with clean non-overlapping "
        "(x, y) coordinates on an 800x600 canvas, plus labeled edges.\n\n"
        f"Transcript:\n{req.transcript_text}"
    )
    return await asyncio.to_thread(generate_structured, prompt, GenerateConceptMapResponse, req.model)


@router.post("/chat/respond", response_model=ChatRespondResponse)
async def chat_respond(req: ChatRespondRequest):
    style_rule = TUTOR_STYLES[req.ai_creativity]
    rag_context = ""
    citations: list[str] = []

    if req.rag_enabled:
        chunks = await retrieve_relevant_chunks(
            user_id=req.user_id,
            query=req.message,
            top_k=5,
            lecture_id=req.lecture_id,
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
        "You are StudyOS AI Tutor. Ground answers in the Retrieved Study Context when provided, "
        "and cite relevant lecture concepts clearly. "
        f"{style_rule}"
    )

    reply = await asyncio.to_thread(generate_text, prompt, system_instruction, req.model)
    return ChatRespondResponse(reply=reply, citations=citations)


@router.post("/search/semantic", response_model=list[SemanticSearchHit])
async def semantic_search(req: SemanticSearchRequest):
    return await semantic_search_lectures(
        user_id=req.user_id,
        query=req.query,
        top_k=req.top_k,
    )


@router.post("/lectures/process", status_code=status.HTTP_202_ACCEPTED)
async def process_lecture(req: ProcessLectureRequest, background_tasks: BackgroundTasks):
    background_tasks.add_task(process_lecture_pipeline, req)
    return {"status": "accepted", "lecture_id": req.lecture_id}
