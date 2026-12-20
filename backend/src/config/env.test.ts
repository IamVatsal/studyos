import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('dotenv/config', () => ({}));

const KEYS = [
  'PORT',
  'DATABASE_URL',
  'REDIS_URL',
  'JWT_SECRET',
  'JWT_EXPIRES_IN',
  'CORS_ORIGIN',
  'AI_API_URL',
  'INTERNAL_SERVICE_KEY',
];
const original = Object.fromEntries(KEYS.map((key) => [key, process.env[key]]));

beforeEach(() => {
  vi.resetModules();
  for (const key of KEYS) delete process.env[key];
  process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5439/db';
  process.env.JWT_SECRET = 'at-least-12-chars';
  process.env.INTERNAL_SERVICE_KEY = 'internal-key-123';
});

afterEach(() => {
  for (const key of KEYS) {
    const value = original[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe('backend env validation', () => {
  it('applies documented defaults', async () => {
    const { env } = await import('./env.js');
    expect(env).toMatchObject({
      PORT: 4000,
      REDIS_URL: 'redis://localhost:6379',
      JWT_EXPIRES_IN: '7d',
      CORS_ORIGIN: 'http://localhost:3000',
      AI_API_URL: 'http://localhost:8000',
    });
  });

  it('coerces PORT from a string', async () => {
    process.env.PORT = '4321';
    const { env } = await import('./env.js');
    expect(env.PORT).toBe(4321);
  });

  it('rejects short JWT secrets and missing internal keys', async () => {
    process.env.JWT_SECRET = 'short';
    delete process.env.INTERNAL_SERVICE_KEY;
    await expect(import('./env.js')).rejects.toThrow();
  });
});
