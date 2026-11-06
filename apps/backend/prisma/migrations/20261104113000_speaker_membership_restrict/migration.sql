ALTER TABLE "SpeakerProfile"
  DROP CONSTRAINT "SpeakerProfile_membershipId_conferenceEditionId_fkey";

ALTER TABLE "SpeakerProfile"
  ADD CONSTRAINT "SpeakerProfile_membershipId_conferenceEditionId_fkey"
  FOREIGN KEY ("membershipId", "conferenceEditionId")
  REFERENCES "ConferenceMembership"("id", "conferenceEditionId")
  ON DELETE RESTRICT
  ON UPDATE CASCADE;
