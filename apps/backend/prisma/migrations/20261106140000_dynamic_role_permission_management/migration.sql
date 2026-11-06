-- CreateEnum
CREATE TYPE "PermissionOverrideEffect" AS ENUM ('GRANT', 'DENY');

-- CreateTable
CREATE TABLE "MembershipPermissionOverride" (
    "id" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "permissionId" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "effect" "PermissionOverrideEffect" NOT NULL,
    "grantedByMembershipId" UUID,
    "reason" VARCHAR(300),
    "expiresAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "MembershipPermissionOverride_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "membership_permission_override_edition_key" ON "MembershipPermissionOverride"("membershipId", "permissionId", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "membership_permission_override_membership_edition_idx" ON "MembershipPermissionOverride"("membershipId", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "membership_permission_override_permission_idx" ON "MembershipPermissionOverride"("permissionId");

-- CreateIndex
CREATE INDEX "membership_permission_override_edition_idx" ON "MembershipPermissionOverride"("conferenceEditionId");

-- CreateIndex
CREATE INDEX "membership_permission_override_expires_idx" ON "MembershipPermissionOverride"("expiresAt");

-- AddForeignKey
ALTER TABLE "MembershipPermissionOverride" ADD CONSTRAINT "MembershipPermissionOverride_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES "ConferenceMembership"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipPermissionOverride" ADD CONSTRAINT "MembershipPermissionOverride_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipPermissionOverride" ADD CONSTRAINT "MembershipPermissionOverride_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipPermissionOverride" ADD CONSTRAINT "MembershipPermissionOverride_grantedByMembershipId_fkey" FOREIGN KEY ("grantedByMembershipId") REFERENCES "ConferenceMembership"("id") ON DELETE SET NULL ON UPDATE CASCADE;

