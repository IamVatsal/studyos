import { Router } from 'express';
import { UserRole } from '@prisma/client';
import { authRouter } from '../modules/auth/auth.routes.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'studyos-backend', timestamp: new Date().toISOString() });
});

apiRouter.use('/auth', authRouter);

// Placeholder module mount points ready for Phase 2 implementation
const notImplemented = (moduleName: string) => (_req: unknown, res: { status: (code: number) => { json: (body: unknown) => void } }) => {
  res.status(501).json({ error: `${moduleName} endpoints not implemented yet` });
};

apiRouter.use('/users', requireAuth, notImplemented('users'));
apiRouter.use('/subjects', requireAuth, notImplemented('subjects'));
apiRouter.use('/lectures', requireAuth, notImplemented('lectures'));
apiRouter.use('/notes', requireAuth, notImplemented('notes'));
apiRouter.use('/study-guides', requireAuth, notImplemented('study-guides'));
apiRouter.use('/quizzes', requireAuth, notImplemented('quizzes'));
apiRouter.use('/concept-maps', requireAuth, notImplemented('concept-maps'));
apiRouter.use('/chat', requireAuth, notImplemented('chat'));
apiRouter.use('/search', requireAuth, notImplemented('search'));
apiRouter.use('/analytics', requireAuth, notImplemented('analytics'));
apiRouter.use('/notifications', requireAuth, notImplemented('notifications'));
apiRouter.use('/admin', requireAuth, requireRole(UserRole.Admin), notImplemented('admin'));
