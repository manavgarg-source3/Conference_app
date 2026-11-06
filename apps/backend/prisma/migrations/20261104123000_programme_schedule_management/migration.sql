-- CreateEnum
CREATE TYPE "SessionType" AS ENUM ('KEYNOTE', 'WORKSHOP', 'PANEL', 'PRESENTATION', 'DISCUSSION', 'BREAK', 'OTHER');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'PUBLISHED', 'CANCELLED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "SpeakerSessionRole" AS ENUM ('KEYNOTE_SPEAKER', 'PRESENTER', 'PANELIST', 'MODERATOR', 'CO_SPEAKER', 'OTHER');

-- CreateTable
CREATE TABLE "ProgrammeTrack" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ProgrammeTrack_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Venue" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "address" TEXT,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Venue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Room" (
    "id" UUID NOT NULL,
    "venueId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "roomCode" VARCHAR(64) NOT NULL,
    "capacity" INTEGER,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Room_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "trackId" UUID,
    "roomId" UUID,
    "title" VARCHAR(255) NOT NULL,
    "shortDescription" VARCHAR(500),
    "description" TEXT,
    "sessionType" "SessionType" NOT NULL DEFAULT 'PRESENTATION',
    "sessionDate" DATE,
    "startTime" TIMESTAMPTZ(3),
    "endTime" TIMESTAMPTZ(3),
    "timezone" VARCHAR(64) NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'DRAFT',
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SessionSpeaker" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "speakerProfileId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "role" "SpeakerSessionRole" NOT NULL DEFAULT 'PRESENTER',
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "isModerator" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "SessionSpeaker_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "speaker_profile_id_edition_key" ON "SpeakerProfile"("id", "conferenceEditionId");

-- CreateIndex
CREATE UNIQUE INDEX "programme_track_edition_name_key" ON "ProgrammeTrack"("conferenceEditionId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "programme_track_id_edition_key" ON "ProgrammeTrack"("id", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "programme_track_edition_active_order_idx" ON "ProgrammeTrack"("conferenceEditionId", "isActive", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "venue_edition_name_key" ON "Venue"("conferenceEditionId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "venue_id_edition_key" ON "Venue"("id", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "venue_edition_active_idx" ON "Venue"("conferenceEditionId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "room_venue_code_key" ON "Room"("venueId", "roomCode");

-- CreateIndex
CREATE UNIQUE INDEX "room_id_edition_key" ON "Room"("id", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "room_edition_active_idx" ON "Room"("conferenceEditionId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "session_id_edition_key" ON "Session"("id", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "session_edition_status_idx" ON "Session"("conferenceEditionId", "status");

-- CreateIndex
CREATE INDEX "session_edition_date_idx" ON "Session"("conferenceEditionId", "sessionDate");

-- CreateIndex
CREATE INDEX "session_room_time_idx" ON "Session"("roomId", "startTime", "endTime");

-- CreateIndex
CREATE INDEX "session_track_idx" ON "Session"("trackId");

-- CreateIndex
CREATE UNIQUE INDEX "session_speaker_session_speaker_key" ON "SessionSpeaker"("sessionId", "speakerProfileId");

-- CreateIndex
CREATE INDEX "session_speaker_speaker_edition_idx" ON "SessionSpeaker"("speakerProfileId", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "session_speaker_edition_role_idx" ON "SessionSpeaker"("conferenceEditionId", "role");

-- AddForeignKey
ALTER TABLE "ProgrammeTrack" ADD CONSTRAINT "ProgrammeTrack_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Venue" ADD CONSTRAINT "Venue_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Room" ADD CONSTRAINT "Room_venueId_conferenceEditionId_fkey" FOREIGN KEY ("venueId", "conferenceEditionId") REFERENCES "Venue"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Room" ADD CONSTRAINT "Room_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_trackId_conferenceEditionId_fkey" FOREIGN KEY ("trackId", "conferenceEditionId") REFERENCES "ProgrammeTrack"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_roomId_conferenceEditionId_fkey" FOREIGN KEY ("roomId", "conferenceEditionId") REFERENCES "Room"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionSpeaker" ADD CONSTRAINT "SessionSpeaker_sessionId_conferenceEditionId_fkey" FOREIGN KEY ("sessionId", "conferenceEditionId") REFERENCES "Session"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionSpeaker" ADD CONSTRAINT "SessionSpeaker_speakerProfileId_conferenceEditionId_fkey" FOREIGN KEY ("speakerProfileId", "conferenceEditionId") REFERENCES "SpeakerProfile"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;

