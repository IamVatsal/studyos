import { beforeEach, describe, expect, it, vi } from 'vitest';
import { aiApiClient } from './aiApiClient.js';

vi.mock('../config/env.js', () => ({
  env: {
    AI_API_URL: 'http://ai.test',
    INTERNAL_SERVICE_KEY: 'test-internal-key-123',
  },
}));

const fetchMock = vi.fn();

function jsonResponse(body: unknown, ok = true, status = 200) {
  return {
    ok,
    status,
    statusText: ok ? 'OK' : 'Error',
    json: vi.fn().mockResolvedValue(body),
    text: vi.fn().mockResolvedValue(JSON.stringify(body)),
  };
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

describe('AI gateway client', () => {
  it('posts JSON with the internal service key and returns the typed response', async () => {
    const body = { title: 'Notes', summary: 'Sum', highlights: ['a'], terms: [] };
    fetchMock.mockResolvedValue(jsonResponse(body));

    await expect(
      aiApiClient.synthesizeNotes({ raw_notes: 'rough notes', model: 'gemini-test' }),
    ).resolves.toEqual(body);

    expect(fetchMock).toHaveBeenCalledWith('http://ai.test/ai/notes/synthesize', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Service-Key': 'test-internal-key-123',
      },
      body: JSON.stringify({ raw_notes: 'rough notes', model: 'gemini-test' }),
      signal: expect.any(AbortSignal),
    });
  });

  it.each([
    [
      'generateQuiz',
      '/ai/generate/quiz',
      { lecture_id: 'l1', transcript_text: 'text', num_questions: 3 },
    ],
    [
      'generateStudyGuide',
      '/ai/generate/study-guide',
      { lecture_id: 'l1', transcript_text: 'text' },
    ],
    [
      'generateConceptMap',
      '/ai/generate/concept-map',
      { lecture_id: 'l1', transcript_text: 'text' },
    ],
    [
      'semanticSearch',
      '/ai/search/semantic',
      { user_id: 'u1', query: 'query', top_k: 5 },
    ],
    [
      'chatRespond',
      '/ai/chat/respond',
      {
        user_id: 'u1',
        message: 'hello',
        history: [],
        ai_creativity: 'concise',
        rag_enabled: true,
      },
    ],
    [
      'processLecture',
      '/ai/lectures/process',
      {
        lecture_id: 'l1',
        user_id: 'u1',
        file_url: 'C:/uploads/a.mp3',
        mime_type: 'audio/mpeg',
      },
    ],
  ])('routes %s to %s', async (method, path, payload) => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }));

    await (aiApiClient as unknown as Record<string, (p: unknown) => Promise<unknown>>)[method](
      payload,
    );

    expect(fetchMock.mock.calls[0]?.[0]).toBe(`http://ai.test${path}`);
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1].body)).toEqual(payload);
  });

  it('exposes the AI API status and body when the gateway rejects a request', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 503,
      statusText: 'Unavailable',
      text: vi.fn().mockResolvedValue('{"detail":"Gemini down"}'),
      json: vi.fn(),
    });

    await expect(aiApiClient.semanticSearch({ user_id: 'u1', query: 'x' })).rejects.toMatchObject({
      message: 'AI API /ai/search/semantic failed (503): {"detail":"Gemini down"}',
      status: 503,
    });
  });
});
