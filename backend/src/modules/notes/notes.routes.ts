import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db.js';
import { aiApiClient } from '../../clients/aiApiClient.js';
import { getActiveSystemConfig } from '../../lib/activity.js';

export const notesRouter = Router();

const synthesizeSchema = z.object({
  rawContent: z.string().min(5),
  subjectId: z.string().uuid().optional(),
});

notesRouter.get('/', async (req, res, next) => {
  try {
    const notes = await prisma.note.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
    });
    res.json(notes);
  } catch (err) {
    next(err);
  }
});

notesRouter.post('/synthesize', async (req, res, next) => {
  try {
    const body = synthesizeSchema.parse(req.body);
    if (body.subjectId) {
      const subject = await prisma.subject.findFirst({
        where: { id: body.subjectId, userId: req.user!.id },
        select: { id: true },
      });
      if (!subject) {
        res.status(404).json({ error: 'Subject not found' });
        return;
      }
    }
    const config = await getActiveSystemConfig();

    const compiled = await aiApiClient.synthesizeNotes({
      raw_notes: body.rawContent,
      model: config.aiModel,
    });

    const saved = await prisma.note.create({
      data: {
        userId: req.user!.id,
        subjectId: body.subjectId ?? null,
        rawContent: body.rawContent,
        compiledTitle: compiled.title,
        compiledSummary: compiled.summary,
        highlights: compiled.highlights,
        terms: compiled.terms,
      },
    });

    res.status(201).json({
      id: saved.id,
      title: compiled.title,
      summary: compiled.summary,
      highlights: compiled.highlights,
      terms: compiled.terms,
      createdAt: saved.createdAt,
    });
  } catch (err) {
    next(err);
  }
});

notesRouter.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await prisma.note.deleteMany({
      where: { id: req.params.id, userId: req.user!.id },
    });
    if (deleted.count === 0) {
      res.status(404).json({ error: 'Note not found' });
      return;
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
