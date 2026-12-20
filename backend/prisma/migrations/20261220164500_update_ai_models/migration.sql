-- Gemini 2.5 Pro is no longer available to new API users.
-- Pin the singleton system config to the current GA Gemini model and keep
-- the existing vector(768) column; embeddings are re-generated separately.
ALTER TABLE "system_config" ALTER COLUMN "ai_model" SET DEFAULT 'gemini-3.8-flash';

UPDATE "system_config"
SET "ai_model" = 'gemini-3.8-flash'
WHERE "id" = 1;
