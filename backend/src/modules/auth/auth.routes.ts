import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { SubscriptionTier, UserRole, UserStatus } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { env } from '../../config/env.js';
import { TIER_QUOTA_GB } from '../../lib/activity.js';
import { requireAuth } from '../../middleware/auth.js';

export const authRouter = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  password: z.string().min(6).max(128),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  role: z.nativeEnum(UserRole).optional(),
});

function formatUserResponse(user: {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  tier: SubscriptionTier;
  status: UserStatus;
  storageUsedBytes: bigint;
  createdAt: Date;
  _count?: { lectures: number };
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    tier: user.tier,
    status: user.status,
    joinedDate: user.createdAt.toISOString().split('T')[0],
    storageUsedGB: Number((Number(user.storageUsedBytes) / 1024 ** 3).toFixed(2)),
    storageLimitGB: TIER_QUOTA_GB[user.tier],
    lecturesCount: user._count?.lectures ?? 0,
  };
}

function signToken(userId: string, role: UserRole) {
  return jwt.sign({ userId, role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

// Public registration is locked to Student role
authRouter.post('/register', async (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body);
    const email = body.email.toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(body.password, 10);
    const user = await prisma.user.create({
      data: {
        name: body.name,
        email,
        passwordHash,
        role: UserRole.Student,
        tier: SubscriptionTier.Free,
        settings: { create: {} },
      },
      include: { _count: { select: { lectures: true } } },
    });

    const token = signToken(user.id, user.role);
    res.status(201).json({ token, user: formatUserResponse(user) });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const email = body.email.toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email },
      include: { _count: { select: { lectures: true } } },
    });

    if (!user || (body.role && user.role !== body.role)) {
      res.status(401).json({ error: 'Invalid credentials for the selected role.' });
      return;
    }

    if (user.status === UserStatus.Suspended) {
      res.status(403).json({ error: 'This account has been suspended by an Administrator.' });
      return;
    }

    const valid = await bcrypt.compare(body.password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const token = signToken(user.id, user.role);
    res.json({ token, user: formatUserResponse(user) });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { settings: true, _count: { select: { lectures: true } } },
    });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json({ user: formatUserResponse(user), settings: user.settings });
  } catch (err) {
    next(err);
  }
});
