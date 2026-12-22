import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  JWT_SECRET: z.string().min(12),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  AI_API_URL: z.string().url().default('http://localhost:8000'),
  INTERNAL_SERVICE_KEY: z.string().min(8),
  UPLOAD_DIR: z.string().min(1).optional(),
});

export const env = envSchema.parse(process.env);
