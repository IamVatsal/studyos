import { Router } from 'express';
import { z } from 'zod';
import { ConceptNodeType, LectureStatus } from '@prisma/client';
import { prisma } from '../../config/db.js';
import { aiApiClient } from '../../clients/aiApiClient.js';
import { getActiveSystemConfig } from '../../lib/activity.js';

export const conceptMapsRouter = Router();

const updateNodeSchema = z.object({
  label: z.string().min(1).max(160).optional(),
  description: z.string().max(1000).optional(),
  x: z.number().optional(),
  y: z.number().optional(),
});

function serializeConceptMap(cm: {
  id: string;
  title: string;
  subjectId: string;
  subject: { name: string };
  lectureId: string | null;
  nodes: {
    id: string;
    label: string;
    description: string;
    type: ConceptNodeType;
    x: number;
    y: number;
  }[];
  edges: {
    id: string;
    sourceNodeId: string;
    targetNodeId: string;
    label: string | null;
  }[];
}) {
  return {
    id: cm.id,
    title: cm.title,
    subjectId: cm.subjectId,
    subjectName: cm.subject.name,
    lectureId: cm.lectureId ?? undefined,
    nodes: cm.nodes,
    edges: cm.edges.map((e) => ({
      id: e.id,
      source: e.sourceNodeId,
      target: e.targetNodeId,
      label: e.label ?? undefined,
    })),
  };
}

conceptMapsRouter.get('/', async (req, res, next) => {
  try {
    const maps = await prisma.conceptMap.findMany({
      where: { userId: req.user!.id },
      include: {
        subject: { select: { name: true } },
        nodes: true,
        edges: true,
      },
      orderBy: { updatedAt: 'desc' },
    });

    res.json(maps.map(serializeConceptMap));
  } catch (err) {
    next(err);
  }
});

conceptMapsRouter.get('/:id', async (req, res, next) => {
  try {
    const map = await prisma.conceptMap.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
      include: {
        subject: { select: { name: true } },
        nodes: true,
        edges: true,
      },
    });

    if (!map) {
      res.status(404).json({ error: 'Concept map not found' });
      return;
    }

    res.json(serializeConceptMap(map));
  } catch (err) {
    next(err);
  }
});

// Persist SVG drag-and-drop coordinates or inline label/description edits
conceptMapsRouter.patch('/:id/nodes/:nodeId', async (req, res, next) => {
  try {
    const body = updateNodeSchema.parse(req.body);
    const map = await prisma.conceptMap.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
      select: { id: true },
    });

    if (!map) {
      res.status(404).json({ error: 'Concept map not found' });
      return;
    }

    const node = await prisma.conceptNode.findFirst({
      where: { id: req.params.nodeId, conceptMapId: map.id },
    });

    if (!node) {
      res.status(404).json({ error: 'Concept node not found' });
      return;
    }

    const updated = await prisma.conceptNode.update({
      where: { id: node.id },
      data: body,
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

conceptMapsRouter.post('/generate/:lectureId', async (req, res, next) => {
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
      res.status(409).json({ error: 'Lecture must finish processing before generating a concept map.' });
      return;
    }

    const transcriptText =
      lecture.transcriptSegments.map((s) => s.text).join('\n').trim() || (lecture.summary ?? '').trim();

    if (!transcriptText) {
      res.status(409).json({ error: 'Lecture has no transcript or summary to generate a concept map from.' });
      return;
    }

    const config = await getActiveSystemConfig();
    const generated = await aiApiClient.generateConceptMap({
      lecture_id: lecture.id,
      transcript_text: transcriptText,
      model: config.aiModel,
    });

    const createdMap = await prisma.$transaction(async (tx) => {
      const map = await tx.conceptMap.create({
        data: {
          userId: req.user!.id,
          subjectId: lecture.subjectId,
          lectureId: lecture.id,
          title: generated.title || `Concept Map: ${lecture.title}`,
        },
      });

      const idMap = new Map<string, string>();
      for (const n of generated.nodes) {
        const createdNode = await tx.conceptNode.create({
          data: {
            conceptMapId: map.id,
            label: n.label,
            description: n.description,
            type: n.type as ConceptNodeType,
            x: n.x,
            y: n.y,
          },
        });
        idMap.set(n.id, createdNode.id);
      }

      for (const e of generated.edges) {
        const sourceNodeId = idMap.get(e.source);
        const targetNodeId = idMap.get(e.target);
        if (sourceNodeId && targetNodeId) {
          await tx.conceptEdge.create({
            data: {
              conceptMapId: map.id,
              sourceNodeId,
              targetNodeId,
              label: e.label ?? null,
            },
          });
        }
      }

      return tx.conceptMap.findUniqueOrThrow({
        where: { id: map.id },
        include: {
          subject: { select: { name: true } },
          nodes: true,
          edges: true,
        },
      });
    });

    res.status(201).json(serializeConceptMap(createdMap));
  } catch (err) {
    next(err);
  }
});
