-- CreateEnum
CREATE TYPE "VolunteerStatus" AS ENUM ('INVITED', 'ACTIVE', 'INACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "VolunteerTeamRole" AS ENUM ('MEMBER', 'COORDINATOR', 'LEAD');

-- CreateEnum
CREATE TYPE "VolunteerDutyPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "VolunteerShiftStatus" AS ENUM ('DRAFT', 'OPEN', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "VolunteerAssignmentStatus" AS ENUM ('ASSIGNED', 'CONFIRMED', 'DECLINED', 'CANCELLED', 'COMPLETED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "VolunteerShiftAttendanceStatus" AS ENUM ('PRESENT', 'LATE', 'ABSENT', 'EXCUSED');

-- CreateTable
CREATE TABLE "VolunteerProfile" (
    "id" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "status" "VolunteerStatus" NOT NULL DEFAULT 'ACTIVE',
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferredDutyAreas" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "availabilityNotes" TEXT,
    "emergencyContactName" VARCHAR(200),
    "emergencyContactPhone" VARCHAR(40),
    "adminNotes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "VolunteerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VolunteerTeam" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "description" TEXT,
    "coordinatorMembershipId" UUID,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "VolunteerTeam_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VolunteerTeamMember" (
    "id" UUID NOT NULL,
    "teamId" UUID NOT NULL,
    "volunteerProfileId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "role" "VolunteerTeamRole" NOT NULL DEFAULT 'MEMBER',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "joinedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMPTZ(3),
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "VolunteerTeamMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VolunteerDuty" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "teamId" UUID,
    "name" VARCHAR(200) NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "description" TEXT,
    "venueId" UUID,
    "roomId" UUID,
    "requiredSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "requiredVolunteerCount" INTEGER NOT NULL DEFAULT 1,
    "priority" "VolunteerDutyPriority" NOT NULL DEFAULT 'NORMAL',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "VolunteerDuty_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VolunteerShift" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "dutyId" UUID NOT NULL,
    "venueId" UUID,
    "roomId" UUID,
    "locationDetails" TEXT,
    "startTime" TIMESTAMPTZ(3) NOT NULL,
    "endTime" TIMESTAMPTZ(3) NOT NULL,
    "timezone" VARCHAR(64) NOT NULL,
    "requiredVolunteerCount" INTEGER NOT NULL DEFAULT 1,
    "status" "VolunteerShiftStatus" NOT NULL DEFAULT 'SCHEDULED',
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "VolunteerShift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VolunteerShiftAssignment" (
    "id" UUID NOT NULL,
    "shiftId" UUID NOT NULL,
    "volunteerProfileId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "status" "VolunteerAssignmentStatus" NOT NULL DEFAULT 'ASSIGNED',
    "assignedById" UUID,
    "assignedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmedAt" TIMESTAMPTZ(3),
    "declinedAt" TIMESTAMPTZ(3),
    "declineReason" TEXT,
    "isCapacityOverride" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "VolunteerShiftAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VolunteerShiftAttendance" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "shiftAssignmentId" UUID NOT NULL,
    "volunteerProfileId" UUID NOT NULL,
    "shiftId" UUID NOT NULL,
    "status" "VolunteerShiftAttendanceStatus" NOT NULL DEFAULT 'PRESENT',
    "checkInTime" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "checkOutTime" TIMESTAMPTZ(3),
    "checkInMethod" "AttendanceMethod" NOT NULL DEFAULT 'MANUAL',
    "checkOutMethod" "AttendanceMethod",
    "verifiedById" UUID,
    "correctionReason" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "VolunteerShiftAttendance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "volunteer_profile_membership_key" ON "VolunteerProfile"("membershipId");
CREATE UNIQUE INDEX "volunteer_profile_membership_edition_key" ON "VolunteerProfile"("membershipId", "conferenceEditionId");
CREATE UNIQUE INDEX "volunteer_profile_id_edition_key" ON "VolunteerProfile"("id", "conferenceEditionId");
CREATE INDEX "volunteer_profile_edition_status_idx" ON "VolunteerProfile"("conferenceEditionId", "status");
CREATE INDEX "volunteer_profile_edition_created_idx" ON "VolunteerProfile"("conferenceEditionId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "volunteer_team_edition_code_key" ON "VolunteerTeam"("conferenceEditionId", "code");
CREATE UNIQUE INDEX "volunteer_team_edition_name_key" ON "VolunteerTeam"("conferenceEditionId", "name");
CREATE UNIQUE INDEX "volunteer_team_id_edition_key" ON "VolunteerTeam"("id", "conferenceEditionId");
CREATE INDEX "volunteer_team_edition_active_idx" ON "VolunteerTeam"("conferenceEditionId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "volunteer_team_member_team_volunteer_key" ON "VolunteerTeamMember"("teamId", "volunteerProfileId");
CREATE UNIQUE INDEX "volunteer_team_member_id_edition_key" ON "VolunteerTeamMember"("id", "conferenceEditionId");
CREATE INDEX "volunteer_team_member_edition_volunteer_idx" ON "VolunteerTeamMember"("conferenceEditionId", "volunteerProfileId", "isActive");
CREATE INDEX "volunteer_team_member_team_active_idx" ON "VolunteerTeamMember"("teamId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "volunteer_duty_edition_code_key" ON "VolunteerDuty"("conferenceEditionId", "code");
CREATE UNIQUE INDEX "volunteer_duty_edition_name_key" ON "VolunteerDuty"("conferenceEditionId", "name");
CREATE UNIQUE INDEX "volunteer_duty_id_edition_key" ON "VolunteerDuty"("id", "conferenceEditionId");
CREATE INDEX "volunteer_duty_edition_active_idx" ON "VolunteerDuty"("conferenceEditionId", "isActive");
CREATE INDEX "volunteer_duty_team_active_idx" ON "VolunteerDuty"("teamId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "volunteer_shift_id_edition_key" ON "VolunteerShift"("id", "conferenceEditionId");
CREATE INDEX "volunteer_shift_edition_status_idx" ON "VolunteerShift"("conferenceEditionId", "status");
CREATE INDEX "volunteer_shift_edition_time_idx" ON "VolunteerShift"("conferenceEditionId", "startTime", "endTime");
CREATE INDEX "volunteer_shift_duty_time_idx" ON "VolunteerShift"("dutyId", "startTime");

-- CreateIndex
CREATE UNIQUE INDEX "volunteer_shift_assignment_shift_volunteer_key" ON "VolunteerShiftAssignment"("shiftId", "volunteerProfileId");
CREATE UNIQUE INDEX "volunteer_shift_assignment_id_edition_key" ON "VolunteerShiftAssignment"("id", "conferenceEditionId");
CREATE INDEX "volunteer_shift_assignment_edition_status_idx" ON "VolunteerShiftAssignment"("conferenceEditionId", "status");
CREATE INDEX "volunteer_shift_assignment_volunteer_edition_status_idx" ON "VolunteerShiftAssignment"("volunteerProfileId", "conferenceEditionId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "volunteer_shift_attendance_assignment_key" ON "VolunteerShiftAttendance"("shiftAssignmentId");
CREATE UNIQUE INDEX "volunteer_shift_attendance_assignment_edition_key" ON "VolunteerShiftAttendance"("shiftAssignmentId", "conferenceEditionId");
CREATE UNIQUE INDEX "volunteer_shift_attendance_id_edition_key" ON "VolunteerShiftAttendance"("id", "conferenceEditionId");
CREATE INDEX "volunteer_shift_attendance_edition_status_idx" ON "VolunteerShiftAttendance"("conferenceEditionId", "status", "checkInTime");
CREATE INDEX "volunteer_shift_attendance_volunteer_edition_idx" ON "VolunteerShiftAttendance"("volunteerProfileId", "conferenceEditionId");
CREATE INDEX "volunteer_shift_attendance_shift_edition_idx" ON "VolunteerShiftAttendance"("shiftId", "conferenceEditionId");

-- AddForeignKey
ALTER TABLE "VolunteerProfile" ADD CONSTRAINT "VolunteerProfile_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES "ConferenceMembership"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VolunteerProfile" ADD CONSTRAINT "VolunteerProfile_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VolunteerTeam" ADD CONSTRAINT "VolunteerTeam_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VolunteerTeam" ADD CONSTRAINT "VolunteerTeam_coordinatorMembershipId_conferenceEditionId_fkey" FOREIGN KEY ("coordinatorMembershipId", "conferenceEditionId") REFERENCES "ConferenceMembership"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VolunteerTeamMember" ADD CONSTRAINT "VolunteerTeamMember_teamId_conferenceEditionId_fkey" FOREIGN KEY ("teamId", "conferenceEditionId") REFERENCES "VolunteerTeam"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VolunteerTeamMember" ADD CONSTRAINT "VolunteerTeamMember_volunteerProfileId_conferenceEditionId_fkey" FOREIGN KEY ("volunteerProfileId", "conferenceEditionId") REFERENCES "VolunteerProfile"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VolunteerTeamMember" ADD CONSTRAINT "VolunteerTeamMember_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VolunteerDuty" ADD CONSTRAINT "VolunteerDuty_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VolunteerDuty" ADD CONSTRAINT "VolunteerDuty_teamId_conferenceEditionId_fkey" FOREIGN KEY ("teamId", "conferenceEditionId") REFERENCES "VolunteerTeam"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VolunteerDuty" ADD CONSTRAINT "VolunteerDuty_venueId_conferenceEditionId_fkey" FOREIGN KEY ("venueId", "conferenceEditionId") REFERENCES "Venue"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VolunteerDuty" ADD CONSTRAINT "VolunteerDuty_roomId_conferenceEditionId_fkey" FOREIGN KEY ("roomId", "conferenceEditionId") REFERENCES "Room"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VolunteerShift" ADD CONSTRAINT "VolunteerShift_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VolunteerShift" ADD CONSTRAINT "VolunteerShift_dutyId_conferenceEditionId_fkey" FOREIGN KEY ("dutyId", "conferenceEditionId") REFERENCES "VolunteerDuty"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VolunteerShift" ADD CONSTRAINT "VolunteerShift_venueId_conferenceEditionId_fkey" FOREIGN KEY ("venueId", "conferenceEditionId") REFERENCES "Venue"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VolunteerShift" ADD CONSTRAINT "VolunteerShift_roomId_conferenceEditionId_fkey" FOREIGN KEY ("roomId", "conferenceEditionId") REFERENCES "Room"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VolunteerShiftAssignment" ADD CONSTRAINT "VolunteerShiftAssignment_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VolunteerShiftAssignment" ADD CONSTRAINT "VolunteerShiftAssignment_shiftId_conferenceEditionId_fkey" FOREIGN KEY ("shiftId", "conferenceEditionId") REFERENCES "VolunteerShift"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VolunteerShiftAssignment" ADD CONSTRAINT "VolunteerShiftAssignment_volunteerProfileId_conferenceEditionId_fkey" FOREIGN KEY ("volunteerProfileId", "conferenceEditionId") REFERENCES "VolunteerProfile"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VolunteerShiftAssignment" ADD CONSTRAINT "VolunteerShiftAssignment_assignedById_conferenceEditionId_fkey" FOREIGN KEY ("assignedById", "conferenceEditionId") REFERENCES "ConferenceMembership"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VolunteerShiftAttendance" ADD CONSTRAINT "VolunteerShiftAttendance_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VolunteerShiftAttendance" ADD CONSTRAINT "VolunteerShiftAttendance_shiftAssignmentId_conferenceEditionId_fkey" FOREIGN KEY ("shiftAssignmentId", "conferenceEditionId") REFERENCES "VolunteerShiftAssignment"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VolunteerShiftAttendance" ADD CONSTRAINT "VolunteerShiftAttendance_volunteerProfileId_conferenceEditionId_fkey" FOREIGN KEY ("volunteerProfileId", "conferenceEditionId") REFERENCES "VolunteerProfile"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VolunteerShiftAttendance" ADD CONSTRAINT "VolunteerShiftAttendance_shiftId_conferenceEditionId_fkey" FOREIGN KEY ("shiftId", "conferenceEditionId") REFERENCES "VolunteerShift"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VolunteerShiftAttendance" ADD CONSTRAINT "VolunteerShiftAttendance_verifiedById_conferenceEditionId_fkey" FOREIGN KEY ("verifiedById", "conferenceEditionId") REFERENCES "ConferenceMembership"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

