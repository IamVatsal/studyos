import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db.js';

export const subjectsRouter = Router();

const createSubjectSchema = z.object({
  name: z.string().min(1).max(100),
  color: z.string().min(1).max(32).default('indigo'),
  icon: z.string().min(1).max(50).default('BookOpen'),
});

const updateSubjectSchema = createSubjectSchema.partial();

subjectsRouter.get('/', async (req, res, next) => {
  try {
    const subjects = await prisma.subject.findMany({
      where: { userId: req.user!.id },
      include: { _count: { select: { lectures: true } } },
      orderBy: { createdAt: 'asc' },
    });

    res.json(
      subjects.map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color,
        icon: s.icon,
        lectureCount: s._count.lectures,
      }))
    );
  } catch (err) {
    next(err);
  }
});

subjectsRouter.post('/', async (req, res, next) => {
  try {
    const body = createSubjectSchema.parse(req.body);
    const subject = await prisma.subject.create({
      data: {
        userId: req.user!.id,
        name: body.name,
        color: body.color,
        icon: body.icon,
      },
    });

    res.status(201).json({
      id: subject.id,
      name: subject.name,
      color: subject.color,
      icon: subject.icon,
      lectureCount: 0,
    });
  } catch (err) {
    next(err);
  }
});

subjectsRouter.patch('/:id', async (req, res, next) => {
  try {
    const body = updateSubjectSchema.parse(req.body);
    const existing = await prisma.subject.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
    });

    if (!existing) {
      res.status(404).json({ error: 'Subject not found' });
      return;
    }

    const updated = await prisma.subject.update({
      where: { id: existing.id },
      data: body,
      include: { _count: { select: { lectures: true } } },
    });

    res.json({
      id: updated.id,
      name: updated.name,
      color: updated.color,
      icon: updated.icon,
      lectureCount: updated._count.lectures,
    });
  } catch (err) {
    next(err);
  }
});

subjectsRouter.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await prisma.subject.deleteMany({
      where: { id: req.params.id, userId: req.user!.id },
    });

    if (deleted.count === 0) {
      res.status(404).json({ error: 'Subject not found' });
      return;
    }

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
