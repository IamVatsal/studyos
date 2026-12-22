import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestApp, listen, TEST_USER } from '../../../tests/http.js';
import type { PrismaState } from '../../../tests/mocks.js';

const SUBJECT_ID = '22222222-2222-4222-8222-222222222222';

const uploadState = vi.hoisted(() => ({
  file: null as null | { path: string; size: number; mimetype: string },
}));

const ai = vi.hoisted(() => ({
  calls: [] as Array<{ method: string; args: unknown[] }>,
  processLecture: async (payload: unknown) => {
    ai.calls.push({ method: 'processLecture', args: [payload] });
    return { status: 'accepted' };
  },
}));

const activity = vi.hoisted(() => ({
  TIER_QUOTA_GB: { Free: 15, Pro: 100, Enterprise: 1000 },
  decrementUserStorageSafely: async () => undefined,
  config: { aiModel: 'gemini-test', maxUploadMB: 1 },
  calls: [] as Array<{ fn: string; args: unknown[] }>,
  getActiveSystemConfig: async () => activity.config,
  logRecentActivity: async (...args: unknown[]) => {
    activity.calls.push({ fn: 'logRecentActivity', args });
  },
  recordStudyActivity: async (...args: unknown[]) => {
    activity.calls.push({ fn: 'recordStudyActivity', args });
  },
}));

const fsMock = vi.hoisted(() => ({
  mkdirSync: vi.fn(),
  unlinkSync: vi.fn(),
  existsSync: vi.fn(() => true),
}));

vi.mock('node:fs', async () => {
  const actual = await vi.importActual<typeof import('node:fs')>('node:fs');
  return {
    ...actual,
    ...fsMock,
    default: { ...actual.default, ...fsMock },
  };
});

vi.mock('multer', () => {
  const multerMock = Object.assign(
    () => ({
      single: () => (req: unknown, _res: unknown, next: () => void) => {
        if (uploadState.file) (req as { file?: unknown }).file = uploadState.file;
        next();
      },
    }),
    { diskStorage: () => ({}) },
  );
  return { default: multerMock };
});

vi.mock('../../config/env.js', () => ({ env: { PORT: 4000 } }));

vi.mock('../../config/db.js', async () => {
  const { createPrismaState } = await import('../../../tests/mocks.js');
  const state = createPrismaState();
  return { prisma: state.prisma, __state: state };
});

vi.mock('../../clients/aiApiClient.js', () => ({ aiApiClient: ai }));
vi.mock('../../lib/activity.js', () => activity);

import { __state } from '../../config/db.js';
import { lecturesRouter } from './lectures.routes.js';

const state = __state as unknown as PrismaState;
const app = createTestApp([{ path: '/api/lectures', router: lecturesRouter }]);

