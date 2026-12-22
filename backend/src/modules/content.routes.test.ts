import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestApp, listen, TEST_USER } from '../../tests/http.js';
import type { PrismaState } from '../../tests/mocks.js';

vi.mock('node:fs', async () => {
  const actual = await vi.importActual<typeof import('node:fs')>('node:fs');
  return { ...actual, mkdirSync: vi.fn() };
});

const ai = vi.hoisted(() => ({
  calls: [] as Array<{ method: string; args: unknown[] }>,
  generateStudyGuide: async (payload: unknown) => {
    ai.calls.push({ method: 'generateStudyGuide', args: [payload] });
    return {
      title: 'AI Study Guide',
      chapters: [
        {
          title: 'Backpropagation',
          content: 'Chain rule',
          keyPoints: ['gradient'],
          definitions: [{ term: 'gradient', definition: 'derivative' }],
          examples: [],
          commonMistakes: [],
          vivaQuestions: [],
        },
      ],
    };
  },
}));

const activity = vi.hoisted(() => ({
  getActiveSystemConfig: async () => ({ aiModel: 'gemini-test', ragEnabled: true, maxUploadMB: 2048 }),
  logRecentActivity: async () => undefined,
  recordStudyActivity: async () => undefined,
}));

vi.mock('../config/db.js', async () => {
  const { createPrismaState } = await import('../../tests/mocks.js');
  const state = createPrismaState();
  return { prisma: state.prisma, __state: state };
});
vi.mock('../clients/aiApiClient.js', () => ({ aiApiClient: ai }));
vi.mock('../lib/activity.js', () => activity);

import { __state } from '../config/db.js';
import { studyGuidesRouter } from './study-guides/study-guides.routes.js';
import { conceptMapsRouter } from './concept-maps/concept-maps.routes.js';
import { lecturesRouter } from './lectures/lectures.routes.js';

const state = __state as unknown as PrismaState;
const app = createTestApp([
  { path: '/api/study-guides', router: studyGuidesRouter },
  { path: '/api/concept-maps', router: conceptMapsRouter },
  { path: '/api/lectures', router: lecturesRouter },
]);

const lecture = {
  id: 'l1',
  title: 'Neural Networks',
  subjectId: 's1',
  subject: { name: 'AI' },
  status: 'Ready',
  summary: 'fallback',
  transcriptSegments: [
    { speaker: 'Dr. Turing', timestampLabel: '02:10', text: 'Backpropagation' },
  ],
};

beforeEach(() => {
  state.calls.length = 0;
  state.overrides.lecture = {};
  state.overrides.studyGuide = {};
  state.overrides.conceptMap = {};
  state.overrides.conceptNode = {};
  ai.calls.length = 0;
});

describe('study guide routes', () => {
  it('generates a guide from formatted transcript and logs activity', async () => {
    state.overrides.lecture.findFirst = async () => lecture;
    state.overrides.studyGuide.create = async () => ({
      id: 'g1',
      title: 'AI Study Guide',
      subjectId: 's1',
      subject: { name: 'AI' },
      lectureId: 'l1',
      lastUpdated: new Date('2026-01-06T00:00:00.000Z'),
      progress: 0,
      chapters: [
        {
          id: 'c1',
          title: 'Backpropagation',
          content: 'Chain rule',
          keyPoints: ['gradient'],
          definitions: [],
          examples: [],
          commonMistakes: [],
          vivaQuestions: [],
        },
      ],
    });
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/study-guides/generate/l1`, { method: 'POST' });
      expect(res.status).toBe(201);
      expect(await res.json()).toMatchObject({
        id: 'g1',
        subjectName: 'AI',
        lastUpdated: '2026-01-06',
        chapters: [{ title: 'Backpropagation' }],
      });
      expect(ai.calls[0]?.args[0]).toEqual({
        lecture_id: 'l1',
        transcript_text: 'Dr. Turing (02:10): Backpropagation',
        model: 'gemini-test',
      });
    } finally {
      await server.close();
    }
  });

  it('validates progress updates', async () => {
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/study-guides/g1/progress`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ progress: 101 }),
      });
      expect(res.status).toBe(400);
    } finally {
      await server.close();
    }
  });
});

describe('concept map routes', () => {
  it('persists node position and label edits', async () => {
    state.overrides.conceptMap.findFirst = async () => ({ id: 'cm1' });
    state.overrides.conceptNode.findFirst = async () => ({ id: 'n1', conceptMapId: 'cm1' });
    state.overrides.conceptNode.update = async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'n1',
      ...data,
    });
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/concept-maps/cm1/nodes/n1`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: 'Gradient descent', x: 120.5, y: 40 }),
      });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({
        id: 'n1',
        label: 'Gradient descent',
        x: 120.5,
        y: 40,
      });
      expect(state.calls.find((c) => c.model === 'conceptNode' && c.method === 'update')?.args[0]).toEqual({
        where: { id: 'n1' },
        data: { label: 'Gradient descent', x: 120.5, y: 40 },
      });
    } finally {
      await server.close();
    }
  });

  it('returns 404 when the node belongs to another map', async () => {
    state.overrides.conceptMap.findFirst = async () => ({ id: 'cm1' });
    state.overrides.conceptNode.findFirst = async () => null;
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/concept-maps/cm1/nodes/other`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ x: 1 }),
      });
      expect(res.status).toBe(404);
    } finally {
      await server.close();
    }
  });
});

describe('lecture status route', () => {
  it('returns processing status for the current user', async () => {
    state.overrides.lecture.findFirst = async () => ({
      id: 'l1',
      status: 'Ready',
      progress: 100,
    });
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/lectures/l1/status`);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ id: 'l1', status: 'Ready', progress: 100 });
      expect(state.calls[0]?.args[0]).toMatchObject({ where: { id: 'l1', userId: TEST_USER.id } });
    } finally {
      await server.close();
    }
  });

  it('returns 404 for another user\'s lecture', async () => {
    state.overrides.lecture.findFirst = async () => null;
    const server = await listen(app);
    try {
      expect((await fetch(`${server.url}/api/lectures/missing/status`)).status).toBe(404);
    } finally {
      await server.close();
    }
  });
});
