-- AlterTable: SpeakerProfile
ALTER TABLE "SpeakerProfile"
    ADD COLUMN "city" VARCHAR(120),
    ADD COLUMN "experience" TEXT,
    ADD COLUMN "speakerType" VARCHAR(80),
    ADD COLUMN "linkedinUrl" VARCHAR(2048);

-- Trigram indexes for smart speaker search
CREATE INDEX "speaker_profile_display_name_trgm_idx" ON "SpeakerProfile" USING gin ("displayName" gin_trgm_ops);
CREATE INDEX "speaker_profile_affiliation_trgm_idx" ON "SpeakerProfile" USING gin ("affiliation" gin_trgm_ops);
CREATE INDEX "speaker_profile_designation_trgm_idx" ON "SpeakerProfile" USING gin ("designation" gin_trgm_ops);
