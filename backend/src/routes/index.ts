import { Router } from 'express';
import { UserRole } from '@prisma/client';
import { prisma } from '../config/db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { authRouter } from '../modules/auth/auth.routes.js';
import { usersRouter } from '../modules/users/users.routes.js';
import { subjectsRouter } from '../modules/subjects/subjects.routes.js';
import { lecturesRouter } from '../modules/lectures/lectures.routes.js';
import { notesRouter } from '../modules/notes/notes.routes.js';
import { studyGuidesRouter } from '../modules/study-guides/study-guides.routes.js';
import { quizzesRouter } from '../modules/quizzes/quizzes.routes.js';
import { conceptMapsRouter } from '../modules/concept-maps/concept-maps.routes.js';
import { chatRouter } from '../modules/chat/chat.routes.js';
import { searchRouter } from '../modules/search/search.routes.js';
import { analyticsRouter } from '../modules/analytics/analytics.routes.js';
import { notificationsRouter } from '../modules/notifications/notifications.routes.js';
import { adminRouter } from '../modules/admin/admin.routes.js';

export const apiRouter = Router();

apiRouter.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: 'ok',
      service: 'studyos-backend',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[Health Check Failed]', err);
    res.status(503).json({
      status: 'degraded',
      service: 'studyos-backend',
      database: 'disconnected',
      timestamp: new Date().toISOString(),
    });
  }
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/users', requireAuth, usersRouter);
apiRouter.use('/subjects', requireAuth, subjectsRouter);
apiRouter.use('/lectures', requireAuth, lecturesRouter);
apiRouter.use('/notes', requireAuth, notesRouter);
apiRouter.use('/study-guides', requireAuth, studyGuidesRouter);
apiRouter.use('/quizzes', requireAuth, quizzesRouter);
apiRouter.use('/concept-maps', requireAuth, conceptMapsRouter);
apiRouter.use('/chat', requireAuth, chatRouter);
apiRouter.use('/search', requireAuth, searchRouter);
apiRouter.use('/analytics', requireAuth, analyticsRouter);
apiRouter.use('/notifications', requireAuth, notificationsRouter);
apiRouter.use('/admin', requireAuth, requireRole(UserRole.Admin), adminRouter);
