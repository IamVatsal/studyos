import express from 'express';
import jwt from 'jsonwebtoken';
import { UserRole, UserStatus } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaState } from '../../tests/mocks.js';
import { listen } from '../../tests/http.js';

vi.mock('../config/env.js', () => ({
  env: { JWT_SECRET: 'test-jwt-secret-123456', JWT_EXPIRES_IN: '7d' },
}));

vi.mock('../config/db.js', async () => {
  const { createPrismaState } = await import('../../tests/mocks.js');
  const state = createPrismaState();
  return { prisma: state.prisma, __state: state };
});

import { __state } from '../config/db.js';
import { requireAuth, requireRole } from './auth.js';

const state = __state as unknown as PrismaState;
const USER_ID = '11111111-1111-4111-8111-111111111111';

function token(role: UserRole = UserRole.Student, userId = USER_ID) {
  return jwt.sign({ userId, role }, 'test-jwt-secret-123456');
}

function app() {
  const instance = express();
  instance.use(express.json());
  instance.get('/protected', requireAuth, (req, res) => res.json({ user: req.user }));
  instance.get(
    '/admin',
    requireAuth,
    requireRole(UserRole.Admin),
    (_req, res) => res.json({ ok: true }),
  );
  return instance;
}

beforeEach(() => {
  state.calls.length = 0;
  state.overrides.user = {};
});

describe('auth middleware', () => {
  it('rejects missing and malformed Bearer tokens', async () => {
    const server = await listen(app());
    try {
      expect((await fetch(`${server.url}/protected`)).status).toBe(401);
      const bad = await fetch(`${server.url}/protected`, {
        headers: { Authorization: 'Bearer not-a-jwt' },
      });
      expect(bad.status).toBe(401);
      expect(await bad.json()).toEqual({ error: 'Invalid or expired token' });
    } finally {
      await server.close();
    }
  });

  it('rejects a valid token for a deleted user', async () => {
    state.overrides.user.findUnique = async () => null;
    const server = await listen(app());
    try {
      const res = await fetch(`${server.url}/protected`, {
        headers: { Authorization: `Bearer ${token()}` },
      });
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: 'User not found' });
    } finally {
      await server.close();
    }
  });

  it('blocks suspended accounts with 403', async () => {
    state.overrides.user.findUnique = async () => ({
      id: USER_ID,
      role: UserRole.Student,
      email: 'suspended@test.local',
      tier: 'Free',
      status: UserStatus.Suspended,
    });
    const server = await listen(app());
    try {
      const res = await fetch(`${server.url}/protected`, {
        headers: { Authorization: `Bearer ${token()}` },
      });
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({
        error: 'Account has been suspended by an Administrator.',
      });
    } finally {
      await server.close();
    }
  });

  it('populates req.user and enforces Admin-only routes', async () => {
    state.overrides.user.findUnique = async () => ({
      id: USER_ID,
      role: UserRole.Student,
      email: 'student@test.local',
      tier: 'Pro',
      status: UserStatus.Active,
    });
    const server = await listen(app());
    try {
      const headers = { Authorization: `Bearer ${token()}` };
      const protectedRes = await fetch(`${server.url}/protected`, { headers });
      expect(protectedRes.status).toBe(200);
      expect((await protectedRes.json()).user).toEqual({
        id: USER_ID,
        role: UserRole.Student,
        email: 'student@test.local',
        tier: 'Pro',
      });

      expect((await fetch(`${server.url}/admin`, { headers })).status).toBe(403);

      state.overrides.user.findUnique = async () => ({
        id: USER_ID,
        role: UserRole.Admin,
        email: 'admin@test.local',
        tier: 'Enterprise',
        status: UserStatus.Active,
      });
      const adminRes = await fetch(`${server.url}/admin`, {
        headers: { Authorization: `Bearer ${token(UserRole.Admin)}` },
      });
      expect(adminRes.status).toBe(200);
    } finally {
      await server.close();
    }
  });
});
