-- CreateEnum
CREATE TYPE "OrganizationStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "ConferenceSeriesStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "ConferenceEditionStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'LOCKED');

-- CreateEnum
CREATE TYPE "MembershipStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'CANCELLED');

-- CreateTable
CREATE TABLE "Organization" (
    "id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "logoUrl" VARCHAR(2048),
    "website" VARCHAR(2048),
    "contactEmail" VARCHAR(320),
    "status" "OrganizationStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConferenceSeries" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "slug" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "website" VARCHAR(2048),
    "status" "ConferenceSeriesStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ConferenceSeries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConferenceEdition" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "conferenceSeriesId" UUID NOT NULL,
    "name" VARCHAR(240) NOT NULL,
    "editionCode" VARCHAR(64) NOT NULL,
    "year" SMALLINT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "timezone" VARCHAR(64) NOT NULL,
    "venueName" VARCHAR(240),
    "venueAddress" TEXT,
    "status" "ConferenceEditionStatus" NOT NULL DEFAULT 'DRAFT',
    "configuration" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ConferenceEdition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "normalizedEmail" VARCHAR(320) NOT NULL,
    "emailVerifiedAt" TIMESTAMPTZ(3),
    "passwordHash" VARCHAR(255),
    "name" VARCHAR(200) NOT NULL,
    "phone" VARCHAR(32),
    "status" "UserStatus" NOT NULL DEFAULT 'PENDING',
    "lastLoginAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConferenceMembership" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "registrationId" VARCHAR(80) NOT NULL,
    "membershipType" VARCHAR(32) NOT NULL DEFAULT 'PARTICIPANT',
    "status" "MembershipStatus" NOT NULL DEFAULT 'PENDING',
    "joinedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ConferenceMembership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParticipantProfile" (
    "id" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "affiliation" VARCHAR(240),
    "designation" VARCHAR(160),
    "department" VARCHAR(200),
    "country" VARCHAR(100),
    "participantCategory" VARCHAR(80),
    "additionalProfileData" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ParticipantProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invitation" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "conferenceMembershipId" UUID NOT NULL,
    "tokenHash" CHAR(64) NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "acceptedAt" TIMESTAMPTZ(3),
    "revokedAt" TIMESTAMPTZ(3),
    "createdByMembershipId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Permission" (
    "id" UUID NOT NULL,
    "code" VARCHAR(120) NOT NULL,
    "description" VARCHAR(300) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Permission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConferenceRole" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "description" VARCHAR(300),
    "isSystemRole" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ConferenceRole_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MembershipRole" (
    "membershipId" UUID NOT NULL,
    "conferenceRoleId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,

    CONSTRAINT "MembershipRole_pkey" PRIMARY KEY ("membershipId","conferenceRoleId")
);

-- CreateTable
CREATE TABLE "RolePermission" (
    "conferenceRoleId" UUID NOT NULL,
    "permissionId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,

    CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("conferenceRoleId","permissionId")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL,
    "organizationId" UUID,
    "conferenceEditionId" UUID,
    "actorUserId" UUID,
    "action" VARCHAR(120) NOT NULL,
    "entityType" VARCHAR(120) NOT NULL,
    "entityId" VARCHAR(128),
    "metadata" JSONB,
    "ipAddress" INET,
    "userAgent" VARCHAR(1024),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organization_slug_key" ON "Organization"("slug");

-- CreateIndex
CREATE INDEX "organization_status_created_at_idx" ON "Organization"("status", "createdAt");

-- CreateIndex
CREATE INDEX "conference_series_organization_status_idx" ON "ConferenceSeries"("organizationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "conference_series_organization_slug_key" ON "ConferenceSeries"("organizationId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "conference_series_id_organization_key" ON "ConferenceSeries"("id", "organizationId");

-- CreateIndex
CREATE INDEX "conference_edition_organization_status_idx" ON "ConferenceEdition"("organizationId", "status");

-- CreateIndex
CREATE INDEX "conference_edition_series_year_idx" ON "ConferenceEdition"("conferenceSeriesId", "year");

-- CreateIndex
CREATE INDEX "conference_edition_date_range_idx" ON "ConferenceEdition"("startDate", "endDate");

-- CreateIndex
CREATE UNIQUE INDEX "conference_edition_series_code_key" ON "ConferenceEdition"("conferenceSeriesId", "editionCode");

-- CreateIndex
CREATE UNIQUE INDEX "conference_edition_id_organization_key" ON "ConferenceEdition"("id", "organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "user_normalized_email_key" ON "User"("normalizedEmail");

-- CreateIndex
CREATE INDEX "user_status_created_at_idx" ON "User"("status", "createdAt");

-- CreateIndex
CREATE INDEX "conference_membership_edition_status_idx" ON "ConferenceMembership"("conferenceEditionId", "status");

-- CreateIndex
CREATE INDEX "conference_membership_user_status_idx" ON "ConferenceMembership"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "conference_membership_user_edition_key" ON "ConferenceMembership"("userId", "conferenceEditionId");

-- CreateIndex
CREATE UNIQUE INDEX "conference_membership_registration_edition_key" ON "ConferenceMembership"("registrationId", "conferenceEditionId");

-- CreateIndex
CREATE UNIQUE INDEX "conference_membership_id_edition_key" ON "ConferenceMembership"("id", "conferenceEditionId");

-- CreateIndex
CREATE UNIQUE INDEX "conference_membership_id_edition_user_key" ON "ConferenceMembership"("id", "conferenceEditionId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "participant_profile_membership_key" ON "ParticipantProfile"("membershipId");

-- CreateIndex
CREATE UNIQUE INDEX "invitation_token_hash_key" ON "Invitation"("tokenHash");

-- CreateIndex
CREATE INDEX "invitation_membership_expiration_idx" ON "Invitation"("conferenceMembershipId", "expiresAt");

-- CreateIndex
CREATE INDEX "invitation_user_expiration_idx" ON "Invitation"("userId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "permission_code_key" ON "Permission"("code");

-- CreateIndex
CREATE INDEX "conference_role_edition_system_idx" ON "ConferenceRole"("conferenceEditionId", "isSystemRole");

-- CreateIndex
CREATE UNIQUE INDEX "conference_role_edition_code_key" ON "ConferenceRole"("conferenceEditionId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "conference_role_id_edition_key" ON "ConferenceRole"("id", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "membership_role_role_idx" ON "MembershipRole"("conferenceRoleId");

-- CreateIndex
CREATE INDEX "membership_role_edition_idx" ON "MembershipRole"("conferenceEditionId");

-- CreateIndex
CREATE INDEX "role_permission_permission_idx" ON "RolePermission"("permissionId");

-- CreateIndex
CREATE INDEX "role_permission_edition_idx" ON "RolePermission"("conferenceEditionId");

-- CreateIndex
CREATE INDEX "audit_log_organization_created_idx" ON "AuditLog"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_log_edition_created_idx" ON "AuditLog"("conferenceEditionId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_log_actor_created_idx" ON "AuditLog"("actorUserId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_log_entity_idx" ON "AuditLog"("entityType", "entityId");

-- AddForeignKey
ALTER TABLE "ConferenceSeries" ADD CONSTRAINT "ConferenceSeries_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConferenceEdition" ADD CONSTRAINT "ConferenceEdition_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConferenceEdition" ADD CONSTRAINT "ConferenceEdition_conferenceSeriesId_organizationId_fkey" FOREIGN KEY ("conferenceSeriesId", "organizationId") REFERENCES "ConferenceSeries"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConferenceMembership" ADD CONSTRAINT "ConferenceMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConferenceMembership" ADD CONSTRAINT "ConferenceMembership_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParticipantProfile" ADD CONSTRAINT "ParticipantProfile_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "ConferenceMembership"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_conferenceMembershipId_conferenceEditionId_user_fkey" FOREIGN KEY ("conferenceMembershipId", "conferenceEditionId", "userId") REFERENCES "ConferenceMembership"("id", "conferenceEditionId", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_createdByMembershipId_conferenceEditionId_fkey" FOREIGN KEY ("createdByMembershipId", "conferenceEditionId") REFERENCES "ConferenceMembership"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConferenceRole" ADD CONSTRAINT "ConferenceRole_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipRole" ADD CONSTRAINT "MembershipRole_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES "ConferenceMembership"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipRole" ADD CONSTRAINT "MembershipRole_conferenceRoleId_conferenceEditionId_fkey" FOREIGN KEY ("conferenceRoleId", "conferenceEditionId") REFERENCES "ConferenceRole"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_conferenceRoleId_conferenceEditionId_fkey" FOREIGN KEY ("conferenceRoleId", "conferenceEditionId") REFERENCES "ConferenceRole"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_conferenceEditionId_organizationId_fkey" FOREIGN KEY ("conferenceEditionId", "organizationId") REFERENCES "ConferenceEdition"("id", "organizationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Keep canonical values and lifecycle invariants valid even for non-Prisma writers.
ALTER TABLE "Organization"
  ADD CONSTRAINT "organization_slug_canonical_check"
  CHECK ("slug" = lower(btrim("slug")) AND "slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

ALTER TABLE "ConferenceSeries"
  ADD CONSTRAINT "conference_series_slug_canonical_check"
  CHECK ("slug" = lower(btrim("slug")) AND "slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$');

ALTER TABLE "User"
  ADD CONSTRAINT "user_normalized_email_check"
  CHECK ("normalizedEmail" = lower(btrim("email")) AND "normalizedEmail" = btrim("normalizedEmail"));

ALTER TABLE "ConferenceEdition"
  ADD CONSTRAINT "conference_edition_date_range_check"
  CHECK ("startDate" <= "endDate"),
  ADD CONSTRAINT "conference_edition_timezone_nonempty_check"
  CHECK (length(btrim("timezone")) > 0);

ALTER TABLE "ConferenceMembership"
  ADD CONSTRAINT "conference_membership_registration_nonempty_check"
  CHECK (length(btrim("registrationId")) > 0),
  ADD CONSTRAINT "conference_membership_type_canonical_check"
  CHECK ("membershipType" = upper(btrim("membershipType")) AND length("membershipType") > 0);

ALTER TABLE "Invitation"
  ADD CONSTRAINT "invitation_token_hash_format_check"
  CHECK ("tokenHash" ~ '^[a-f0-9]{64}$'),
  ADD CONSTRAINT "invitation_expiration_check"
  CHECK ("expiresAt" > "createdAt"),
  ADD CONSTRAINT "invitation_single_terminal_state_check"
  CHECK (NOT ("acceptedAt" IS NOT NULL AND "revokedAt" IS NOT NULL));

ALTER TABLE "Permission"
  ADD CONSTRAINT "permission_code_format_check"
  CHECK ("code" ~ '^[a-z][a-z0-9]*([.][a-z][a-z0-9]*)*$');

ALTER TABLE "ConferenceRole"
  ADD CONSTRAINT "conference_role_code_format_check"
  CHECK ("code" ~ '^[A-Z][A-Z0-9_]*$');

ALTER TABLE "AuditLog"
  ADD CONSTRAINT "audit_log_scope_check"
  CHECK ("conferenceEditionId" IS NULL OR "organizationId" IS NOT NULL),
  ADD CONSTRAINT "audit_log_action_nonempty_check"
  CHECK (length(btrim("action")) > 0 AND length(btrim("entityType")) > 0);
