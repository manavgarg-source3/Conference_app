-- AlterTable User add avatarUrl and preferences
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "avatarUrl" VARCHAR(2048);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "preferences" JSONB;
