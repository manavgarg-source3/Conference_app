-- CreateIndex
CREATE INDEX "audit_log_edition_organization_idx" ON "AuditLog"("conferenceEditionId", "organizationId");

-- CreateIndex
CREATE INDEX "invitation_membership_identity_idx" ON "Invitation"("conferenceMembershipId", "conferenceEditionId", "userId");

-- CreateIndex
CREATE INDEX "invitation_creator_edition_idx" ON "Invitation"("createdByMembershipId", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "membership_role_membership_edition_idx" ON "MembershipRole"("membershipId", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "membership_role_role_edition_idx" ON "MembershipRole"("conferenceRoleId", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "role_permission_role_edition_idx" ON "RolePermission"("conferenceRoleId", "conferenceEditionId");