const upload = (url: string, body: unknown) =>
  fetch(`${url}/api/lectures/upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

function lectureRecord(data: Record<string, unknown>) {
  return {
    id: 'l1',
    title: data.title,
    subjectId: data.subjectId,
    subject: { name: 'AI' },
    professor: data.professor,
    lectureDate: new Date('2026-03-01T00:00:00.000Z'),
    durationSeconds: data.durationSeconds,
    status: data.status,
    progress: data.progress,
    thumbnailUrl: data.thumbnailUrl,
    summary: null,
    keyTopics: [],
  };
}

beforeEach(() => {
  state.calls.length = 0;
  state.overrides.lecture = {};
  state.overrides.subject = {};
  state.overrides.user = {};
  ai.calls.length = 0;
  activity.calls.length = 0;
  activity.config.aiModel = 'gemini-test';
  activity.config.maxUploadMB = 1;
  fsMock.unlinkSync.mockClear();
  uploadState.file = null;
});

describe('lecture upload', () => {
  it('rejects an invalid subject id before touching the AI gateway', async () => {
    uploadState.file = { path: 'C:/uploads/lecture.txt', size: 100, mimetype: 'text/plain' };
    const server = await listen(app);
    try {
      const res = await upload(server.url, { title: 'Intro', subjectId: 'not-a-uuid' });
      expect(res.status).toBe(400);
      expect(ai.calls).toHaveLength(0);
      expect(state.calls).toHaveLength(0);
    } finally {
      await server.close();
    }
  });

  it('creates a Processing lecture and hands the file to the AI gateway', async () => {
    uploadState.file = { path: 'C:/uploads/lecture.txt', size: 1024, mimetype: 'text/plain' };
    state.overrides.subject.findFirst = async () => ({ id: SUBJECT_ID, name: 'AI' });
    state.overrides.lecture.create = async ({ data }: { data: Record<string, unknown> }) =>
      lectureRecord(data);
    state.overrides.user.update = async () => ({ id: TEST_USER.id });

    const server = await listen(app);
    try {
      const res = await upload(server.url, {
        title: 'Neural Networks',
        subjectId: SUBJECT_ID,
        professor: 'Dr. Turing',
        duration: '01:05:30',
      });
      expect(res.status).toBe(201);
      expect(await res.json()).toMatchObject({
        id: 'l1',
        subjectName: 'AI',
        duration: '65:30',
        status: 'Processing',
        progress: 10,
      });

      const createCall = state.calls.find((c) => c.method === 'create');
      expect((createCall?.args[0] as { data: Record<string, unknown> }).data).toMatchObject({
        userId: TEST_USER.id,
        subjectId: SUBJECT_ID,
        durationSeconds: 3930,
        fileUrl: 'C:/uploads/lecture.txt',
        fileSizeBytes: 1024n,
        mimeType: 'text/plain',
        status: 'Processing',
        progress: 10,
      });
      expect(state.calls.find((c) => c.model === 'user' && c.method === 'update')?.args[0]).toEqual({
        where: { id: TEST_USER.id },
        data: { storageUsedBytes: { increment: 1024n } },
      });
      expect(ai.calls[0]?.args[0]).toEqual({
        lecture_id: 'l1',
        user_id: TEST_USER.id,
        file_url: 'C:/uploads/lecture.txt',
        mime_type: 'text/plain',
        model: 'gemini-test',
      });
      expect(ai.calls[0]?.args[0]).not.toHaveProperty('callback_url');
      expect(activity.calls.map((c) => c.fn)).toEqual(
        expect.arrayContaining(['recordStudyActivity', 'logRecentActivity']),
      );
    } finally {
      await server.close();
    }
  });

  it('rejects oversized files and removes the temporary upload', async () => {
    uploadState.file = {
      path: 'C:/uploads/huge.txt',
      size: 1024 * 1024 + 1,
      mimetype: 'text/plain',
    };
    const server = await listen(app);
    try {
      const res = await upload(server.url, { title: 'Huge', subjectId: SUBJECT_ID });
      expect(res.status).toBe(413);
      expect((await res.json()).error).toBe('File exceeds max upload limit of 1 MB.');
      expect(fsMock.unlinkSync).toHaveBeenCalledWith('C:/uploads/huge.txt');
      expect(ai.calls).toHaveLength(0);
    } finally {
      await server.close();
    }
  });

  it('returns 404 for a subject the user does not own', async () => {
    uploadState.file = { path: 'C:/uploads/lecture.txt', size: 10, mimetype: 'text/plain' };
    state.overrides.subject.findFirst = async () => null;
    const server = await listen(app);
    try {
      const res = await upload(server.url, { title: 'Orphan', subjectId: SUBJECT_ID });
      expect(res.status).toBe(404);
      expect(fsMock.unlinkSync).toHaveBeenCalledWith('C:/uploads/lecture.txt');
      expect(ai.calls).toHaveLength(0);
    } finally {
      await server.close();
    }
  });

  it('marks lecture Failed when the AI trigger rejects', async () => {
    uploadState.file = { path: 'C:/uploads/lecture.txt', size: 10, mimetype: 'text/plain' };
    state.overrides.subject.findFirst = async () => ({ id: SUBJECT_ID, name: 'AI' });
    state.overrides.lecture.create = async ({ data }: { data: Record<string, unknown> }) =>
      lectureRecord(data);
    state.overrides.lecture.update = async () => ({ id: 'l1', status: 'Failed', progress: 0 });
    state.overrides.user.update = async () => ({ id: TEST_USER.id });

    const originalTrigger = ai.processLecture;
    ai.processLecture = async () => {
      throw new Error('AI API offline');
    };
    const server = await listen(app);
    try {
      const res = await upload(server.url, { title: 'Will Fail', subjectId: SUBJECT_ID });
      expect(res.status).toBe(201);
      await new Promise((resolve) => setTimeout(resolve, 25));
      expect(
        state.calls.find(
          (c) =>
            c.model === 'lecture' &&
            c.method === 'update' &&
            (c.args[0] as { data?: { status?: string } }).data?.status === 'Failed'
        )
      ).toBeTruthy();
    } finally {
      ai.processLecture = originalTrigger;
      await server.close();
    }
  });
});

describe('lecture status serialization', () => {
  it('returns Failed status and filters by it', async () => {
    state.overrides.lecture.findMany = async () => [
      lectureRecord({
        title: 'Broken upload',
        subjectId: SUBJECT_ID,
        professor: 'Dr. X',
        durationSeconds: 60,
        status: 'Failed',
        progress: 25,
      }),
    ];
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/lectures?status=Failed`);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([
        expect.objectContaining({ id: 'l1', status: 'Failed', progress: 25 }),
      ]);
      const call = state.calls.find((c) => c.model === 'lecture' && c.method === 'findMany');
      expect(call?.args[0]).toMatchObject({
        where: { userId: TEST_USER.id, status: 'Failed' },
      });
      expect(call?.args[0]).toMatchObject({
        include: {
          studyGuides: { orderBy: { createdAt: 'desc' }, take: 1 },
          quizzes: { orderBy: { createdAt: 'desc' }, take: 1 },
          conceptMaps: { orderBy: { updatedAt: 'desc' }, take: 1 },
        },
      });
    } finally {
      await server.close();
    }
  });

  it('returns latest generated artifact ids from lecture detail', async () => {
    state.overrides.lecture.findFirst = async () => ({
      ...lectureRecord({
        title: 'Ready lecture',
        subjectId: SUBJECT_ID,
        professor: 'Dr. X',
        durationSeconds: 60,
        status: 'Ready',
        progress: 100,
      }),
      definitions: [],
      transcriptSegments: [],
      studyGuides: [{ id: 'guide-new' }],
      quizzes: [{ id: 'quiz-new' }],
      conceptMaps: [{ id: 'map-new' }],
    });
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/lectures/l1`);
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({
        status: 'Ready',
        studyGuideId: 'guide-new',
        quizId: 'quiz-new',
        conceptMapId: 'map-new',
      });
      const call = state.calls.find((c) => c.model === 'lecture' && c.method === 'findFirst');
      expect(call?.args[0]).toMatchObject({
        include: {
          studyGuides: { orderBy: { createdAt: 'desc' }, take: 1 },
          quizzes: { orderBy: { createdAt: 'desc' }, take: 1 },
          conceptMaps: { orderBy: { updatedAt: 'desc' }, take: 1 },
        },
      });
    } finally {
      await server.close();
    }
  });
});
