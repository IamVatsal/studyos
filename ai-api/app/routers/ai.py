from fastapi import APIRouter, Depends, HTTPException
from app.core.gemini import generate_structured, generate_text
from app.core.security import verify_internal_key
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
def synthesize_notes(req: SynthesizeNotesRequest):
    prompt = (
        "Compile the following rough student notes into a clean title, concise summary, "
        "consolidated bullet highlights, and core glossary terms with definitions.\n\n"
        f"Rough Notes:\n{req.raw_notes}"
    )
    return generate_structured(prompt, SynthesizeNotesResponse, model=req.model)


@router.post("/generate/quiz", response_model=GenerateQuizResponse)
def generate_quiz(req: GenerateQuizRequest):
    prompt = (
        f"Create a {req.num_questions}-question multiple-choice quiz grounded strictly in this lecture transcript. "
        "Each question must have exactly 4 options, a valid correctAnswerIndex (0-3), and a clear explanation.\n\n"
        f"Transcript:\n{req.transcript_text}"
    )
    return generate_structured(prompt, GenerateQuizResponse, model=req.model)


@router.post("/generate/study-guide", response_model=GenerateStudyGuideResponse)
def generate_study_guide(req: GenerateStudyGuideRequest):
    prompt = (
        "Convert this lecture transcript into a structured multi-chapter study guide. "
        "Include content, keyPoints, definitions, examples, commonMistakes, and vivaQuestions per chapter.\n\n"
        f"Transcript:\n{req.transcript_text}"
    )
    return generate_structured(prompt, GenerateStudyGuideResponse, model=req.model)


@router.post("/generate/concept-map", response_model=GenerateConceptMapResponse)
def generate_concept_map(req: GenerateConceptMapRequest):
    prompt = (
        "Build a hierarchical concept map (DAG) from this lecture transcript. "
        "Assign 1 root node, 2-4 category nodes, and child concept/detail nodes with clean non-overlapping "
        "(x, y) coordinates on an 800x600 canvas, plus labeled edges.\n\n"
        f"Transcript:\n{req.transcript_text}"
    )
    return generate_structured(prompt, GenerateConceptMapResponse, model=req.model)


@router.post("/chat/respond", response_model=ChatRespondResponse)
def chat_respond(req: ChatRespondRequest):
    style_rule = TUTOR_STYLES[req.ai_creativity]
    history_block = "\n".join(f"{m.sender.upper()}: {m.text}" for m in req.history[-10:])
    prompt = (
        f"Conversation history:\n{history_block}\n\n"
        f"Student question:\n{req.message}"
    )
    system_instruction = (
        "You are StudyOS AI Tutor. Ground answers in the student's academic material when available. "
        f"{style_rule}"
    )
    # TODO: When req.rag_enabled is True, query pgvector lecture_chunks for top-K context before generating.
    reply = generate_text(prompt, system_instruction=system_instruction, model=req.model)
    return ChatRespondResponse(reply=reply, citations=[])


@router.post("/search/semantic", response_model=list[SemanticSearchHit])
def semantic_search(_req: SemanticSearchRequest):
    # TODO: Embed req.query via embed_text() and query PostgreSQL pgvector lecture_chunks filtered by req.user_id.
    raise HTTPException(status_code=501, detail="pgvector semantic search pipeline not wired yet")


@router.post("/lectures/process")
def process_lecture(req: ProcessLectureRequest):
    # TODO: Queue async transcription/extraction, chunking, embedding insert into lecture_chunks, and webhook callback.
    return {"status": "accepted", "lecture_id": req.lecture_id}
