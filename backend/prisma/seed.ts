import bcrypt from 'bcryptjs';
import { PrismaClient, UserRole, SubscriptionTier } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const adminPasswordHash = await bcrypt.hash('admin123', 10);
  const studentPasswordHash = await bcrypt.hash('student123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@studyos.edu' },
    update: {},
    create: {
      name: 'StudyOS Admin',
      email: 'admin@studyos.edu',
      passwordHash: adminPasswordHash,
      role: UserRole.Admin,
      tier: SubscriptionTier.Enterprise,
      settings: { create: {} },
    },
  });

  const student = await prisma.user.upsert({
    where: { email: 'vatsal@university.edu' },
    update: {},
    create: {
      name: 'Vatsal Patel',
      email: 'vatsal@university.edu',
      passwordHash: studentPasswordHash,
      role: UserRole.Student,
      tier: SubscriptionTier.Pro,
      settings: { create: {} },
    },
  });

  await prisma.systemConfig.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      aiModel: 'gemini-3.8-flash',
      ragEnabled: true,
      maxUploadMB: 2048,
      updatedById: admin.id,
    },
  });

  const defaultSubjects = [
    { name: 'Operating Systems', color: 'purple', icon: 'Cpu' },
    { name: 'Database Systems', color: 'blue', icon: 'Database' },
    { name: 'Artificial Intelligence', color: 'indigo', icon: 'Brain' },
  ];

  for (const sub of defaultSubjects) {
    await prisma.subject.upsert({
      where: { userId_name: { userId: student.id, name: sub.name } },
      update: {},
      create: {
        userId: student.id,
        ...sub,
      },
    });
  }

  console.log('Seeded StudyOS database:', {
    admin: admin.email,
    student: student.email,
  });
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
