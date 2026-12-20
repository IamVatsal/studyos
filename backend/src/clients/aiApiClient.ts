import { env } from '../config/env.js';

async function postToAiApi<TReq, TRes>(path: string, body: TReq): Promise<TRes> {
  const res = await fetch(`${env.AI_API_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Internal-Service-Key': env.INTERNAL_SERVICE_KEY,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => res.statusText);
    throw new Error(`AI API ${path} failed (${res.status}): ${detail}`);
  }

  return res.json() as Promise<TRes>;
}

export const aiApiClient = {
  synthesizeNotes: (payload: { raw_notes: string; model?: string }) =>
    postToAiApi<typeof payload, {
      title: string;
      summary: string;
      highlights: string[];
      terms: { term: string; definition: string }[];
    }>('/ai/notes/synthesize', payload),

  generateQuiz: (payload: { lecture_id: string; transcript_text: string; num_questions?: number; model?: string }) =>
    postToAiApi( '/ai/generate/quiz', payload),

  generateStudyGuide: (payload: { lecture_id: string; transcript_text: string; model?: string }) =>
    postToAiApi('/ai/generate/study-guide', payload),

  generateConceptMap: (payload: { lecture_id: string; transcript_text: string; model?: string }) =>
    postToAiApi('/ai/generate/concept-map', payload),

  semanticSearch: (payload: { user_id: string; query: string; top_k?: number }) =>
    postToAiApi('/ai/search/semantic', payload),

  chatRespond: (payload: {
    user_id: string;
    lecture_id?: string | null;
    history: { sender: 'user' | 'ai'; text: string }[];
    message: string;
    ai_creativity: 'concise' | 'elaborate' | 'interactive';
    rag_enabled: boolean;
    model?: string;
  }) => postToAiApi('/ai/chat/respond', payload),
};
