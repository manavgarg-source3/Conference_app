-- CreateEnum
CREATE TYPE "SpeakerStatus" AS ENUM ('DRAFT', 'INVITED', 'CONFIRMED', 'DECLINED', 'WITHDRAWN');

-- CreateTable
CREATE TABLE "SpeakerProfile" (
    "id" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "displayName" VARCHAR(200),
    "bio" TEXT,
    "designation" VARCHAR(160),
    "affiliation" VARCHAR(240),
    "department" VARCHAR(200),
    "country" VARCHAR(100),
    "expertise" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "websiteUrl" VARCHAR(2048),
    "photoUrl" VARCHAR(2048),
    "status" "SpeakerStatus" NOT NULL DEFAULT 'DRAFT',
    "internalNotes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "SpeakerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "speaker_profile_membership_key" ON "SpeakerProfile"("membershipId");

-- CreateIndex
CREATE UNIQUE INDEX "speaker_profile_membership_edition_key" ON "SpeakerProfile"("membershipId", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "speaker_profile_edition_status_idx" ON "SpeakerProfile"("conferenceEditionId", "status");

-- CreateIndex
CREATE INDEX "speaker_profile_edition_created_idx" ON "SpeakerProfile"("conferenceEditionId", "createdAt");

-- AddForeignKey
ALTER TABLE "SpeakerProfile" ADD CONSTRAINT "SpeakerProfile_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES "ConferenceMembership"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SpeakerProfile" ADD CONSTRAINT "SpeakerProfile_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

