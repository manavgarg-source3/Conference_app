-- CreateEnum
CREATE TYPE "SessionPublishJobStatus" AS ENUM ('NONE', 'PENDING', 'PROCESSING', 'FAILED');

-- AlterTable
ALTER TABLE "Session"
  ADD COLUMN IF NOT EXISTS "lastPublishAttemptAt" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "publishAttempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "publishError" TEXT,
  ADD COLUMN IF NOT EXISTS "publishJobStatus" "SessionPublishJobStatus" NOT NULL DEFAULT 'NONE',
  ADD COLUMN IF NOT EXISTS "publishedAt" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "scheduledByUserId" UUID,
  ADD COLUMN IF NOT EXISTS "scheduledPublishAt" TIMESTAMPTZ(3);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "session_publish_job_idx" ON "Session"("publishJobStatus", "scheduledPublishAt");
