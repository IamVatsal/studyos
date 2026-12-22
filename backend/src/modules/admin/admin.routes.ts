import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import {
  AuditLogStatus,
  SubscriptionTier,
  SystemNotificationType,
  TargetAudience,
  UserNotificationType,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { prisma } from '../../config/db.js';
import { env } from '../../config/env.js';
import {
  ALLOWED_GEMINI_MODELS,
  decrementUserStorageSafely,
  getActiveSystemConfig,
} from '../../lib/activity.js';

export const adminRouter = Router();
const uploadDir = path.resolve(env.UPLOAD_DIR ?? path.resolve(process.cwd(), 'uploads'));

function formatFileSize(bytes: bigint): string {
  const num = Number(bytes);
  if (num <= 0) return '0 KB';
  if (num < 1024 * 1024) return `${Math.max(1, Math.round(num / 1024))} KB`;
  return `${(num / (1024 * 1024)).toFixed(1)} MB`;
}

async function unlinkIfInsideUploadDir(filePath: string | null | undefined) {
  if (!filePath) return;
  const resolved = path.resolve(filePath);
  const rel = path.relative(uploadDir, resolved);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return;
  try {
    await fs.promises.unlink(resolved);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT') {
      console.warn('[Admin Material Delete File Failed]', resolved, err);
    }
  }
}

const updateStatusSchema = z.object({
  status: z.nativeEnum(UserStatus),
});

const updateTierSchema = z.object({
  tier: z.nativeEnum(SubscriptionTier),
});

const updateConfigSchema = z.object({
  aiModel: z.enum(ALLOWED_GEMINI_MODELS).optional(),
  ragEnabled: z.boolean().optional(),
  maxUploadMB: z.number().int().min(64).max(10240).optional(),
});

const broadcastSchema = z.object({
  title: z.string().min(1).max(160),
  message: z.string().min(1).max(2000),
  type: z.nativeEnum(SystemNotificationType).default(SystemNotificationType.System),
  targetAudience: z.nativeEnum(TargetAudience).default(TargetAudience.All),
});

async function writeAuditLog(actorId: string, action: string, target: string, status: AuditLogStatus = AuditLogStatus.Success) {
  await prisma.adminAuditLog.create({
    data: { actorId, action, target, status },
  });
}

