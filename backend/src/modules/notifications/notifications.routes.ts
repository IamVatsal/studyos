import { Router } from 'express';
import { prisma } from '../../config/db.js';

export const notificationsRouter = Router();

notificationsRouter.get('/', async (req, res, next) => {
  try {
    const items = await prisma.userNotification.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    res.json(
      items.map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        read: n.isRead,
        type: n.type,
        timestamp: n.createdAt.toISOString(),
      }))
    );
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch('/:id/read', async (req, res, next) => {
  try {
    const updated = await prisma.userNotification.updateMany({
      where: { id: req.params.id, userId: req.user!.id },
      data: { isRead: true },
    });

    if (updated.count === 0) {
      res.status(404).json({ error: 'Notification not found' });
      return;
    }

    res.json({ id: req.params.id, read: true });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.delete('/', async (req, res, next) => {
  try {
    await prisma.userNotification.deleteMany({
      where: { userId: req.user!.id },
    });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
