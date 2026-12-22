import { Router } from 'express';
import { z } from 'zod';
import { LectureStatus, RecentActivityType } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { aiApiClient } from '../../clients/aiApiClient.js';
import { getActiveSystemConfig, logRecentActivity, recordStudyActivity } from '../../lib/activity.js';

export const quizzesRouter = Router();

const submitAttemptSchema = z.object({
  answers: z.array(z.number().int().min(-1)).min(1),
  timeTakenSeconds: z.number().int().min(0).default(0),
});

const generateQuizSchema = z.object({
  numQuestions: z.number().int().min(1).max(20).default(5),
});

function serializeQuiz(quiz: {
  id: string;
  title: string;
  subjectId: string;
  subject: { name: string };
  lectureId: string | null;
  timeLimitSeconds: number;
  highScore: number | null;
  questions: {
    id: string;
    question: string;
    options: unknown;
    correctAnswerIndex: number;
    explanation: string;
  }[];
}) {
  return {
    id: quiz.id,
    title: quiz.title,
    subjectId: quiz.subjectId,
    subjectName: quiz.subject.name,
    lectureId: quiz.lectureId ?? undefined,
    questionsCount: quiz.questions.length,
    timeLimit: quiz.timeLimitSeconds,
    highScore: quiz.highScore ?? undefined,
    questions: quiz.questions.map((q) => ({
      id: q.id,
      question: q.question,
      options: q.options as string[],
      correctAnswerIndex: q.correctAnswerIndex,
      explanation: q.explanation,
    })),
  };
}

quizzesRouter.get('/', async (req, res, next) => {
  try {
    const quizzes = await prisma.quiz.findMany({
      where: { userId: req.user!.id },
      include: {
        subject: { select: { name: true } },
        questions: { orderBy: { orderIndex: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(quizzes.map(serializeQuiz));
  } catch (err) {
    next(err);
  }
});

quizzesRouter.get('/:id', async (req, res, next) => {
  try {
    const quiz = await prisma.quiz.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
      include: {
        subject: { select: { name: true } },
        questions: { orderBy: { orderIndex: 'asc' } },
      },
    });

    if (!quiz) {
      res.status(404).json({ error: 'Quiz not found' });
      return;
    }

    res.json(serializeQuiz(quiz));
  } catch (err) {
    next(err);
  }
});

quizzesRouter.post('/:id/attempts', async (req, res, next) => {
  try {
    const body = submitAttemptSchema.parse(req.body);
    const quiz = await prisma.quiz.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
      include: {
        subject: { select: { name: true } },
        questions: { orderBy: { orderIndex: 'asc' } },
      },
    });

    if (!quiz) {
      res.status(404).json({ error: 'Quiz not found' });
      return;
    }

    if (quiz.questions.length === 0) {
      res.status(409).json({ error: 'Quiz has no questions to grade.' });
      return;
    }

    const correct = quiz.questions.reduce(
      (acc, q, idx) => acc + (body.answers[idx] === q.correctAnswerIndex ? 1 : 0),
      0
    );
    const computedScore = Math.round((correct / quiz.questions.length) * 100);

    const { attempt, highScore } = await prisma.$transaction(async (tx) => {
      const created = await tx.quizAttempt.create({
        data: {
          quizId: quiz.id,
          userId: req.user!.id,
          score: computedScore,
          answers: body.answers,
          timeTakenSeconds: body.timeTakenSeconds,
        },
      });
      const current = await tx.quiz.findUnique({
        where: { id: quiz.id },
        select: { highScore: true },
      });
      const currentHigh = current?.highScore ?? quiz.highScore;
      const nextHigh = currentHigh === null || currentHigh === undefined
        ? computedScore
        : Math.max(currentHigh, computedScore);
      if (currentHigh === null || currentHigh === undefined || computedScore > currentHigh) {
        await tx.quiz.update({
          where: { id: quiz.id },
          data: { highScore: nextHigh },
        });
      }
      return { attempt: created, highScore: nextHigh };
    });

    const newHighScore = highScore;

    const studyMinutes = Math.max(1, Math.round(body.timeTakenSeconds / 60));
    await Promise.all([
      recordStudyActivity(req.user!.id, { quizzesCompleted: 1, studyMinutes }),
      logRecentActivity({
        userId: req.user!.id,
        type: RecentActivityType.quiz,
        title: `Completed "${quiz.title}"`,
        detail: `${quiz.subject.name} • Score ${computedScore}%`,
        status: `${computedScore}%`,
      }),
    ]);

    res.status(201).json({
      attemptId: attempt.id,
      score: computedScore,
      highScore: newHighScore,
      completedAt: attempt.completedAt,
    });
  } catch (err) {
    next(err);
  }
});

quizzesRouter.post('/generate/:lectureId', async (req, res, next) => {
  try {
    const { numQuestions } = generateQuizSchema.parse(req.body ?? {});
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
      res.status(409).json({ error: 'Lecture must finish processing before generating a quiz.' });
      return;
    }

    const transcriptText =
      lecture.transcriptSegments.map((s) => s.text).join('\n').trim() || (lecture.summary ?? '').trim();

    if (!transcriptText) {
      res.status(409).json({ error: 'Lecture has no transcript or summary to generate a quiz from.' });
      return;
    }

    const config = await getActiveSystemConfig();
    const generated = await aiApiClient.generateQuiz({
      lecture_id: lecture.id,
      transcript_text: transcriptText,
      num_questions: numQuestions,
      model: config.aiModel,
    });

    const quiz = await prisma.quiz.create({
      data: {
        userId: req.user!.id,
        subjectId: lecture.subjectId,
        lectureId: lecture.id,
        title: generated.title || `AI Quiz: ${lecture.title}`,
        timeLimitSeconds: generated.questions.length * 60,
        questions: {
          create: generated.questions.map((q, idx) => ({
            orderIndex: idx,
            question: q.question,
            options: q.options,
            correctAnswerIndex: q.correctAnswerIndex,
            explanation: q.explanation,
          })),
        },
      },
      include: {
        subject: { select: { name: true } },
        questions: { orderBy: { orderIndex: 'asc' } },
      },
    });

    res.status(201).json(serializeQuiz(quiz));
  } catch (err) {
    next(err);
  }
});
