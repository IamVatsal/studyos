import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { LectureStatus, RecentActivityType } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { aiApiClient } from '../../clients/aiApiClient.js';
import { getActiveSystemConfig, logRecentActivity, recordStudyActivity } from '../../lib/activity.js';

export const lecturesRouter = Router();

const uploadDir = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
      const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
      cb(null, `${Date.now()}-${safeName}`);
    },
  }),
});

const uploadLectureSchema = z.object({
  title: z.string().min(1).max(200),
  subjectId: z.string().uuid(),
  professor: z.string().max(120).optional().default('Guest Lecturer'),
  duration: z.string().max(20).optional().default('40:00'),
  thumbnail: z.string().url().optional(),
});

function parseDurationToSeconds(duration: string): number {
  const parts = duration.split(':').map((n) => Number(n));
  if (parts.some(Number.isNaN)) return 2400;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 2400;
}

function formatSecondsToDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function serializeLecture(lec: {
  id: string;
  title: string;
  subjectId: string;
  subject: { name: string };
  professor: string;
  lectureDate: Date;
  durationSeconds: number;
  status: LectureStatus;
  progress: number;
  thumbnailUrl: string | null;
  summary: string | null;
  keyTopics: string[];
  definitions?: { term: string; definition: string }[];
  transcriptSegments?: { speaker: string; timestampLabel: string; text: string }[];
  studyGuides?: { id: string }[];
  quizzes?: { id: string }[];
  conceptMaps?: { id: string }[];
}) {
  return {
    id: lec.id,
    title: lec.title,
    subjectId: lec.subjectId,
    subjectName: lec.subject.name,
    professor: lec.professor,
    date: lec.lectureDate.toISOString().split('T')[0],
    duration: formatSecondsToDuration(lec.durationSeconds),
    status: lec.status,
    progress: lec.progress,
    thumbnail: lec.thumbnailUrl ?? undefined,
    summary: lec.summary ?? undefined,
    keyTopics: lec.keyTopics,
    definitions: lec.definitions,
    transcript: lec.transcriptSegments?.map((s) => ({
      speaker: s.speaker,
      time: s.timestampLabel,
      text: s.text,
    })),
    studyGuideId: lec.studyGuides?.[0]?.id,
    quizId: lec.quizzes?.[0]?.id,
    conceptMapId: lec.conceptMaps?.[0]?.id,
  };
}

lecturesRouter.get('/', async (req, res, next) => {
  try {
    const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;

    const lectures = await prisma.lecture.findMany({
      where: {
        userId: req.user!.id,
        ...(subjectId ? { subjectId } : {}),
        ...(status === 'Ready' || status === 'Processing' || status === 'Failed' ? { status } : {}),
      },
      include: {
        subject: { select: { name: true } },
        studyGuides: { select: { id: true }, orderBy: { createdAt: 'desc' }, take: 1 },
        quizzes: { select: { id: true }, orderBy: { createdAt: 'desc' }, take: 1 },
        conceptMaps: { select: { id: true }, orderBy: { updatedAt: 'desc' }, take: 1 },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(lectures.map(serializeLecture));
  } catch (err) {
    next(err);
  }
});

lecturesRouter.get('/:id', async (req, res, next) => {
  try {
    const lecture = await prisma.lecture.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
      include: {
        subject: { select: { name: true } },
        definitions: { select: { term: true, definition: true } },
        transcriptSegments: { orderBy: { seqIndex: 'asc' } },
        studyGuides: { select: { id: true }, orderBy: { createdAt: 'desc' }, take: 1 },
        quizzes: { select: { id: true }, orderBy: { createdAt: 'desc' }, take: 1 },
        conceptMaps: { select: { id: true }, orderBy: { updatedAt: 'desc' }, take: 1 },
      },
    });

    if (!lecture) {
      res.status(404).json({ error: 'Lecture not found' });
      return;
    }

    res.json(serializeLecture(lecture));
  } catch (err) {
    next(err);
  }
});

lecturesRouter.get('/:id/status', async (req, res, next) => {
  try {
    const lecture = await prisma.lecture.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
      select: { id: true, status: true, progress: true },
    });

    if (!lecture) {
      res.status(404).json({ error: 'Lecture not found' });
      return;
    }

    res.json(lecture);
  } catch (err) {
    next(err);
  }
});

lecturesRouter.post('/upload', upload.single('file'), async (req, res, next) => {
  try {
    const body = uploadLectureSchema.parse(req.body);
    const config = await getActiveSystemConfig();

    const fileSizeBytes = BigInt(req.file?.size ?? 0);
    const maxBytes = BigInt(config.maxUploadMB) * BigInt(1024 * 1024);
    if (fileSizeBytes > maxBytes) {
      if (req.file?.path) fs.unlinkSync(req.file.path);
      res.status(413).json({ error: `File exceeds max upload limit of ${config.maxUploadMB} MB.` });
      return;
    }

    const subject = await prisma.subject.findFirst({
      where: { id: body.subjectId, userId: req.user!.id },
    });
    if (!subject) {
      if (req.file?.path) fs.unlinkSync(req.file.path);
      res.status(404).json({ error: 'Subject not found' });
      return;
    }

    const lecture = await prisma.lecture.create({
      data: {
        userId: req.user!.id,
        subjectId: subject.id,
        title: body.title,
        professor: body.professor,
        durationSeconds: parseDurationToSeconds(body.duration),
        fileUrl: req.file?.path ?? null,
        fileSizeBytes,
        mimeType: req.file?.mimetype ?? null,
        thumbnailUrl:
          body.thumbnail ??
          'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400&auto=format&fit=crop&q=80',
        status: req.file ? LectureStatus.Processing : LectureStatus.Ready,
        progress: req.file ? 10 : 100,
      },
      include: { subject: { select: { name: true } } },
    });

    if (fileSizeBytes > 0n) {
      await prisma.user.update({
        where: { id: req.user!.id },
        data: { storageUsedBytes: { increment: fileSizeBytes } },
      });
    }

    await Promise.all([
      recordStudyActivity(req.user!.id, { lecturesUploaded: 1 }),
      logRecentActivity({
        userId: req.user!.id,
        type: RecentActivityType.upload,
        title: `Uploaded "${lecture.title}"`,
        detail: `${subject.name} • ${body.professor}`,
        status: lecture.status,
      }),
    ]);

    // Trigger AI ingestion pipeline asynchronously when a media/PDF file is attached
    if (req.file) {
      aiApiClient
        .processLecture({
          lecture_id: lecture.id,
          user_id: req.user!.id,
          file_url: req.file.path,
          mime_type: req.file.mimetype,
          model: config.aiModel,
        })
        .catch((err) => console.error('[AI Lecture Trigger Failed]', err));
    }

    res.status(201).json(serializeLecture(lecture));
  } catch (err) {
    next(err);
  }
});

lecturesRouter.delete('/:id', async (req, res, next) => {
  try {
    const lecture = await prisma.lecture.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
    });

    if (!lecture) {
      res.status(404).json({ error: 'Lecture not found' });
      return;
    }

    await prisma.lecture.delete({ where: { id: lecture.id } });

    if (lecture.fileSizeBytes > 0n) {
      await prisma.user.update({
        where: { id: req.user!.id },
        data: { storageUsedBytes: { decrement: lecture.fileSizeBytes } },
      });
    }

    if (lecture.fileUrl && fs.existsSync(lecture.fileUrl)) {
      fs.unlinkSync(lecture.fileUrl);
    }

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
