export type StaffTier =
  | 'CHAIRPERSON'
  | 'DIRECTOR'
  | 'MANAGER'
  | 'COORDINATOR'
  | 'OPERATIONS'
  | 'SUPPORT';

export type PermissionRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface StaffProfileSummary {
  firstName: string;
  lastName: string | null;
  designation: string | null;
  department: string | null;
  staffTier: StaffTier;
  /** Strictly directory visibility — never grants administrative permissions. */
  showOnMobileApp: boolean;
  isActive: boolean;
}

export interface PermissionMetadataDto {
  key: string;
  name: string;
  category: string;
  module: string;
  riskLevel: PermissionRiskLevel;
}

export interface EffectivePermissionsResponse {
  userId: string;
  membershipId: string;
  registrationId: string;
  organizationId: string;
  conferenceEditionId: string;
  membershipType: string;
  isStaff: boolean;
  staffProfile: StaffProfileSummary | null;
  roles: Array<{ code: string; name: string }>;
  permissionCodes: string[];
  permissionsMetadata: PermissionMetadataDto[];
  permissionsVersion: number;
  evaluatedAt: string;
}
