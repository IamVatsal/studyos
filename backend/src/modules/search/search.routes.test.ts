import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestApp, listen, TEST_USER } from '../../../tests/http.js';
import type { PrismaState } from '../../../tests/mocks.js';

const ai = vi.hoisted(() => ({
  calls: [] as Array<{ method: string; args: unknown[] }>,
  shouldFail: false,
  semanticSearch: async (payload: unknown) => {
    ai.calls.push({ method: 'semanticSearch', args: [payload] });
    if (ai.shouldFail) {
      const error = new Error('AI API down') as Error & { status?: number };
      error.status = 503;
      throw error;
    }
    return [
      {
        lectureId: 'l1',
        lectureTitle: 'Neural Networks',
        subjectName: 'AI',
        professor: 'Dr. Turing',
        confidence: 92,
        matchSegment: 'Backpropagation text',
        highlightText: 'Backpropagation',
        summary: 'Lecture summary',
        relatedConcepts: ['gradient'],
      },
    ];
  },
}));

const config = vi.hoisted(() => ({ ragEnabled: true, aiModel: 'gemini-test' }));

vi.mock('../../config/db.js', async () => {
  const { createPrismaState } = await import('../../../tests/mocks.js');
  const state = createPrismaState();
  return { prisma: state.prisma, __state: state };
});
vi.mock('../../clients/aiApiClient.js', () => ({ aiApiClient: ai }));
vi.mock('../../lib/activity.js', () => ({
  getActiveSystemConfig: async () => config,
  logRecentActivity: async () => undefined,
  recordStudyActivity: async () => undefined,
}));

import { __state } from '../../config/db.js';
import { searchRouter } from './search.routes.js';

const state = __state as unknown as PrismaState;
const app = createTestApp([{ path: '/api/search', router: searchRouter }]);

const search = (url: string, body: unknown) =>
  fetch(`${url}/api/search/semantic`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  state.calls.length = 0;
  state.overrides.lecture = {};
  ai.calls.length = 0;
  ai.shouldFail = false;
  config.ragEnabled = true;
});

describe('semantic search route', () => {
  it('uses the AI gateway when RAG is enabled', async () => {
    const server = await listen(app);
    try {
      const res = await search(server.url, { query: 'backprop', topK: 3 });
      expect(res.status).toBe(200);
      expect((await res.json())[0].lectureTitle).toBe('Neural Networks');
      expect(ai.calls[0]?.args[0]).toEqual({
        user_id: TEST_USER.id,
        query: 'backprop',
        top_k: 3,
      });
      expect(state.calls).toHaveLength(0);
    } finally {
      await server.close();
    }
  });

  it('falls back to SQL keyword search when the AI gateway fails', async () => {
    ai.shouldFail = true;
    state.overrides.lecture.findMany = async () => [
      {
        id: 'l2',
        title: 'Deadlocks',
        summary: 'Banker algorithm',
        professor: 'Dr. Aris',
        keyTopics: ['deadlock'],
        subject: { name: 'OS' },
      },
    ];
    const server = await listen(app);
    try {
      const res = await search(server.url, { query: 'deadlock' });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([
        {
          lectureId: 'l2',
          lectureTitle: 'Deadlocks',
          subjectName: 'OS',
          professor: 'Dr. Aris',
          confidence: 85,
          matchSegment: 'Banker algorithm',
          highlightText: 'Banker algorithm',
          summary: 'Banker algorithm',
          relatedConcepts: ['deadlock'],
        },
      ]);
      const call = state.calls.find((c) => c.method === 'findMany');
      expect(call?.args[0]).toMatchObject({
        where: {
          userId: TEST_USER.id,
          OR: [
            { title: { contains: 'deadlock', mode: 'insensitive' } },
            { summary: { contains: 'deadlock', mode: 'insensitive' } },
          ],
        },
        take: 5,
      });
    } finally {
      await server.close();
    }
  });

  it('highlights the matching phrase inside the SQL fallback excerpt', async () => {
    ai.shouldFail = true;
    state.overrides.lecture.findMany = async () => [
      {
        id: 'l3',
        title: 'Deadlocks',
        summary: 'Deadlock prevention uses global lock ordering',
        professor: 'Dr. Aris',
        keyTopics: ['deadlock'],
        subject: { name: 'OS' },
      },
    ];
    const server = await listen(app);
    try {
      const res = await search(server.url, { query: 'prevention', topK: 3 });
      expect(res.status).toBe(200);
      const [hit] = await res.json();
      expect(hit.matchSegment).toBe('Deadlock prevention uses global lock ordering');
      expect(hit.highlightText).toBe('prevention');
      expect(hit.matchSegment).toContain(hit.highlightText);
    } finally {
      await server.close();
    }
  });

  it('skips the gateway when RAG is disabled or the query is empty', async () => {
    config.ragEnabled = false;
    state.overrides.lecture.findMany = async () => [];
    const server = await listen(app);
    try {
      expect((await search(server.url, { query: 'anything' })).status).toBe(200);
      expect((await search(server.url, {})).status).toBe(200);
      expect(ai.calls).toHaveLength(0);
    } finally {
      await server.close();
    }
  });

  it('rejects topK outside 1..20', async () => {
    const server = await listen(app);
    try {
      expect((await search(server.url, { query: 'x', topK: 21 })).status).toBe(400);
    } finally {
      await server.close();
    }
  });
});
