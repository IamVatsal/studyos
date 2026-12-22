import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestApp, listen, TEST_USER } from '../../../tests/http.js';
import type { PrismaState } from '../../../tests/mocks.js';

const ai = vi.hoisted(() => ({
  calls: [] as Array<{ method: string; args: unknown[] }>,
  generateQuiz: async (payload: unknown) => {
    ai.calls.push({ method: 'generateQuiz', args: [payload] });
    return {
      title: 'AI Quiz',
      questions: [
        {
          question: 'Q1?',
          options: ['a', 'b', 'c', 'd'],
          correctAnswerIndex: 1,
          explanation: 'Because b',
        },
      ],
    };
  },
}));

const activity = vi.hoisted(() => ({
  calls: [] as Array<{ fn: string; args: unknown[] }>,
  getActiveSystemConfig: async () => ({ aiModel: 'gemini-test', ragEnabled: true, maxUploadMB: 2048 }),
  logRecentActivity: async (...args: unknown[]) => {
    activity.calls.push({ fn: 'logRecentActivity', args });
  },
  recordStudyActivity: async (...args: unknown[]) => {
    activity.calls.push({ fn: 'recordStudyActivity', args });
  },
}));

vi.mock('../../config/db.js', async () => {
  const { createPrismaState } = await import('../../../tests/mocks.js');
  const state = createPrismaState();
  return { prisma: state.prisma, __state: state };
});
vi.mock('../../clients/aiApiClient.js', () => ({ aiApiClient: ai }));
vi.mock('../../lib/activity.js', () => activity);

import { __state } from '../../config/db.js';
import { quizzesRouter } from './quizzes.routes.js';

const state = __state as unknown as PrismaState;
const app = createTestApp([{ path: '/api/quizzes', router: quizzesRouter }]);

const quiz = {
  id: 'q1',
  title: 'OS Quiz',
  subjectId: 's1',
  subject: { name: 'Operating Systems' },
  lectureId: null,
  timeLimitSeconds: 240,
  highScore: 40,
  questions: [
    { id: 'qq1', question: 'Q1?', options: ['a', 'b'], correctAnswerIndex: 1, explanation: 'e1' },
    { id: 'qq2', question: 'Q2?', options: ['a', 'b'], correctAnswerIndex: 0, explanation: 'e2' },
  ],
};

beforeEach(() => {
  state.calls.length = 0;
  state.overrides.quiz = {};
  state.overrides.lecture = {};
  ai.calls.length = 0;
  activity.calls.length = 0;
});

describe('quiz routes', () => {
  it('serializes quizzes and hides null high scores', async () => {
    state.overrides.quiz.findMany = async () => [{ ...quiz, highScore: null }];
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/quizzes`);
      expect(res.status).toBe(200);
      const [serialized] = await res.json();
      expect(serialized).toMatchObject({
        id: 'q1',
        subjectName: 'Operating Systems',
        questionsCount: 2,
        timeLimit: 240,
      });
      expect(serialized).not.toHaveProperty('highScore');
    } finally {
      await server.close();
    }
  });

  it('computes attempt scores from answers and updates the high score', async () => {
    state.overrides.quiz.findFirst = async () => quiz;
    state.overrides.quiz.update = async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'q1',
      ...data,
    });
    state.overrides.quizAttempt = {
      create: async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'a1',
        completedAt: new Date('2026-01-03T00:00:00.000Z'),
        ...data,
      }),
    };
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/quizzes/q1/attempts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: [1, 1], timeTakenSeconds: 120 }),
      });
      expect(res.status).toBe(201);
      expect(await res.json()).toMatchObject({
        attemptId: 'a1',
        score: 50,
        highScore: 50,
      });
      expect(state.calls.find((c) => c.method === 'update')?.args[0]).toEqual({
        where: { id: 'q1' },
        data: { highScore: 50 },
      });
      expect(activity.calls).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ fn: 'recordStudyActivity', args: [TEST_USER.id, { quizzesCompleted: 1, studyMinutes: 2 }] }),
          expect.objectContaining({ fn: 'logRecentActivity' }),
        ]),
      );
    } finally {
      await server.close();
    }
  });

  it('rejects score-only spoofing payloads and missing quizzes', async () => {
    state.overrides.quiz.findFirst = async () => null;
    const server = await listen(app);
    try {
      const spoofed = await fetch(`${server.url}/api/quizzes/q1/attempts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ score: 100 }),
      });
      expect(spoofed.status).toBe(400);

      const missing = await fetch(`${server.url}/api/quizzes/missing/attempts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: [0] }),
      });
      expect(missing.status).toBe(404);
    } finally {
      await server.close();
    }
  });

  it('generates a quiz from transcript via the AI gateway', async () => {
    state.overrides.lecture.findFirst = async () => ({
      id: 'l1',
      title: 'Neural Networks',
      subjectId: 's1',
      subject: { name: 'AI' },
      status: 'Ready',
      summary: 'fallback summary',
      transcriptSegments: [{ text: 'Backpropagation' }, { text: 'Chain rule' }],
    });
    state.overrides.quiz.create = async () => ({
      ...quiz,
      title: 'AI Quiz',
      timeLimitSeconds: 60,
      questions: [
        {
          id: 'qq1',
          question: 'Q1?',
          options: ['a', 'b', 'c', 'd'],
          correctAnswerIndex: 1,
          explanation: 'Because b',
        },
      ],
    });
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/quizzes/generate/l1`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ numQuestions: 3 }),
      });
      expect(res.status).toBe(201);
      expect(ai.calls[0]?.args[0]).toEqual({
        lecture_id: 'l1',
        transcript_text: 'Backpropagation\nChain rule',
        num_questions: 3,
        model: 'gemini-test',
      });
    } finally {
      await server.close();
    }
  });
});
