import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestApp, listen, TEST_USER } from '../../tests/http.js';
import type { PrismaState } from '../../tests/mocks.js';

vi.mock('../config/db.js', async () => {
  const { createPrismaState } = await import('../../tests/mocks.js');
  const state = createPrismaState();
  return { prisma: state.prisma, __state: state };
});

import { __state } from '../config/db.js';
import { usersRouter } from './users/users.routes.js';
import { notificationsRouter } from './notifications/notifications.routes.js';
import { analyticsRouter } from './analytics/analytics.routes.js';

const state = __state as unknown as PrismaState;
const app = createTestApp([
  { path: '/api/users', router: usersRouter },
  { path: '/api/notifications', router: notificationsRouter },
  { path: '/api/analytics', router: analyticsRouter },
]);

beforeEach(() => {
  state.calls.length = 0;
  state.overrides.user = {};
  state.overrides.userSettings = {};
  state.overrides.userNotification = {};
  state.overrides.studyActivity = {};
  state.overrides.recentActivity = {};
  state.overrides.lecture = {};
  state.overrides.quizAttempt = {};
  state.overrides.studyGuide = {};
});

describe('user routes', () => {
  it('returns profile, quota and settings', async () => {
    state.overrides.user.findUnique = async () => ({
      id: TEST_USER.id,
      name: 'Vatsal Patel',
      email: 'vatsal@university.edu',
      role: 'Student',
      tier: 'Pro',
      status: 'Active',
      storageUsedBytes: BigInt(10 * 1024 ** 3),
      createdAt: new Date('2026-02-01T00:00:00.000Z'),
      _count: { lectures: 4 },
      settings: { aiCreativity: 'elaborate' },
    });
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/users/me`);
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({
        storageUsedGB: 10,
        storageLimitGB: 100,
        lecturesCount: 4,
        settings: { aiCreativity: 'elaborate' },
      });
    } finally {
      await server.close();
    }
  });

  it('normalizes email and rejects addresses used by other accounts', async () => {
    state.overrides.user.findFirst = async () => ({ id: 'someone-else' });
    const server = await listen(app);
    try {
      const taken = await fetch(`${server.url}/api/users/me`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'TAKEN@University.EDU' }),
      });
      expect(taken.status).toBe(409);

      state.overrides.user.findFirst = async () => null;
      state.overrides.user.update = async ({ data }: { data: Record<string, unknown> }) => ({
        id: TEST_USER.id,
        name: data.name,
        email: data.email,
        role: 'Student',
        tier: 'Free',
        status: 'Active',
        storageUsedBytes: BigInt(0),
        createdAt: new Date('2026-02-01T00:00:00.000Z'),
        _count: { lectures: 0 },
      });
      const ok = await fetch(`${server.url}/api/users/me`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'NEW@University.EDU' }),
      });
      expect(ok.status).toBe(200);
      expect((await ok.json()).email).toBe('new@university.edu');
    } finally {
      await server.close();
    }
  });

  it('upserts user settings', async () => {
    state.overrides.userSettings.upsert = async ({ create }: { create: Record<string, unknown> }) =>
      create;
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/users/me/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aiCreativity: 'interactive' }),
      });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({
        userId: TEST_USER.id,
        aiCreativity: 'interactive',
      });
    } finally {
      await server.close();
    }
  });
});

describe('notification routes', () => {
  it('maps notifications and marks one as read', async () => {
    state.overrides.userNotification.findMany = async () => [
      {
        id: 'n1',
        title: 'Welcome',
        message: 'Start studying',
        isRead: false,
        type: 'info',
        createdAt: new Date('2026-02-02T10:00:00.000Z'),
      },
    ];
    state.overrides.userNotification.updateMany = async () => ({ count: 1 });
    const server = await listen(app);
    try {
      const listRes = await fetch(`${server.url}/api/notifications`);
      expect(await listRes.json()).toEqual([
        {
          id: 'n1',
          title: 'Welcome',
          message: 'Start studying',
          read: false,
          type: 'info',
          timestamp: '2026-02-02T10:00:00.000Z',
        },
      ]);
      const readRes = await fetch(`${server.url}/api/notifications/n1/read`, { method: 'PATCH' });
      expect(readRes.status).toBe(200);
      expect(await readRes.json()).toEqual({ id: 'n1', read: true });
    } finally {
      await server.close();
    }
  });

  it('returns 404 when marking an unknown notification', async () => {
    state.overrides.userNotification.updateMany = async () => ({ count: 0 });
    const server = await listen(app);
    try {
      expect((await fetch(`${server.url}/api/notifications/missing/read`, { method: 'PATCH' })).status).toBe(
        404,
      );
    } finally {
      await server.close();
    }
  });
});

describe('analytics overview', () => {
  it('aggregates study minutes, quiz scores and counts', async () => {
    state.overrides.studyActivity.findMany = async () => [
      { id: 'a1', activityDate: new Date('2026-02-01'), studyMinutes: 90, questionsAsked: 3, lecturesUploaded: 1, quizzesCompleted: 1 },
      { id: 'a2', activityDate: new Date('2026-02-02'), studyMinutes: 30, questionsAsked: 2, lecturesUploaded: 0, quizzesCompleted: 0 },
    ];
    state.overrides.recentActivity.findMany = async () => [
      {
        id: 'r1',
        type: 'upload',
        title: 'Uploaded lecture',
        detail: 'OS',
        status: 'Ready',
        createdAt: new Date('2026-02-02T12:00:00.000Z'),
      },
    ];
    state.overrides.lecture.count = async () => 5;
    state.overrides.quizAttempt.findMany = async () => [{ score: 80 }, { score: 60 }];
    state.overrides.studyGuide.count = async () => 2;
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/analytics/overview`);
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({
        recent: [{ title: 'Uploaded lecture', timestamp: '2026-02-02T12:00:00.000Z' }],
        stats: {
          totalLectures: 5,
          totalStudyHours: 2,
          quizzesCompleted: 2,
          avgQuizScore: 70,
          studyGuidesCount: 2,
          questionsAsked: 5,
        },
      });
    } finally {
      await server.close();
    }
  });
});
