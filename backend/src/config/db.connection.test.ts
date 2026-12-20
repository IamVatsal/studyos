import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { describe, expect, it } from 'vitest';

function isUnavailable(err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  return /P100[013]|Can't reach database server|Environment variable not found/i.test(message);
}

describe('Prisma database connection', () => {
  it(
    'connects to Postgres, confirms pgvector and the core tables',
    async (ctx) => {
      const prisma = new PrismaClient();
      try {
        const [one] = await prisma.$queryRaw<Array<{ ok: number }>>`SELECT 1 AS ok`;
        expect(one.ok).toBe(1);

        const [vector] = await prisma.$queryRaw<Array<{ installed: boolean }>>`
          SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector') AS installed
        `;
        expect(vector.installed).toBe(true);

        const tables = await prisma.$queryRaw<Array<{ table_name: string }>>`
          SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'
        `;
        expect(tables.map((t) => t.table_name)).toEqual(
          expect.arrayContaining(['users', 'lectures', 'lecture_chunks', 'system_config']),
        );
      } catch (err) {
        if (isUnavailable(err)) {
          ctx.skip();
          return;
        }
        throw err;
      } finally {
        await prisma.$disconnect();
      }
    },
    15_000,
  );
});
