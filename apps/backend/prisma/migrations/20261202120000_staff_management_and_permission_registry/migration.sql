-- CreateEnum
CREATE TYPE "StaffTier" AS ENUM ('CHAIRPERSON', 'DIRECTOR', 'MANAGER', 'COORDINATOR', 'OPERATIONS', 'SUPPORT');

-- CreateEnum
CREATE TYPE "PermissionRiskLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- AlterTable
ALTER TABLE "ConferenceMembership"
ADD COLUMN "permissionsVersion" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Permission"
ADD COLUMN "name" VARCHAR(140),
ADD COLUMN "category" VARCHAR(80) NOT NULL DEFAULT 'General',
ADD COLUMN "module" VARCHAR(64) NOT NULL DEFAULT 'general',
ADD COLUMN "riskLevel" "PermissionRiskLevel" NOT NULL DEFAULT 'LOW',
ADD COLUMN "assignableToStaff" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "deprecated" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "permission_category_module_idx" ON "Permission"("category", "module");

-- CreateTable
CREATE TABLE "StaffProfile" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "membershipId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "firstName" VARCHAR(100) NOT NULL,
    "lastName" VARCHAR(100),
    "designation" VARCHAR(160),
    "department" VARCHAR(160),
    "staffTier" "StaffTier" NOT NULL DEFAULT 'COORDINATOR',
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "linkedinUrl" VARCHAR(2048),
    "academicProfileUrl" VARCHAR(2048),
    "googleScholarUrl" VARCHAR(2048),
    "showOnMobileApp" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "StaffProfile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "staff_profile_membership_key" ON "StaffProfile"("membershipId");

-- CreateIndex
CREATE UNIQUE INDEX "staff_profile_membership_edition_key" ON "StaffProfile"("membershipId", "conferenceEditionId");

-- CreateIndex
CREATE UNIQUE INDEX "staff_profile_id_edition_key" ON "StaffProfile"("id", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "staff_profile_edition_order_idx" ON "StaffProfile"("conferenceEditionId", "displayOrder", "createdAt");

-- CreateIndex
CREATE INDEX "staff_profile_edition_active_tier_idx" ON "StaffProfile"("conferenceEditionId", "isActive", "staffTier");

-- CreateIndex
CREATE INDEX "staff_profile_edition_department_idx" ON "StaffProfile"("conferenceEditionId", "department");

-- AddForeignKey
ALTER TABLE "StaffProfile" ADD CONSTRAINT "StaffProfile_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES "ConferenceMembership"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffProfile" ADD CONSTRAINT "StaffProfile_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
