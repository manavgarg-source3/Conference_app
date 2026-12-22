-- CreateEnum
CREATE TYPE "ParticipantPassType" AS ENUM ('CONFERENCE_ONLY', 'WORKSHOP_ONLY', 'BOTH');

-- AlterTable
ALTER TABLE "ParticipantProfile" ADD COLUMN "passType" "ParticipantPassType" NOT NULL DEFAULT 'BOTH';

-- CreateIndex
CREATE INDEX "participant_profile_pass_type_idx" ON "ParticipantProfile"("passType");
