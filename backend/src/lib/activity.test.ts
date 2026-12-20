import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaState } from '../../tests/mocks.js';

vi.mock('../config/db.js', async () => {
  const { createPrismaState } = await import('../../tests/mocks.js');
  const state = createPrismaState();
  return { prisma: state.prisma, __state: state };
});

import { __state } from '../config/db.js';
import { getActiveSystemConfig, logRecentActivity, recordStudyActivity } from './activity.js';

const state = __state as unknown as PrismaState;
const USER_ID = '11111111-1111-4111-8111-111111111111';

beforeEach(() => {
  state.calls.length = 0;
});

describe('activity helpers', () => {
  it('upserts today\'s study activity with zero defaults for omitted counters', async () => {
    await recordStudyActivity(USER_ID, { lecturesUploaded: 2, questionsAsked: 1 });

    const call = state.calls[0];
    expect(call).toMatchObject({ model: 'studyActivity', method: 'upsert' });
    const args = call?.args[0] as {
      where: { userId_activityDate: { userId: string; activityDate: Date } };
      update: Record<string, unknown>;
      create: Record<string, unknown>;
    };
    expect(args.where.userId_activityDate.userId).toBe(USER_ID);
    expect(args.where.userId_activityDate.activityDate.toISOString()).toMatch(/T00:00:00\.000Z$/);
    expect(args.update).toMatchObject({
      lecturesUploaded: { increment: 2 },
      questionsAsked: { increment: 1 },
      studyMinutes: { increment: 0 },
      quizzesCompleted: { increment: 0 },
    });
    expect(args.create).toMatchObject({ userId: USER_ID, lecturesUploaded: 2, studyMinutes: 0 });
  });

  it('logs recent activity for the current user', async () => {
    await logRecentActivity({
      userId: USER_ID,
      type: 'upload' as never,
      title: 'Uploaded lecture',
      detail: 'OS • Dr. Aris',
      status: 'Processing',
    });
    expect(state.calls[0]?.args[0]).toEqual({
      data: {
        userId: USER_ID,
        type: 'upload',
        title: 'Uploaded lecture',
        detail: 'OS • Dr. Aris',
        status: 'Processing',
      },
    });
  });

  it('creates the singleton system config with documented defaults', async () => {
    await getActiveSystemConfig();
    expect(state.calls[0]).toEqual({
      model: 'systemConfig',
      method: 'upsert',
      args: [
        {
          where: { id: 1 },
          update: {},
          create: {
            id: 1,
            aiModel: 'gemini-3.8-flash',
            ragEnabled: true,
            maxUploadMB: 2048,
          },
        },
      ],
    });
  });
});
