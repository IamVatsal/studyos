import { Router } from 'express';
import { z } from 'zod';
import { ChatSender, RecentActivityType } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { aiApiClient } from '../../clients/aiApiClient.js';
import { getActiveSystemConfig, logRecentActivity, recordStudyActivity } from '../../lib/activity.js';

export const chatRouter = Router();

const createThreadSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  lectureId: z.string().uuid().optional(),
});

const sendMessageSchema = z.object({
  text: z.string().min(1).max(4000),
});

chatRouter.get('/threads', async (req, res, next) => {
  try {
    const lectureId = typeof req.query.lectureId === 'string' ? req.query.lectureId : undefined;
    const threads = await prisma.chatThread.findMany({
      where: {
        userId: req.user!.id,
        ...(lectureId ? { lectureId } : {}),
      },
      orderBy: { updatedAt: 'desc' },
      include: { _count: { select: { messages: true } } },
    });

    res.json(threads);
  } catch (err) {
    next(err);
  }
});

chatRouter.post('/threads', async (req, res, next) => {
  try {
    const body = createThreadSchema.parse(req.body ?? {});
    if (body.lectureId) {
      const lecture = await prisma.lecture.findFirst({
        where: { id: body.lectureId, userId: req.user!.id },
        select: { id: true },
      });
      if (!lecture) {
        res.status(404).json({ error: 'Lecture not found' });
        return;
      }
    }
    const thread = await prisma.chatThread.create({
      data: {
        userId: req.user!.id,
        lectureId: body.lectureId ?? null,
        title: body.title ?? 'New Study Chat',
      },
    });
    res.status(201).json(thread);
  } catch (err) {
    next(err);
  }
});

chatRouter.get('/threads/:id/messages', async (req, res, next) => {
  try {
    const thread = await prisma.chatThread.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });

    if (!thread) {
      res.status(404).json({ error: 'Chat thread not found' });
      return;
    }

    res.json(
      thread.messages.map((m) => ({
        id: m.id,
        sender: m.sender,
        text: m.text,
        citations: m.citations,
        timestamp: m.createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }))
    );
  } catch (err) {
    next(err);
  }
});

chatRouter.post('/threads/:id/messages', async (req, res, next) => {
  try {
    const { text } = sendMessageSchema.parse(req.body);

    const thread = await prisma.chatThread.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
      include: {
        messages: { orderBy: { createdAt: 'desc' }, take: 10 },
      },
    });

    if (!thread) {
      res.status(404).json({ error: 'Chat thread not found' });
      return;
    }

    const [settings, config] = await Promise.all([
      prisma.userSettings.findUnique({ where: { userId: req.user!.id } }),
      getActiveSystemConfig(),
    ]);

    const history = [...thread.messages]
      .reverse()
      .map((m) => ({ sender: m.sender, text: m.text }));

    const aiRes = await aiApiClient.chatRespond({
      user_id: req.user!.id,
      lecture_id: thread.lectureId,
      history,
      message: text,
      ai_creativity: settings?.aiCreativity ?? 'concise',
      rag_enabled: config.ragEnabled,
      model: config.aiModel,
    });

    const { userMsg, aiMsg } = await prisma.$transaction(async (tx) => {
      const savedUser = await tx.chatMessage.create({
        data: { threadId: thread.id, sender: ChatSender.user, text },
      });
      const savedAi = await tx.chatMessage.create({
        data: {
          threadId: thread.id,
          sender: ChatSender.ai,
          text: aiRes.reply,
          citations: aiRes.citations,
        },
      });
      await tx.chatThread.update({
        where: { id: thread.id },
        data: { updatedAt: new Date() },
      });
      return { userMsg: savedUser, aiMsg: savedAi };
    });

    await Promise.all([
      recordStudyActivity(req.user!.id, { questionsAsked: 1 }),
      logRecentActivity({
        userId: req.user!.id,
        type: RecentActivityType.chat,
        title: `Asked AI Tutor`,
        detail: text.slice(0, 80),
      }),
    ]);

    res.status(201).json({
      userMsg: {
        id: userMsg.id,
        sender: userMsg.sender,
        text: userMsg.text,
        timestamp: userMsg.createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
      aiMsg: {
        id: aiMsg.id,
        sender: aiMsg.sender,
        text: aiMsg.text,
        citations: aiRes.citations,
        timestamp: aiMsg.createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    });
  } catch (err) {
    next(err);
  }
});

chatRouter.delete('/threads/:id', async (req, res, next) => {
  try {
    const deleted = await prisma.chatThread.deleteMany({
      where: { id: req.params.id, userId: req.user!.id },
    });

    if (deleted.count === 0) {
      res.status(404).json({ error: 'Chat thread not found' });
      return;
    }

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
