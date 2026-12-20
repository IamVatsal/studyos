import express, { type NextFunction, type Request, type Response, type Router } from 'express';
import type { Server } from 'node:http';
import { ZodError } from 'zod';

export const TEST_USER = {
  id: '11111111-1111-4111-8111-111111111111',
  role: 'Student' as const,
  email: 'student@test.local',
  tier: 'Pro',
};

export function createTestApp(
  mounts: Array<{ path: string; router: Router }>,
  user: typeof TEST_USER = TEST_USER,
) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    (req as Request & { user?: typeof TEST_USER }).user = user;
    next();
  });
  for (const { path, router } of mounts) app.use(path, router);
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      res.status(400).json({ error: 'Validation error', details: err.flatten() });
      return;
    }
    res.status(500).json({ error: 'Internal server error' });
  });
  return app;
}

export async function listen(app: express.Express) {
  const server: Server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Failed to bind test server');
  return {
    url: `http://127.0.0.1:${address.port}`,
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      ),
  };
}
