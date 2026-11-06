CREATE TYPE "AttendanceMethod" AS ENUM ('QR_SCAN', 'MANUAL');
CREATE TYPE "SessionAttendanceStatus" AS ENUM ('PRESENT', 'ABSENT', 'LATE', 'EXCUSED');
CREATE TABLE "EventAttendance" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "checkInAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "checkOutAt" TIMESTAMPTZ(3),
    "checkInMethod" "AttendanceMethod" NOT NULL,
    "checkOutMethod" "AttendanceMethod",
    "checkInOperatorMembershipId" UUID,
    "checkOutOperatorMembershipId" UUID,
    "status" VARCHAR(24) NOT NULL DEFAULT 'CHECKED_IN',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "EventAttendance_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "EventAttendance_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "EventAttendance_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES "ConferenceMembership"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "event_attendance_one_open_visit_key" ON "EventAttendance"("membershipId", "conferenceEditionId") WHERE "checkOutAt" IS NULL;
CREATE INDEX "EventAttendance_conferenceEditionId_checkInAt_idx" ON "EventAttendance"("conferenceEditionId", "checkInAt");
CREATE INDEX "EventAttendance_membershipId_checkInAt_idx" ON "EventAttendance"("membershipId", "checkInAt");
CREATE TABLE "SessionAttendance" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "status" "SessionAttendanceStatus" NOT NULL DEFAULT 'PRESENT',
    "checkInAt" TIMESTAMPTZ(3),
    "checkOutAt" TIMESTAMPTZ(3),
    "checkInMethod" "AttendanceMethod",
    "operatorMembershipId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "SessionAttendance_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "SessionAttendance_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SessionAttendance_sessionId_conferenceEditionId_fkey" FOREIGN KEY ("sessionId", "conferenceEditionId") REFERENCES "Session"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SessionAttendance_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES "ConferenceMembership"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "session_attendance_session_membership_key" ON "SessionAttendance"("sessionId", "membershipId");
CREATE INDEX "SessionAttendance_conferenceEditionId_status_idx" ON "SessionAttendance"("conferenceEditionId", "status");
