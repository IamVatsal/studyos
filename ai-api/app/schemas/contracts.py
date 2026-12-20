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
    title: str = Field(min_length=1)
    summary: str = Field(min_length=1)
    highlights: list[str] = Field(min_length=1)
    terms: list[TermDefinition] = Field(min_length=1)


# --- Quiz Generation ---
class GenerateQuizRequest(BaseModel):
    lecture_id: str
    transcript_text: str = Field(min_length=1)
    num_questions: int = Field(default=5, ge=1, le=20)
    model: str | None = None


class GeneratedMCQ(BaseModel):
    question: str = Field(min_length=1)
    options: list[str] = Field(min_length=4, max_length=4)
    correctAnswerIndex: int = Field(ge=0, le=3)
    explanation: str = Field(min_length=1)


class GenerateQuizResponse(BaseModel):
    title: str = Field(min_length=1)
    questions: list[GeneratedMCQ] = Field(min_length=1)


# --- Study Guide Generation ---
class VivaQuestion(BaseModel):
    question: str = Field(min_length=1)
    answer: str = Field(min_length=1)


class StudyGuideChapterOut(BaseModel):
    title: str = Field(min_length=1)
    content: str = Field(min_length=1)
    keyPoints: list[str] = Field(min_length=1)
    definitions: list[TermDefinition]
    examples: list[str] = Field(min_length=1)
    commonMistakes: list[str] = Field(min_length=1)
    vivaQuestions: list[VivaQuestion] = Field(min_length=1)


class GenerateStudyGuideRequest(BaseModel):
    lecture_id: str
    transcript_text: str = Field(min_length=1)
    model: str | None = None


class GenerateStudyGuideResponse(BaseModel):
    title: str = Field(min_length=1)
    chapters: list[StudyGuideChapterOut] = Field(min_length=1)


# --- Concept Map Generation ---
class ConceptNodeOut(BaseModel):
    id: str = Field(min_length=1)
    label: str = Field(min_length=1)
    description: str
    type: Literal["root", "category", "concept", "detail"]
    x: float
    y: float


class ConceptEdgeOut(BaseModel):
    id: str = Field(min_length=1)
    source: str = Field(min_length=1)
    target: str = Field(min_length=1)
    label: str | None = None


class GenerateConceptMapRequest(BaseModel):
    lecture_id: str
    transcript_text: str = Field(min_length=1)
    model: str | None = None


class GenerateConceptMapResponse(BaseModel):
    title: str = Field(min_length=1)
    nodes: list[ConceptNodeOut] = Field(min_length=1)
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
