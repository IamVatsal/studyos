import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { SubscriptionTier, UserRole, UserStatus } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestApp, listen } from '../../../tests/http.js';
import type { PrismaState } from '../../../tests/mocks.js';

const SECRET = 'test-jwt-secret-123456';
const USER_ID = '11111111-1111-4111-8111-111111111111';

vi.mock('../../config/env.js', () => ({
  env: { JWT_SECRET: 'test-jwt-secret-123456', JWT_EXPIRES_IN: '7d' },
}));

vi.mock('../../config/db.js', async () => {
  const { createPrismaState } = await import('../../../tests/mocks.js');
  const state = createPrismaState();
  return { prisma: state.prisma, __state: state };
});

import { __state } from '../../config/db.js';
import { authRouter } from './auth.routes.js';

const state = __state as unknown as PrismaState;
const passwordHash = bcrypt.hashSync('student123', 4);

function userRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: USER_ID,
    name: 'Vatsal Patel',
    email: 'vatsal@university.edu',
    passwordHash,
    role: UserRole.Student,
    tier: SubscriptionTier.Pro,
    status: UserStatus.Active,
    storageUsedBytes: BigInt(0),
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    _count: { lectures: 2 },
    settings: { emailNotifications: true },
    ...overrides,
  };
}

beforeEach(() => {
  state.calls.length = 0;
  state.overrides.user = {};
});

describe('auth routes', () => {
  it('validates registration input', async () => {
    const server = await listen(createTestApp([{ path: '/api/auth', router: authRouter }]));
    try {
      const res = await fetch(`${server.url}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'A', email: 'not-an-email', password: '123' }),
      });
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe('Validation error');
      expect(state.calls).toHaveLength(0);
    } finally {
      await server.close();
    }
  });

  it('registers a Student, hashes the password and returns a signed token', async () => {
    state.overrides.user.create = async ({ data }: { data: Record<string, unknown> }) =>
      userRecord({ ...data, tier: data.tier });
    const server = await listen(createTestApp([{ path: '/api/auth', router: authRouter }]));
    try {
      const res = await fetch(`${server.url}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'New Student',
          email: 'NEW@University.edu',
          password: 'student123',
          tier: 'Enterprise',
        }),
      });
      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.user.role).toBe(UserRole.Student);
      expect(body.user.joinedDate).toBe('2026-01-01');
      expect(body.user.lecturesCount).toBe(2);
      expect(jwt.verify(body.token, SECRET)).toMatchObject({
        userId: USER_ID,
        role: UserRole.Student,
      });

      const createCall = state.calls.find((call) => call.method === 'create');
      const data = createCall?.args[0] as { data: Record<string, any> };
      expect(data.data).toMatchObject({
        email: 'new@university.edu',
        role: UserRole.Student,
        tier: SubscriptionTier.Free,
      });
      expect(bcrypt.compareSync('student123', data.data.passwordHash)).toBe(true);
    } finally {
      await server.close();
    }
  });

  it('rejects duplicate email registration with 409', async () => {
    state.overrides.user.findUnique = async () => userRecord();
    const server = await listen(createTestApp([{ path: '/api/auth', router: authRouter }]));
    try {
      const res = await fetch(`${server.url}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'New Student', email: 'vatsal@university.edu', password: 'student123' }),
      });
      expect(res.status).toBe(409);
    } finally {
      await server.close();
    }
  });

  it('rejects wrong credentials, role mismatch and suspended users on login', async () => {
    const server = await listen(createTestApp([{ path: '/api/auth', router: authRouter }]));
    const login = (body: unknown) =>
      fetch(`${server.url}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    try {
      state.overrides.user.findUnique = async () => null;
      expect((await login({ email: 'x@y.zz', password: 'student123' })).status).toBe(401);

      state.overrides.user.findUnique = async () => userRecord();
      expect((await login({ email: 'vatsal@university.edu', password: 'wrong' })).status).toBe(401);

      const roleMismatch = await login({
        email: 'vatsal@university.edu',
        password: 'student123',
        role: 'Admin',
      });
      expect(roleMismatch.status).toBe(401);
      expect((await roleMismatch.json()).error).toBe('Invalid credentials for the selected role.');

      state.overrides.user.findUnique = async () => userRecord({ status: UserStatus.Suspended });
      expect((await login({ email: 'vatsal@university.edu', password: 'student123' })).status).toBe(403);
    } finally {
      await server.close();
    }
  });

  it('logs in a valid user and returns settings from /me', async () => {
    state.overrides.user.findUnique = async () => userRecord();
    const server = await listen(createTestApp([{ path: '/api/auth', router: authRouter }]));
    try {
      const loginRes = await fetch(`${server.url}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'vatsal@university.edu', password: 'student123' }),
      });
      expect(loginRes.status).toBe(200);
      const { token } = await loginRes.json();

      const meRes = await fetch(`${server.url}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(meRes.status).toBe(200);
      expect(await meRes.json()).toMatchObject({
        user: { email: 'vatsal@university.edu', storageUsedGB: 0 },
        settings: { emailNotifications: true },
      });
    } finally {
      await server.close();
    }
  });
});
