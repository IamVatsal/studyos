import { Router } from 'express';
import { prisma } from '../../config/db.js';

export const analyticsRouter = Router();

analyticsRouter.get('/overview', async (req, res, next) => {
  try {
    const userId = req.user!.id;

    const [activities, recent, lectureCount, quizAttempts, guideCount] = await Promise.all([
      prisma.studyActivity.findMany({
        where: { userId },
        orderBy: { activityDate: 'asc' },
        take: 30,
      }),
      prisma.recentActivity.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      prisma.lecture.count({ where: { userId } }),
      prisma.quizAttempt.findMany({
        where: { userId },
        select: { score: true },
      }),
      prisma.studyGuide.count({ where: { userId } }),
    ]);

    const totalStudyMinutes = activities.reduce((sum, a) => sum + a.studyMinutes, 0);
    const totalQuestionsAsked = activities.reduce((sum, a) => sum + a.questionsAsked, 0);
    const avgQuizScore =
      quizAttempts.length > 0
        ? Math.round(quizAttempts.reduce((sum, a) => sum + a.score, 0) / quizAttempts.length)
        : 0;

    res.json({
      activities: activities.map((a) => ({
        id: a.id,
        date: a.activityDate.toISOString().split('T')[0],
        studyMinutes: a.studyMinutes,
        lecturesUploaded: a.lecturesUploaded,
        questionsAsked: a.questionsAsked,
        quizzesCompleted: a.quizzesCompleted,
      })),
      recent: recent.map((r) => ({
        id: r.id,
        type: r.type,
        title: r.title,
        detail: r.detail,
        status: r.status ?? undefined,
        timestamp: r.createdAt.toISOString(),
      })),
      stats: {
        totalLectures: lectureCount,
        totalStudyHours: Number((totalStudyMinutes / 60).toFixed(1)),
        quizzesCompleted: quizAttempts.length,
        avgQuizScore,
        studyGuidesCount: guideCount,
        questionsAsked: totalQuestionsAsked,
      },
    });
  } catch (err) {
    next(err);
  }
});