adminRouter.get('/overview', async (_req, res, next) => {
  try {
    const [totalStudents, activeUsers, paidStudents, totalLectures, totalAiMessages, config] = await Promise.all([
      prisma.user.count({ where: { role: UserRole.Student } }),
      prisma.user.count({ where: { status: UserStatus.Active } }),
      prisma.user.count({ where: { role: UserRole.Student, tier: { not: SubscriptionTier.Free } } }),
      prisma.lecture.count(),
      prisma.chatMessage.count({ where: { sender: 'ai' } }),
      getActiveSystemConfig(),
    ]);

    res.json({
      kpis: {
        totalStudents,
        activeUsers,
        paidSubscriptions: paidStudents,
        totalMaterials: totalLectures,
        totalAiQueries: totalAiMessages,
        aiModel: config.aiModel,
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/users', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const users = await prisma.user.findMany({
      where: q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
            ],
          }
        : undefined,
      include: { _count: { select: { lectures: true } } },
      orderBy: { createdAt: 'desc' },
    });

    res.json(
      users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        tier: u.tier,
        status: u.status,
        joinedDate: u.createdAt.toISOString().split('T')[0],
        storageUsedGB: Number((Number(u.storageUsedBytes) / 1024 ** 3).toFixed(2)),
        lecturesCount: u._count.lectures,
      }))
    );
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/users/:id/status', async (req, res, next) => {
  try {
    const { status } = updateStatusSchema.parse(req.body);
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (target.role === UserRole.Admin) {
      res.status(400).json({ error: 'Cannot change status of an Admin account.' });
      return;
    }

    const updated = await prisma.user.update({
      where: { id: target.id },
      data: { status },
    });

    await writeAuditLog(req.user!.id, `Set User Status: ${status}`, target.email);
    res.json({ id: updated.id, status: updated.status });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/users/:id/tier', async (req, res, next) => {
  try {
    const { tier } = updateTierSchema.parse(req.body);
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const updated = await prisma.user.update({
      where: { id: target.id },
      data: { tier },
    });

    await writeAuditLog(req.user!.id, `Changed Tier: ${tier}`, target.email);
    res.json({ id: updated.id, tier: updated.tier });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/materials', async (_req, res, next) => {
  try {
    const lectures = await prisma.lecture.findMany({
      include: {
        user: { select: { name: true, email: true } },
        subject: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(
      lectures.map((lec) => ({
        id: lec.id,
        title: lec.title,
        owner: lec.user.name,
        ownerEmail: lec.user.email,
        subject: lec.subject.name,
        size: formatFileSize(lec.fileSizeBytes),
        status: lec.status === 'Ready' ? 'AI Ready' : lec.status,
      }))
    );
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/materials/:id', async (req, res, next) => {
  try {
    const lecture = await prisma.lecture.findUnique({ where: { id: req.params.id } });
    if (!lecture) {
      res.status(404).json({ error: 'Material not found' });
      return;
    }

    await prisma.lecture.delete({ where: { id: lecture.id } });
    await decrementUserStorageSafely(lecture.userId, lecture.fileSizeBytes);
    await unlinkIfInsideUploadDir(lecture.fileUrl);

    await writeAuditLog(req.user!.id, 'Deleted Study Material', lecture.title, AuditLogStatus.Warning);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/config', async (_req, res, next) => {
  try {
    const config = await getActiveSystemConfig();
    res.json(config);
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/config', async (req, res, next) => {
  try {
    const body = updateConfigSchema.parse(req.body);
    const updated = await prisma.systemConfig.upsert({
      where: { id: 1 },
      update: { ...body, updatedById: req.user!.id },
      create: { id: 1, ...body, updatedById: req.user!.id },
    });

    await writeAuditLog(req.user!.id, 'Updated AI & System Config', `model=${updated.aiModel}, rag=${updated.ragEnabled}`);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/notifications/broadcast', async (req, res, next) => {
  try {
    const body = broadcastSchema.parse(req.body);

    const sysNotif = await prisma.systemNotification.create({
      data: {
        title: body.title,
        message: body.message,
        type: body.type,
        targetAudience: body.targetAudience,
        sentById: req.user!.id,
      },
    });

    const recipients = await prisma.user.findMany({
      where:
        body.targetAudience === TargetAudience.All
          ? { status: UserStatus.Active }
          : { status: UserStatus.Active, tier: body.targetAudience as unknown as SubscriptionTier },
      select: { id: true },
    });

    if (recipients.length > 0) {
      const userType =
        body.type === SystemNotificationType.Alert ? UserNotificationType.warning : UserNotificationType.info;

      await prisma.userNotification.createMany({
        data: recipients.map((u) => ({
          userId: u.id,
          systemNotificationId: sysNotif.id,
          title: body.title,
          message: body.message,
          type: userType,
        })),
      });
    }

    await writeAuditLog(req.user!.id, `Broadcast Notification (${body.targetAudience})`, body.title);
    res.status(201).json({
      id: sysNotif.id,
      title: sysNotif.title,
      message: sysNotif.message,
      type: sysNotif.type,
      targetAudience: sysNotif.targetAudience,
      sentAt: sysNotif.sentAt.toISOString(),
      recipientsCount: recipients.length,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/audit-logs', async (_req, res, next) => {
  try {
    const logs = await prisma.adminAuditLog.findMany({
      include: { actor: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    res.json(
      logs.map((log) => ({
        id: log.id,
        action: log.action,
        actor: log.actor?.name ?? 'System',
        target: log.target,
        timestamp: log.createdAt.toISOString(),
        status: log.status,
      }))
    );
  } catch (err) {
    next(err);
  }
});
