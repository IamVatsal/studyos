import { Router } from 'express';
import { z } from 'zod';
import { LectureStatus, RecentActivityType } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { aiApiClient } from '../../clients/aiApiClient.js';
import { getActiveSystemConfig, logRecentActivity } from '../../lib/activity.js';

export const studyGuidesRouter = Router();

const progressSchema = z.object({
  progress: z.number().int().min(0).max(100),
});

function serializeGuide(guide: {
  id: string;
  title: string;
  subjectId: string;
  subject: { name: string };
  lectureId: string | null;
  lastUpdated: Date;
  progress: number;
  chapters: {
    id: string;
    title: string;
    content: string;
    keyPoints: unknown;
    definitions: unknown;
    examples: unknown;
    commonMistakes: unknown;
    vivaQuestions: unknown;
  }[];
}) {
  return {
    id: guide.id,
    title: guide.title,
    subjectId: guide.subjectId,
    subjectName: guide.subject.name,
    lectureId: guide.lectureId ?? undefined,
    lastUpdated: guide.lastUpdated.toISOString().split('T')[0],
    progress: guide.progress,
    chapters: guide.chapters.map((ch) => ({
      id: ch.id,
      title: ch.title,
      content: ch.content,
      keyPoints: ch.keyPoints,
      definitions: ch.definitions,
      examples: ch.examples,
      commonMistakes: ch.commonMistakes,
      vivaQuestions: ch.vivaQuestions,
    })),
  };
}

studyGuidesRouter.get('/', async (req, res, next) => {
  try {
    const guides = await prisma.studyGuide.findMany({
      where: { userId: req.user!.id },
      include: {
        subject: { select: { name: true } },
        chapters: { orderBy: { orderIndex: 'asc' } },
      },
      orderBy: { lastUpdated: 'desc' },
    });

    res.json(guides.map(serializeGuide));
  } catch (err) {
    next(err);
  }
});

studyGuidesRouter.get('/:id', async (req, res, next) => {
  try {
    const guide = await prisma.studyGuide.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
      include: {
        subject: { select: { name: true } },
        chapters: { orderBy: { orderIndex: 'asc' } },
      },
    });

    if (!guide) {
      res.status(404).json({ error: 'Study guide not found' });
      return;
    }

    res.json(serializeGuide(guide));
  } catch (err) {
    next(err);
  }
});

studyGuidesRouter.patch('/:id/progress', async (req, res, next) => {
  try {
    const { progress } = progressSchema.parse(req.body);
    const existing = await prisma.studyGuide.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
    });

    if (!existing) {
      res.status(404).json({ error: 'Study guide not found' });
      return;
    }

    const updated = await prisma.studyGuide.update({
      where: { id: existing.id },
      data: { progress },
    });

    res.json({ id: updated.id, progress: updated.progress });
  } catch (err) {
    next(err);
  }
});

studyGuidesRouter.post('/generate/:lectureId', async (req, res, next) => {
  try {
    const lecture = await prisma.lecture.findFirst({
      where: { id: req.params.lectureId, userId: req.user!.id },
      include: {
        subject: { select: { name: true } },
        transcriptSegments: { orderBy: { seqIndex: 'asc' } },
      },
    });

    if (!lecture) {
      res.status(404).json({ error: 'Lecture not found' });
      return;
    }

    if (lecture.status !== LectureStatus.Ready) {
      res.status(409).json({ error: 'Lecture must finish processing before generating a study guide.' });
      return;
    }

    const transcriptText =
      lecture.transcriptSegments
        .map((s) => `${s.speaker} (${s.timestampLabel}): ${s.text}`)
        .join('\n')
        .trim() || (lecture.summary ?? '').trim();

    if (!transcriptText) {
      res.status(409).json({ error: 'Lecture has no transcript or summary to generate a study guide from.' });
      return;
    }

    const config = await getActiveSystemConfig();
    const generated = await aiApiClient.generateStudyGuide({
      lecture_id: lecture.id,
      transcript_text: transcriptText,
      model: config.aiModel,
    });

    const guide = await prisma.studyGuide.create({
      data: {
        userId: req.user!.id,
        subjectId: lecture.subjectId,
        lectureId: lecture.id,
        title: generated.title || `Study Guide: ${lecture.title}`,
        chapters: {
          create: generated.chapters.map((ch, idx) => ({
            orderIndex: idx,
            title: ch.title,
            content: ch.content,
            keyPoints: ch.keyPoints,
            definitions: ch.definitions,
            examples: ch.examples,
            commonMistakes: ch.commonMistakes,
            vivaQuestions: ch.vivaQuestions,
          })),
        },
      },
      include: {
        subject: { select: { name: true } },
        chapters: { orderBy: { orderIndex: 'asc' } },
      },
    });

    await logRecentActivity({
      userId: req.user!.id,
      type: RecentActivityType.guide,
      title: `Generated "${guide.title}"`,
      detail: `${lecture.subject.name} • ${guide.chapters.length} chapters`,
      status: 'Ready',
    });

    res.status(201).json(serializeGuide(guide));
  } catch (err) {
    next(err);
  }
});
