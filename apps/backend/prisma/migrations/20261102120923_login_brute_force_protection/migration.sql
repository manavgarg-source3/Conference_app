-- AlterTable
ALTER TABLE "User" ADD COLUMN     "failedLoginAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "loginBlockedUntil" TIMESTAMPTZ(3),
ADD COLUMN     "loginFailureWindowStartedAt" TIMESTAMPTZ(3);

-- CreateIndex
CREATE INDEX "user_login_blocked_until_idx" ON "User"("loginBlockedUntil");

ALTER TABLE "User" ADD CONSTRAINT "user_failed_login_attempts_nonnegative_check" CHECK ("failedLoginAttempts" >= 0);
