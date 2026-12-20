from typing import Literal
from pydantic import BaseModel, Field


class TermDefinition(BaseModel):
    term: str
    definition: str


# --- Notes Synthesis ---
class SynthesizeNotesRequest(BaseModel):
    raw_notes: str = Field(min_length=1)
    model: str | None = None


class SynthesizeNotesResponse(BaseModel):
    title: str
    summary: str
    highlights: list[str]
    terms: list[TermDefinition]


# --- Quiz Generation ---
class GenerateQuizRequest(BaseModel):
    lecture_id: str
    transcript_text: str = Field(min_length=1)
    num_questions: int = Field(default=5, ge=1, le=20)
    model: str | None = None


class GeneratedMCQ(BaseModel):
    question: str
    options: list[str] = Field(min_length=4, max_length=4)
    correctAnswerIndex: int = Field(ge=0, le=3)
    explanation: str


class GenerateQuizResponse(BaseModel):
    title: str
    questions: list[GeneratedMCQ]


# --- Study Guide Generation ---
class VivaQuestion(BaseModel):
    question: str
    answer: str


class StudyGuideChapterOut(BaseModel):
    title: str
    content: str
    keyPoints: list[str]
    definitions: list[TermDefinition]
    examples: list[str]
    commonMistakes: list[str]
    vivaQuestions: list[VivaQuestion]


class GenerateStudyGuideRequest(BaseModel):
    lecture_id: str
    transcript_text: str = Field(min_length=1)
    model: str | None = None


class GenerateStudyGuideResponse(BaseModel):
    title: str
    chapters: list[StudyGuideChapterOut]


# --- Concept Map Generation ---
class ConceptNodeOut(BaseModel):
    id: str
    label: str
    description: str
    type: Literal["root", "category", "concept", "detail"]
    x: float
    y: float


class ConceptEdgeOut(BaseModel):
    id: str
    source: str
    target: str
    label: str | None = None


class GenerateConceptMapRequest(BaseModel):
    lecture_id: str
    transcript_text: str = Field(min_length=1)
    model: str | None = None


class GenerateConceptMapResponse(BaseModel):
    title: str
    nodes: list[ConceptNodeOut]
    edges: list[ConceptEdgeOut]


# --- RAG Chat ---
class ChatHistoryItem(BaseModel):
    sender: Literal["user", "ai"]
    text: str


class ChatRespondRequest(BaseModel):
    user_id: str
    lecture_id: str | None = None
    history: list[ChatHistoryItem] = []
    message: str = Field(min_length=1)
    ai_creativity: Literal["concise", "elaborate", "interactive"] = "concise"
    rag_enabled: bool = True
    model: str | None = None


class ChatRespondResponse(BaseModel):
    reply: str
    citations: list[str] = []


# --- Semantic Search ---
class SemanticSearchRequest(BaseModel):
    user_id: str
    query: str = Field(min_length=1)
    top_k: int = Field(default=5, ge=1, le=20)


class SemanticSearchHit(BaseModel):
    lectureId: str
    lectureTitle: str
    subjectName: str
    professor: str
    confidence: int
    matchSegment: str
    highlightText: str
    summary: str
    relatedConcepts: list[str]


# --- Lecture Processing ---
class ProcessLectureRequest(BaseModel):
    lecture_id: str
    user_id: str
    file_url: str
    mime_type: str
    model: str | None = None
    callback_url: str | None = None
