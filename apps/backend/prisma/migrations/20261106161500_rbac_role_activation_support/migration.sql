-- AlterTable
ALTER TABLE "ConferenceRole" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;

-- CreateIndex
CREATE INDEX "conference_role_edition_active_idx" ON "ConferenceRole"("conferenceEditionId", "isActive");

