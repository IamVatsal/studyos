import { RecentActivityType } from '@prisma/client';
import { prisma } from '../config/db.js';

function todayDateOnly(): Date {
  const iso = new Date().toISOString().split('T')[0];
  return new Date(`${iso}T00:00:00.000Z`);
}

export async function recordStudyActivity(
  userId: string,
  increments: {
    studyMinutes?: number;
    lecturesUploaded?: number;
    questionsAsked?: number;
    quizzesCompleted?: number;
  }
) {
  const activityDate = todayDateOnly();
  await prisma.studyActivity.upsert({
    where: { userId_activityDate: { userId, activityDate } },
    update: {
      studyMinutes: { increment: increments.studyMinutes ?? 0 },
      lecturesUploaded: { increment: increments.lecturesUploaded ?? 0 },
      questionsAsked: { increment: increments.questionsAsked ?? 0 },
      quizzesCompleted: { increment: increments.quizzesCompleted ?? 0 },
    },
    create: {
      userId,
      activityDate,
      studyMinutes: increments.studyMinutes ?? 0,
      lecturesUploaded: increments.lecturesUploaded ?? 0,
      questionsAsked: increments.questionsAsked ?? 0,
      quizzesCompleted: increments.quizzesCompleted ?? 0,
    },
  });
}

export async function logRecentActivity(params: {
  userId: string;
  type: RecentActivityType;
  title: string;
  detail: string;
  status?: string;
}) {
  await prisma.recentActivity.create({
    data: {
      userId: params.userId,
      type: params.type,
      title: params.title,
      detail: params.detail,
      status: params.status,
    },
  });
}

export async function getActiveSystemConfig() {
  return prisma.systemConfig.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      aiModel: 'gemini-3.8-flash',
      ragEnabled: true,
      maxUploadMB: 2048,
    },
  });
}
