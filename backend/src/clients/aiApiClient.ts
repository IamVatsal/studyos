import { env } from '../config/env.js';

export interface SynthesizeNotesRes {
  title: string;
  summary: string;
  highlights: string[];
  terms: { term: string; definition: string }[];
}

export interface GenerateQuizRes {
  title: string;
  questions: {
    question: string;
    options: string[];
    correctAnswerIndex: number;
    explanation: string;
  }[];
}

export interface GenerateStudyGuideRes {
  title: string;
  chapters: {
    title: string;
    content: string;
    keyPoints: string[];
    definitions: { term: string; definition: string }[];
    examples: string[];
    commonMistakes: string[];
    vivaQuestions: { question: string; answer: string }[];
  }[];
}

export interface GenerateConceptMapRes {
  title: string;
  nodes: {
    id: string;
    label: string;
    description: string;
    type: 'root' | 'category' | 'concept' | 'detail';
    x: number;
    y: number;
  }[];
  edges: {
    id: string;
    source: string;
    target: string;
    label?: string | null;
  }[];
}

export interface SemanticSearchHit {
  lectureId: string;
  lectureTitle: string;
  subjectName: string;
  professor: string;
  confidence: number;
  matchSegment: string;
  highlightText: string;
  summary: string;
  relatedConcepts: string[];
}

export interface ChatRespondRes {
  reply: string;
  citations: string[];
}

const TRIGGER_TIMEOUT_MS = 15_000;
const AI_REQUEST_TIMEOUT_MS = 120_000;

async function postToAiApi<TReq, TRes>(
  path: string,
  body: TReq,
  timeoutMs = AI_REQUEST_TIMEOUT_MS
): Promise<TRes> {
  let res: Response;
  try {
    res = await fetch(`${env.AI_API_URL}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Service-Key': env.INTERNAL_SERVICE_KEY,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (cause) {
    const isTimeout =
      cause instanceof Error && (cause.name === 'TimeoutError' || cause.name === 'AbortError');
    const err = new Error(
      isTimeout
        ? `AI API ${path} timed out after ${Math.round(timeoutMs / 1000)}s`
        : `AI API ${path} could not be reached`
    ) as Error & { status?: number; cause?: unknown };
    err.status = isTimeout ? 504 : 503;
    err.cause = cause;
    throw err;
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => res.statusText);
    const err = new Error(`AI API ${path} failed (${res.status}): ${detail}`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return res.json() as Promise<TRes>;
}

export const aiApiClient = {
  processLecture: (payload: {
    lecture_id: string;
    user_id: string;
    file_url: string;
    mime_type: string;
    model?: string;
  }) =>
    postToAiApi<typeof payload, { status: string; lecture_id: string }>(
      '/ai/lectures/process',
      payload,
      TRIGGER_TIMEOUT_MS
    ),

  synthesizeNotes: (payload: { raw_notes: string; model?: string }) =>
    postToAiApi<typeof payload, SynthesizeNotesRes>('/ai/notes/synthesize', payload),

  generateQuiz: (payload: {
    lecture_id: string;
    transcript_text: string;
    num_questions?: number;
    model?: string;
  }) => postToAiApi<typeof payload, GenerateQuizRes>('/ai/generate/quiz', payload),

  generateStudyGuide: (payload: {
    lecture_id: string;
    transcript_text: string;
    model?: string;
  }) => postToAiApi<typeof payload, GenerateStudyGuideRes>('/ai/generate/study-guide', payload),

  generateConceptMap: (payload: {
    lecture_id: string;
    transcript_text: string;
    model?: string;
  }) => postToAiApi<typeof payload, GenerateConceptMapRes>('/ai/generate/concept-map', payload),

  semanticSearch: (payload: { user_id: string; query: string; top_k?: number }) =>
    postToAiApi<typeof payload, SemanticSearchHit[]>('/ai/search/semantic', payload),

  chatRespond: (payload: {
    user_id: string;
    lecture_id?: string | null;
    history: { sender: 'user' | 'ai'; text: string }[];
    message: string;
    ai_creativity: 'concise' | 'elaborate' | 'interactive';
    rag_enabled: boolean;
    model?: string;
  }) => postToAiApi<typeof payload, ChatRespondRes>('/ai/chat/respond', payload),
};
