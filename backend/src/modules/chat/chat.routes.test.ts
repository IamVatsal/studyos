import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestApp, listen, TEST_USER } from '../../../tests/http.js';
import type { PrismaState } from '../../../tests/mocks.js';

const ai = vi.hoisted(() => ({
  calls: [] as Array<{ method: string; args: unknown[] }>,
  chatRespond: async (payload: unknown) => {
    ai.calls.push({ method: 'chatRespond', args: [payload] });
    return { reply: 'Grounded answer', citations: ['Lecture @ 12:30'] };
  },
}));

const activity = vi.hoisted(() => ({
  getActiveSystemConfig: async () => ({
    aiModel: 'gemini-test',
    ragEnabled: true,
    maxUploadMB: 2048,
  }),
  logRecentActivity: async () => undefined,
  recordStudyActivity: async () => undefined,
}));

vi.mock('../../config/db.js', async () => {
  const { createPrismaState } = await import('../../../tests/mocks.js');
  const state = createPrismaState();
  return { prisma: state.prisma, __state: state };
});
vi.mock('../../clients/aiApiClient.js', () => ({ aiApiClient: ai }));
vi.mock('../../lib/activity.js', () => activity);

import { __state } from '../../config/db.js';
import { chatRouter } from './chat.routes.js';

const state = __state as unknown as PrismaState;
const ADMIN_USER = { ...TEST_USER, role: 'Admin' as const };
const app = createTestApp([{ path: '/api/chat', router: chatRouter }], ADMIN_USER);

beforeEach(() => {
  state.calls.length = 0;
  state.overrides.chatThread = {};
  state.overrides.chatMessage = {};
  state.overrides.userSettings = {};
  ai.calls.length = 0;
});

describe('chat routes', () => {
  it('creates a thread and validates its lecture id', async () => {
    state.overrides.chatThread.create = async ({ data }: { data: Record<string, unknown> }) => ({
      id: 't1',
      ...data,
    });
    const server = await listen(app);
    try {
      const invalid = await fetch(`${server.url}/api/chat/threads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lectureId: 'not-a-uuid' }),
      });
      expect(invalid.status).toBe(400);

      const res = await fetch(`${server.url}/api/chat/threads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Study chat' }),
      });
      expect(res.status).toBe(201);
      expect(await res.json()).toMatchObject({
        id: 't1',
        title: 'Study chat',
        lectureId: null,
        userId: ADMIN_USER.id,
      });
    } finally {
      await server.close();
    }
  });

  it('sends history and settings to the AI gateway and persists both messages', async () => {
    state.overrides.chatThread.findFirst = async () => ({
      id: 't1',
      lectureId: 'l1',
      messages: [
        { sender: 'ai', text: 'Earlier answer' },
        { sender: 'user', text: 'Earlier question' },
      ],
    });
    state.overrides.chatMessage.create = async ({ data }: { data: Record<string, unknown> }) => ({
      id: `m-${String(data.sender)}`,
      createdAt: new Date('2026-01-04T12:30:00.000Z'),
      ...data,
    });
    state.overrides.chatThread.update = async () => ({ id: 't1' });
    state.overrides.userSettings.findUnique = async () => ({ aiCreativity: 'elaborate' });

    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/chat/threads/t1/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'Explain backprop' }),
      });
      expect(res.status).toBe(201);
      expect(await res.json()).toMatchObject({
        userMsg: { text: 'Explain backprop' },
        aiMsg: { text: 'Grounded answer', citations: ['Lecture @ 12:30'] },
      });
      expect(ai.calls[0]?.args[0]).toEqual({
        user_id: ADMIN_USER.id,
        lecture_id: 'l1',
        history: [
          { sender: 'user', text: 'Earlier question' },
          { sender: 'ai', text: 'Earlier answer' },
        ],
        message: 'Explain backprop',
        ai_creativity: 'elaborate',
        rag_enabled: true,
        model: 'gemini-test',
      });
      expect(state.calls.filter((c) => c.model === 'chatMessage' && c.method === 'create')).toHaveLength(2);
    } finally {
      await server.close();
    }
  });

  it('does not persist a user message when AI response fails', async () => {
    state.overrides.chatThread.findFirst = async () => ({
      id: 't1',
      lectureId: 'l1',
      messages: [],
    });
    state.overrides.userSettings.findUnique = async () => ({ aiCreativity: 'concise' });
    const orig = ai.chatRespond;
    ai.chatRespond = async () => {
      throw new Error('Gemini down');
    };
    const server = await listen(app);
    try {
      const res = await fetch(`${server.url}/api/chat/threads/t1/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'Hello' }),
      });
      expect(res.status).toBe(500);
      expect(state.calls.filter((c) => c.model === 'chatMessage' && c.method === 'create')).toHaveLength(0);
    } finally {
      ai.chatRespond = orig;
      await server.close();
    }
  });

  it('handles missing threads and empty messages', async () => {
    state.overrides.chatThread.findFirst = async () => null;
    state.overrides.chatThread.deleteMany = async () => ({ count: 0 });
    const server = await listen(app);
    try {
      const empty = await fetch(`${server.url}/api/chat/threads/t1/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: '' }),
      });
      expect(empty.status).toBe(400);

      const missing = await fetch(`${server.url}/api/chat/threads/t1/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'hello' }),
      });
      expect(missing.status).toBe(404);

      expect((await fetch(`${server.url}/api/chat/threads/t1`, { method: 'DELETE' })).status).toBe(404);
    } finally {
      await server.close();
    }
  });
});
