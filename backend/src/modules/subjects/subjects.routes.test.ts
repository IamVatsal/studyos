import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestApp, listen, TEST_USER } from '../../../tests/http.js';
import type { PrismaState } from '../../../tests/mocks.js';

vi.mock('../../config/db.js', async () => {
  const { createPrismaState } = await import('../../../tests/mocks.js');
  const state = createPrismaState();
  return { prisma: state.prisma, __state: state };
});

import { __state } from '../../config/db.js';
import { subjectsRouter } from './subjects.routes.js';

const state = __state as unknown as PrismaState;
const app = createTestApp([{ path: '/api/subjects', router: subjectsRouter }]);

beforeEach(() => {
  state.calls.length = 0;
  state.overrides.subject = {};
});

describe('subjects routes', () => {
  it('lists only the current user subjects with lecture counts', async () => {
    state.overrides.subject.findMany = async () => [
      { id: 's1', name: 'Operating Systems', color: 'purple', icon: 'Cpu', _count: { lectures: 3 } },
    ];
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/subjects`);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([
        { id: 's1', name: 'Operating Systems', color: 'purple', icon: 'Cpu', lectureCount: 3 },
      ]);
      expect(state.calls[0]).toMatchObject({
        model: 'subject',
        method: 'findMany',
        args: [{ where: { userId: TEST_USER.id } }],
      });
    } finally {
      await server.close();
    }
  });

  it('creates a subject with defaults and rejects empty names', async () => {
    state.overrides.subject.create = async ({ data }: { data: Record<string, unknown> }) => ({
      id: 's2',
      ...data,
    });
    const server = await listen(app);
    try {
      const create = await fetch(`${server.url}/api/subjects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Database Systems' }),
      });
      expect(create.status).toBe(201);
      expect(await create.json()).toEqual({
        id: 's2',
        name: 'Database Systems',
        color: 'indigo',
        icon: 'BookOpen',
        lectureCount: 0,
      });

      const invalid = await fetch(`${server.url}/api/subjects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '' }),
      });
      expect(invalid.status).toBe(400);
    } finally {
      await server.close();
    }
  });

  it('returns 404 for missing subjects on patch and delete', async () => {
    state.overrides.subject.findFirst = async () => null;
    state.overrides.subject.deleteMany = async () => ({ count: 0 });
    const server = await listen(app);
    try {
      const patch = await fetch(`${server.url}/api/subjects/missing`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Renamed' }),
      });
      expect(patch.status).toBe(404);

      const del = await fetch(`${server.url}/api/subjects/missing`, { method: 'DELETE' });
      expect(del.status).toBe(404);
    } finally {
      await server.close();
    }
  });

  it('updates and deletes an owned subject', async () => {
    state.overrides.subject.findFirst = async () => ({ id: 's1' });
    state.overrides.subject.update = async () => ({
      id: 's1',
      name: 'Renamed',
      color: 'blue',
      icon: 'Database',
      _count: { lectures: 2 },
    });
    state.overrides.subject.deleteMany = async () => ({ count: 1 });
    const server = await listen(app);
    try {
      const patch = await fetch(`${server.url}/api/subjects/s1`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Renamed' }),
      });
      expect(patch.status).toBe(200);
      expect(await patch.json()).toMatchObject({ name: 'Renamed', lectureCount: 2 });

      expect((await fetch(`${server.url}/api/subjects/s1`, { method: 'DELETE' })).status).toBe(204);
      expect(state.calls.find((c) => c.method === 'deleteMany')?.args[0]).toEqual({
        where: { id: 's1', userId: TEST_USER.id },
      });
    } finally {
      await server.close();
    }
  });
});
