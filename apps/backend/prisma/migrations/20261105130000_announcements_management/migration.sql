CREATE TYPE "AnnouncementPriority" AS ENUM ('NORMAL', 'IMPORTANT', 'URGENT');
CREATE TYPE "AnnouncementStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED', 'CANCELLED');
CREATE TYPE "AnnouncementAudienceType" AS ENUM ('ALL_MEMBERS', 'PARTICIPANTS', 'SPEAKERS', 'VOLUNTEERS', 'ORGANIZERS', 'TRACK_SPECIFIC');

CREATE TABLE "Announcement" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "authorMembershipId" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "summary" VARCHAR(300),
    "body" TEXT NOT NULL,
    "priority" "AnnouncementPriority" NOT NULL DEFAULT 'NORMAL',
    "status" "AnnouncementStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "scheduledAt" TIMESTAMPTZ(3),
    "publishedAt" TIMESTAMPTZ(3),
    "expiresAt" TIMESTAMPTZ(3),
    "archivedAt" TIMESTAMPTZ(3),
    CONSTRAINT "Announcement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AnnouncementAudience" (
    "announcementId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "audience" "AnnouncementAudienceType" NOT NULL,
    CONSTRAINT "AnnouncementAudience_pkey" PRIMARY KEY ("announcementId", "audience")
);

CREATE TABLE "AnnouncementTrack" (
    "announcementId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "trackId" UUID NOT NULL,
    CONSTRAINT "AnnouncementTrack_pkey" PRIMARY KEY ("announcementId", "trackId")
);

CREATE TABLE "AnnouncementRecipient" (
    "announcementId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" TIMESTAMPTZ(3),
    CONSTRAINT "AnnouncementRecipient_pkey" PRIMARY KEY ("announcementId", "membershipId")
);

CREATE UNIQUE INDEX "announcement_id_edition_key" ON "Announcement"("id", "conferenceEditionId");
CREATE INDEX "announcement_edition_status_created_idx" ON "Announcement"("conferenceEditionId", "status", "createdAt");
CREATE INDEX "announcement_edition_scheduled_idx" ON "Announcement"("conferenceEditionId", "scheduledAt");
CREATE INDEX "announcement_edition_published_idx" ON "Announcement"("conferenceEditionId", "publishedAt");
CREATE INDEX "announcement_edition_expiry_idx" ON "Announcement"("conferenceEditionId", "expiresAt");
CREATE INDEX "announcement_audience_edition_idx" ON "AnnouncementAudience"("conferenceEditionId", "audience");
CREATE INDEX "announcement_track_track_edition_idx" ON "AnnouncementTrack"("trackId", "conferenceEditionId");
CREATE INDEX "announcement_recipient_membership_read_idx" ON "AnnouncementRecipient"("membershipId", "conferenceEditionId", "readAt");
CREATE INDEX "announcement_recipient_edition_read_idx" ON "AnnouncementRecipient"("conferenceEditionId", "announcementId", "readAt");

ALTER TABLE "Announcement"
  ADD CONSTRAINT "Announcement_edition_org_fkey"
  FOREIGN KEY ("conferenceEditionId", "organizationId") REFERENCES "ConferenceEdition"("id", "organizationId")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Announcement"
  ADD CONSTRAINT "Announcement_author_edition_fkey"
  FOREIGN KEY ("authorMembershipId", "conferenceEditionId") REFERENCES "ConferenceMembership"("id", "conferenceEditionId")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AnnouncementAudience"
  ADD CONSTRAINT "AnnouncementAudience_announcement_edition_fkey"
  FOREIGN KEY ("announcementId", "conferenceEditionId") REFERENCES "Announcement"("id", "conferenceEditionId")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AnnouncementTrack"
  ADD CONSTRAINT "AnnouncementTrack_announcement_edition_fkey"
  FOREIGN KEY ("announcementId", "conferenceEditionId") REFERENCES "Announcement"("id", "conferenceEditionId")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AnnouncementTrack"
  ADD CONSTRAINT "AnnouncementTrack_track_edition_fkey"
  FOREIGN KEY ("trackId", "conferenceEditionId") REFERENCES "ProgrammeTrack"("id", "conferenceEditionId")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AnnouncementRecipient"
  ADD CONSTRAINT "AnnouncementRecipient_announcement_edition_fkey"
  FOREIGN KEY ("announcementId", "conferenceEditionId") REFERENCES "Announcement"("id", "conferenceEditionId")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AnnouncementRecipient"
  ADD CONSTRAINT "AnnouncementRecipient_membership_edition_fkey"
  FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES "ConferenceMembership"("id", "conferenceEditionId")
  ON DELETE CASCADE ON UPDATE CASCADE;
