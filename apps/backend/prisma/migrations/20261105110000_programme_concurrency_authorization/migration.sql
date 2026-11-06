CREATE TABLE "ProgrammeTrackChair" (
    "membershipId" UUID NOT NULL,
    "trackId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProgrammeTrackChair_pkey" PRIMARY KEY ("membershipId", "trackId")
);

CREATE INDEX "programme_track_chair_track_edition_idx"
    ON "ProgrammeTrackChair"("trackId", "conferenceEditionId");
CREATE INDEX "programme_track_chair_membership_edition_idx"
    ON "ProgrammeTrackChair"("membershipId", "conferenceEditionId");

ALTER TABLE "ProgrammeTrackChair"
    ADD CONSTRAINT "ProgrammeTrackChair_membershipId_conferenceEditionId_fkey"
    FOREIGN KEY ("membershipId", "conferenceEditionId")
    REFERENCES "ConferenceMembership"("id", "conferenceEditionId")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProgrammeTrackChair"
    ADD CONSTRAINT "ProgrammeTrackChair_trackId_conferenceEditionId_fkey"
    FOREIGN KEY ("trackId", "conferenceEditionId")
    REFERENCES "ProgrammeTrack"("id", "conferenceEditionId")
    ON DELETE CASCADE ON UPDATE CASCADE;
