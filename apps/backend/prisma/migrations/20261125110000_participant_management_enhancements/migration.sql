-- Enable pg_trgm for typo-tolerant smart participant search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateTable: ParticipantCategory
CREATE TABLE "ParticipantCategory" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "code" VARCHAR(60) NOT NULL,
    "description" VARCHAR(300),
    "color" VARCHAR(24),
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ParticipantCategory_pkey" PRIMARY KEY ("id")
);

-- AlterTable: ParticipantProfile
ALTER TABLE "ParticipantProfile"
    ADD COLUMN "city" VARCHAR(120),
    ADD COLUMN "gender" VARCHAR(32),
    ADD COLUMN "categoryId" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "participant_category_edition_code_key" ON "ParticipantCategory"("conferenceEditionId", "code");
CREATE UNIQUE INDEX "participant_category_edition_name_key" ON "ParticipantCategory"("conferenceEditionId", "name");
CREATE INDEX "participant_category_edition_active_order_idx" ON "ParticipantCategory"("conferenceEditionId", "isActive", "displayOrder");
CREATE INDEX "participant_profile_category_idx" ON "ParticipantProfile"("categoryId");

-- AddForeignKey
ALTER TABLE "ParticipantCategory" ADD CONSTRAINT "ParticipantCategory_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ParticipantProfile" ADD CONSTRAINT "ParticipantProfile_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ParticipantCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Trigram indexes for smart participant search
CREATE INDEX "user_name_trgm_idx" ON "User" USING gin ("name" gin_trgm_ops);
CREATE INDEX "user_normalized_email_trgm_idx" ON "User" USING gin ("normalizedEmail" gin_trgm_ops);
CREATE INDEX "user_phone_trgm_idx" ON "User" USING gin ("phone" gin_trgm_ops);
CREATE INDEX "conference_membership_registration_id_trgm_idx" ON "ConferenceMembership" USING gin ("registrationId" gin_trgm_ops);
CREATE INDEX "participant_profile_affiliation_trgm_idx" ON "ParticipantProfile" USING gin ("affiliation" gin_trgm_ops);
