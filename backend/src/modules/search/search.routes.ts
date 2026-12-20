import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/db.js';
import { aiApiClient } from '../../clients/aiApiClient.js';
import { getActiveSystemConfig } from '../../lib/activity.js';

export const searchRouter = Router();

const semanticSearchSchema = z.object({
  query: z.string().max(500).default(''),
  topK: z.number().int().min(1).max(20).default(5),
});

function buildFallbackExcerpt(
  lecture: { title: string; summary: string | null },
  query: string
): { matchSegment: string; highlightText: string } {
  const segment = (lecture.summary ?? lecture.title).trim() || lecture.title;
  const trimmedQuery = query.trim();
  const candidates = trimmedQuery
    ? [trimmedQuery, ...trimmedQuery.split(/\s+/).filter((term) => term.length > 2)]
    : [];
  const lowerSegment = segment.toLowerCase();

  for (const term of candidates) {
    const idx = lowerSegment.indexOf(term.toLowerCase());
    if (idx !== -1) {
      return {
        matchSegment: segment,
        highlightText: segment.slice(idx, idx + term.length),
      };
    }
  }

  return {
    matchSegment: segment,
    highlightText: segment.slice(0, Math.min(120, segment.length)),
  };
}

searchRouter.post('/semantic', async (req, res, next) => {
  try {
    const { query, topK } = semanticSearchSchema.parse(req.body ?? {});
    const config = await getActiveSystemConfig();

    if (query.trim() && config.ragEnabled) {
      try {
        const vectorHits = await aiApiClient.semanticSearch({
          user_id: req.user!.id,
          query: query.trim(),
          top_k: topK,
        });
        res.json(vectorHits);
        return;
      } catch (err) {
        const status = (err as { status?: number }).status;
        if (status !== 501) {
          console.warn('[Semantic Search Fallback] AI API unavailable, falling back to SQL search.');
        }
      }
    }

    // Fallback keyword search over PostgreSQL lectures when RAG is disabled or not yet wired
    const lectures = await prisma.lecture.findMany({
      where: {
        userId: req.user!.id,
        ...(query.trim()
          ? {
              OR: [
                { title: { contains: query.trim(), mode: 'insensitive' } },
                { summary: { contains: query.trim(), mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: { subject: { select: { name: true } } },
      take: topK,
      orderBy: { createdAt: 'desc' },
    });

    res.json(
      lectures.map((lec) => {
        const excerpt = buildFallbackExcerpt(lec, query);
        return {
          lectureId: lec.id,
          lectureTitle: lec.title,
          subjectName: lec.subject.name,
          professor: lec.professor,
          confidence: query.trim() ? 85 : 100,
          matchSegment: excerpt.matchSegment,
          highlightText: excerpt.highlightText,
          summary: lec.summary ?? '',
          relatedConcepts: lec.keyTopics,
        };
      })
    );
  } catch (err) {
    next(err);
  }
});
