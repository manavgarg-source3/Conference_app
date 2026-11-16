-- CreateTable
CREATE TABLE "SessionBookmark" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SessionBookmark_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "session_bookmark_membership_edition_idx" ON "SessionBookmark"("membershipId", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "session_bookmark_edition_session_idx" ON "SessionBookmark"("conferenceEditionId", "sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "session_bookmark_session_membership_key" ON "SessionBookmark"("sessionId", "membershipId");

-- AddForeignKey
ALTER TABLE "SessionBookmark" ADD CONSTRAINT "SessionBookmark_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionBookmark" ADD CONSTRAINT "SessionBookmark_sessionId_conferenceEditionId_fkey" FOREIGN KEY ("sessionId", "conferenceEditionId") REFERENCES "Session"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionBookmark" ADD CONSTRAINT "SessionBookmark_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES "ConferenceMembership"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;
