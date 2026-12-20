import { Router } from 'express';
import { z } from 'zod';
import { AiCreativity, SubscriptionTier } from '@prisma/client';
import { prisma } from '../../config/db.js';

export const usersRouter = Router();

const updateProfileSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  email: z.string().email().optional(),
  tier: z.nativeEnum(SubscriptionTier).optional(),
});

const updateSettingsSchema = z.object({
  emailNotifications: z.boolean().optional(),
  weeklyReport: z.boolean().optional(),
  aiCreativity: z.nativeEnum(AiCreativity).optional(),
});

const TIER_QUOTA_GB: Record<SubscriptionTier, number> = {
  Free: 15,
  Pro: 100,
  Enterprise: 1000,
};

usersRouter.get('/me', async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { settings: true, _count: { select: { lectures: true } } },
    });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const storageUsedGB = Number((Number(user.storageUsedBytes) / 1024 ** 3).toFixed(2));
    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      tier: user.tier,
      status: user.status,
      joinedDate: user.createdAt.toISOString().split('T')[0],
      storageUsedGB,
      storageLimitGB: TIER_QUOTA_GB[user.tier],
      lecturesCount: user._count.lectures,
      settings: user.settings,
    });
  } catch (err) {
    next(err);
  }
});

usersRouter.patch('/me', async (req, res, next) => {
  try {
    const body = updateProfileSchema.parse(req.body);

    if (body.email) {
      const normalized = body.email.toLowerCase();
      const taken = await prisma.user.findFirst({
        where: { email: normalized, NOT: { id: req.user!.id } },
      });
      if (taken) {
        res.status(409).json({ error: 'Email is already in use by another account.' });
        return;
      }
      body.email = normalized;
    }

    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data: body,
      include: { _count: { select: { lectures: true } } },
    });

    res.json({
      id: updated.id,
      name: updated.name,
      email: updated.email,
      role: updated.role,
      tier: updated.tier,
      status: updated.status,
      joinedDate: updated.createdAt.toISOString().split('T')[0],
      storageUsedGB: Number((Number(updated.storageUsedBytes) / 1024 ** 3).toFixed(2)),
      lecturesCount: updated._count.lectures,
    });
  } catch (err) {
    next(err);
  }
});

usersRouter.patch('/me/settings', async (req, res, next) => {
  try {
    const body = updateSettingsSchema.parse(req.body);
    const settings = await prisma.userSettings.upsert({
      where: { userId: req.user!.id },
      update: body,
      create: { userId: req.user!.id, ...body },
    });
    res.json(settings);
  } catch (err) {
    next(err);
  }
});
