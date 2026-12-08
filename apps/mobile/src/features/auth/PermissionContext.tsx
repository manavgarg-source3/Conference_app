import React, { createContext, useContext, useMemo } from 'react';
import { useAuth, isMembershipStaffEligible, type AuthContextType } from './AuthContext';
import type { MembershipRole } from '../../types/conference';
import type {
  EffectivePermissionsResponse,
  PermissionMetadataDto,
  StaffProfileSummary,
} from '../../types/permissions';

export interface StaffPermissionContextType {
  activeConferenceEditionId: string | null;
  membershipId: string | null;
  membershipType: string | null;
  isStaff: boolean;
  isStaffActive: boolean;
  staffProfile: StaffProfileSummary | null;
  roles: MembershipRole[];
  permissionCodes: string[];
  permissionsMetadata: PermissionMetadataDto[];
  permissionsMetadataMap: Record<string, PermissionMetadataDto>;
  effectivePermissions: EffectivePermissionsResponse | null;
  permissionsLoading: boolean;
  permissionsError: string | null;
  permissionsVersion: number;
  hasPermission: (permissionCode: string) => boolean;
  hasAnyPermission: (permissionCodes: readonly string[]) => boolean;
  hasAllPermissions: (permissionCodes: readonly string[]) => boolean;
  refreshPermissions: () => Promise<void>;
}

const PermissionContext = createContext<StaffPermissionContextType | undefined>(undefined);

function derivePermissionStateFromAuth(auth: AuthContextType): StaffPermissionContextType {
  const membership = auth.selectedMembership;
  const effective = auth.effectivePermissions ?? null;
  const staffProfile =
    auth.staffProfile ?? effective?.staffProfile ?? membership?.staffProfile ?? null;

  const isStaff =
    typeof auth.isStaff === 'boolean'
      ? auth.isStaff
      : isMembershipStaffEligible(membership, effective);

  const isStaffActive =
    typeof auth.isStaffActive === 'boolean'
      ? auth.isStaffActive
      : Boolean(
          membership &&
            membership.status === 'ACTIVE' &&
            isStaff &&
            !auth.permissionsError &&
            (!staffProfile || staffProfile.isActive)
        );

  const permissionCodes =
    !membership || membership.status !== 'ACTIVE' || !isStaffActive || auth.permissionsError
      ? []
      : effective
        ? effective.permissionCodes
        : auth.permissionsLoading
          ? []
          : membership.permissionCodes ?? [];

  const permissionSet = new Set(permissionCodes);

  const hasPermission = (permissionCode: string): boolean => {
    if (!permissionCode) return false;
    if (auth.hasPermission) {
      return Boolean(auth.hasPermission(permissionCode));
    }
    return permissionSet.has(permissionCode);
  };

  const hasAnyPermission = (codes: readonly string[]): boolean => {
    if (!codes || codes.length === 0) return false;
    if (auth.hasAnyPermission) {
      return Boolean(auth.hasAnyPermission(codes));
    }
    return codes.some((code) => hasPermission(code));
  };

  const hasAllPermissions = (codes: readonly string[]): boolean => {
    if (!codes || codes.length === 0) return false;
    if (auth.hasAllPermissions) {
      return Boolean(auth.hasAllPermissions(codes));
    }
    return codes.every((code) => hasPermission(code));
  };

  return {
    activeConferenceEditionId: membership?.conferenceEditionId ?? null,
    membershipId: membership?.id ?? null,
    membershipType: effective?.membershipType ?? membership?.membershipType ?? null,
    isStaff,
    isStaffActive,
    staffProfile,
    roles: effective?.roles ?? membership?.roles ?? [],
    permissionCodes,
    permissionsMetadata: effective?.permissionsMetadata ?? [],
    permissionsMetadataMap: Object.fromEntries(
      (effective?.permissionsMetadata ?? []).map((meta) => [meta.key, meta])
    ),
    effectivePermissions: effective,
    permissionsLoading: Boolean(auth.permissionsLoading),
    permissionsError: auth.permissionsError ?? null,
    permissionsVersion:
      auth.permissionsVersion ??
      effective?.permissionsVersion ??
      membership?.permissionsVersion ??
      0,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    refreshPermissions: auth.refreshPermissions ?? (async () => {}),
  };
}

export const PermissionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const auth = useAuth();

  const value = useMemo(() => derivePermissionStateFromAuth(auth), [auth]);

  return <PermissionContext.Provider value={value}>{children}</PermissionContext.Provider>;
};

/**
 * Consume effective staff permissions for the active conference edition.
 * Safely falls back to AuthContext when rendered in isolated tests without PermissionProvider.
 */
export const useStaffPermissions = (): StaffPermissionContextType => {
  const permCtx = useContext(PermissionContext);
  const auth = useAuth();
  return useMemo(() => permCtx ?? derivePermissionStateFromAuth(auth), [permCtx, auth]);
};
