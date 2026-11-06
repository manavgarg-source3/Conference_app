CREATE UNIQUE INDEX "event_attendance_id_edition_key" ON "EventAttendance"("id", "conferenceEditionId");
CREATE TABLE "AttendanceTokenUse" (
    "id" UUID NOT NULL,
    "tokenHash" CHAR(64) NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "attendanceId" UUID NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AttendanceTokenUse_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AttendanceTokenUse_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AttendanceTokenUse_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES "ConferenceMembership"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AttendanceTokenUse_attendanceId_conferenceEditionId_fkey" FOREIGN KEY ("attendanceId", "conferenceEditionId") REFERENCES "EventAttendance"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "attendance_token_use_hash_key" ON "AttendanceTokenUse"("tokenHash");
CREATE INDEX "AttendanceTokenUse_expiresAt_idx" ON "AttendanceTokenUse"("expiresAt");
CREATE INDEX "AttendanceTokenUse_conferenceEditionId_membershipId_idx" ON "AttendanceTokenUse"("conferenceEditionId", "membershipId");
