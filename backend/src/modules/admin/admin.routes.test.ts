import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestApp, listen, TEST_USER } from '../../../tests/http.js';
import type { PrismaState } from '../../../tests/mocks.js';

vi.mock('../../config/db.js', async () => {
  const { createPrismaState } = await import('../../../tests/mocks.js');
  const state = createPrismaState();
  return { prisma: state.prisma, __state: state };
});

vi.mock('../../lib/activity.js', () => ({
  ALLOWED_GEMINI_MODELS: [
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.1-pro-preview',
    'gemini-2.5-flash',
  ],
  decrementUserStorageSafely: async () => undefined,
  getActiveSystemConfig: async () => ({
    id: 1,
    aiModel: 'gemini-test',
    ragEnabled: true,
    maxUploadMB: 2048,
  }),
  logRecentActivity: async () => undefined,
  recordStudyActivity: async () => undefined,
}));

import { __state } from '../../config/db.js';
import { adminRouter } from './admin.routes.js';

const state = __state as unknown as PrismaState;
const admin = { ...TEST_USER, role: 'Admin' as const };
const app = createTestApp([{ path: '/api/admin', router: adminRouter }], admin);

beforeEach(() => {
  state.calls.length = 0;
  state.overrides.user = {};
  state.overrides.lecture = {};
  state.overrides.systemConfig = {};
  state.overrides.systemNotification = {};
  state.overrides.userNotification = {};
  state.overrides.adminAuditLog = {};
});

describe('admin routes', () => {
  it('reports platform KPIs', async () => {
    let count = 0;
    state.overrides.user.count = async () => [10, 8, 3][count++] ?? 0;
    state.overrides.lecture.count = async () => 42;
    state.overrides.chatMessage = { count: async () => 17 };
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/admin/overview`);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({
        kpis: {
          totalStudents: 10,
          activeUsers: 8,
          paidSubscriptions: 3,
          totalMaterials: 42,
          totalAiQueries: 17,
          aiModel: 'gemini-test',
        },
      });
    } finally {
      await server.close();
    }
  });

  it('refuses to suspend an Admin and audits successful status/tier changes', async () => {
    state.overrides.user.findUnique = async () => ({
      id: 'u2',
      email: 'admin2@studyos.edu',
      role: 'Admin',
    });
    const server = await listen(app);
    try {
      const forbidden = await fetch(`${server.url}/api/admin/users/u2/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Suspended' }),
      });
      expect(forbidden.status).toBe(400);
      expect((await forbidden.json()).error).toBe('Cannot change status of an Admin account.');

      state.overrides.user.findUnique = async () => ({
        id: 'u3',
        email: 'student@studyos.edu',
        role: 'Student',
      });
      state.overrides.user.update = async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'u3',
        ...data,
      });
      const statusRes = await fetch(`${server.url}/api/admin/users/u3/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Suspended' }),
      });
      expect(statusRes.status).toBe(200);
      expect(await statusRes.json()).toEqual({ id: 'u3', status: 'Suspended' });

      const tierRes = await fetch(`${server.url}/api/admin/users/u3/tier`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier: 'Enterprise' }),
      });
      expect(tierRes.status).toBe(200);

      const auditLogs = state.calls.filter((c) => c.model === 'adminAuditLog' && c.method === 'create');
      expect(auditLogs).toHaveLength(2);
      expect(auditLogs[0]?.args[0]).toMatchObject({
        data: { actorId: admin.id, action: 'Set User Status: Suspended' },
      });
    } finally {
      await server.close();
    }
  });

  it('validates config updates and audits changes', async () => {
    state.overrides.systemConfig.upsert = async ({ create }: { create: Record<string, unknown> }) => ({
      id: 1,
      ...create,
    });
    const server = await listen(app);
    try {
      const invalid = await fetch(`${server.url}/api/admin/config`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxUploadMB: 8 }),
      });
      expect(invalid.status).toBe(400);

      const invalidModel = await fetch(`${server.url}/api/admin/config`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aiModel: 'not-a-valid-model' }),
      });
      expect(invalidModel.status).toBe(400);

      const res = await fetch(`${server.url}/api/admin/config`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aiModel: 'gemini-3.8-flash', ragEnabled: false }),
      });
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ aiModel: 'gemini-3.8-flash', ragEnabled: false });
      expect(
        state.calls.find((c) => c.model === 'adminAuditLog' && c.method === 'create')?.args[0],
      ).toMatchObject({
        data: { actorId: admin.id, action: 'Updated AI & System Config' },
      });
    } finally {
      await server.close();
    }
  });

  it('broadcasts to a targeted audience and records recipients', async () => {
    state.overrides.systemNotification.create = async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'sn1',
      sentAt: new Date('2026-01-05T00:00:00.000Z'),
      ...data,
    });
    state.overrides.user.findMany = async () => [{ id: 'u1' }, { id: 'u2' }];
    state.overrides.userNotification.createMany = async () => ({ count: 2 });
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/admin/notifications/broadcast`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Maintenance', message: 'Back at 9 PM', targetAudience: 'Pro' }),
      });
      expect(res.status).toBe(201);
      expect(await res.json()).toMatchObject({
        id: 'sn1',
        type: 'System',
        targetAudience: 'Pro',
        recipientsCount: 2,
      });
      expect(state.calls.find((c) => c.method === 'findMany')?.args[0]).toEqual({
        where: { status: 'Active', tier: 'Pro' },
        select: { id: true },
      });
      expect(state.calls.find((c) => c.method === 'createMany')?.args[0]).toMatchObject({
        data: [{ userId: 'u1', type: 'info' }, { userId: 'u2', type: 'info' }],
      });
    } finally {
      await server.close();
    }
  });
});
