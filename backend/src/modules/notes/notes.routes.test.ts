import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestApp, listen, TEST_USER } from '../../../tests/http.js';
import type { PrismaState } from '../../../tests/mocks.js';

const ai = vi.hoisted(() => ({
  calls: [] as Array<{ method: string; args: unknown[] }>,
  synthesizeNotes: async (payload: unknown) => {
    ai.calls.push({ method: 'synthesizeNotes', args: [payload] });
    return {
      title: 'Compiled notes',
      summary: 'A clean summary',
      highlights: ['Point one', 'Point two'],
      terms: [{ term: 'Vector', definition: 'A numeric array' }],
    };
  },
}));

vi.mock('../../config/db.js', async () => {
  const { createPrismaState } = await import('../../../tests/mocks.js');
  const state = createPrismaState();
  return { prisma: state.prisma, __state: state };
});

vi.mock('../../clients/aiApiClient.js', () => ({ aiApiClient: ai }));

vi.mock('../../lib/activity.js', () => ({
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
import { notesRouter } from './notes.routes.js';

const state = __state as unknown as PrismaState;
const app = createTestApp([{ path: '/api/notes', router: notesRouter }]);

beforeEach(() => {
  state.calls.length = 0;
  state.overrides.note = {};
  ai.calls.length = 0;
});

describe('notes routes', () => {
  it('lists notes for the current user', async () => {
    state.overrides.note.findMany = async () => [{ id: 'n1', compiledTitle: 'Saved note' }];
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/notes`);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual([{ id: 'n1', compiledTitle: 'Saved note' }]);
      expect(state.calls[0]).toMatchObject({
        model: 'note',
        method: 'findMany',
        args: [{ where: { userId: TEST_USER.id } }],
      });
    } finally {
      await server.close();
    }
  });

  it('synthesizes through the AI gateway and persists the result', async () => {
    state.overrides.note.create = async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'n2',
      createdAt: new Date('2026-01-02T00:00:00.000Z'),
      ...data,
    });
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/notes/synthesize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawContent: 'rough lecture notes' }),
      });
      expect(res.status).toBe(201);
      expect(await res.json()).toMatchObject({
        id: 'n2',
        title: 'Compiled notes',
        highlights: ['Point one', 'Point two'],
        terms: [{ term: 'Vector', definition: 'A numeric array' }],
      });
      expect(ai.calls[0]?.args[0]).toEqual({
        raw_notes: 'rough lecture notes',
        model: 'gemini-test',
      });
      const createCall = state.calls.find((c) => c.method === 'create');
      expect((createCall?.args[0] as { data: Record<string, unknown> }).data).toMatchObject({
        userId: TEST_USER.id,
        subjectId: null,
        compiledTitle: 'Compiled notes',
      });
    } finally {
      await server.close();
    }
  });

  it('rejects too-short notes before calling the AI gateway', async () => {
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/notes/synthesize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawContent: 'tiny' }),
      });
      expect(res.status).toBe(400);
      expect(ai.calls).toHaveLength(0);
    } finally {
      await server.close();
    }
  });

  it('returns 404 when deleting a note the user does not own', async () => {
    state.overrides.note.deleteMany = async () => ({ count: 0 });
    const server = await listen(app);
    try {
      const missing = await fetch(`${server.url}/api/notes/missing`, { method: 'DELETE' });
      expect(missing.status).toBe(404);

      state.overrides.note.deleteMany = async () => ({ count: 1 });
      expect((await fetch(`${server.url}/api/notes/n1`, { method: 'DELETE' })).status).toBe(204);
    } finally {
      await server.close();
    }
  });
});
