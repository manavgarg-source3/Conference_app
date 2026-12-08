import type { StaffTier } from './permissions';

export const STAFF_TIERS: readonly StaffTier[] = [
  'CHAIRPERSON',
  'DIRECTOR',
  'MANAGER',
  'COORDINATOR',
  'OPERATIONS',
  'SUPPORT',
];

export const STAFF_TIER_LABELS: Record<StaffTier, string> = {
  CHAIRPERSON: 'Chairperson',
  DIRECTOR: 'Director',
  MANAGER: 'Manager',
  COORDINATOR: 'Coordinator',
  OPERATIONS: 'Operations',
  SUPPORT: 'Support',
};

export interface StaffRoleSummary {
  id: string;
  code: string;
  name: string;
  isSystemRole: boolean;
  isActive: boolean;
}

export interface StaffDirectoryItem {
  membershipId: string;
  userId: string;
  registrationId: string;
  firstName: string;
  lastName: string | null;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  designation: string | null;
  department: string | null;
  staffTier: StaffTier;
  displayOrder: number;
  linkedinUrl: string | null;
  academicProfileUrl: string | null;
  googleScholarUrl: string | null;
  showOnMobileApp: boolean;
  isActive: boolean;
  membershipStatus: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
  accountStatus: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
  emailVerified: boolean;
  invitationStatus: 'PENDING' | 'SENT' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED' | null;
  roles: StaffRoleSummary[];
  effectivePermissionCount: number;
  overrideCount: number;
  version: number;
  permissionsVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface StaffSummaryMetrics {
  total: number;
  active: number;
  pending: number;
  inactive: number;
  visibleOnMobileApp: number;
  departments: string[];
  roles: Array<{ code: string; name: string }>;
}

export interface StaffListFilters {
  page?: number;
  limit?: number;
  search?: string;
  role?: string;
  tier?: StaffTier | '';
  department?: string;
  status?: 'ACTIVE' | 'PENDING' | 'INACTIVE' | '';
  sortBy?: 'displayOrder' | 'name' | 'createdAt' | 'registrationId';
  sortOrder?: 'asc' | 'desc';
}

export interface StaffListResponse {
  items: StaffDirectoryItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: StaffSummaryMetrics;
}

export interface StaffAuditLogItem {
  id: string;
  action: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actorUser: { id: string; name: string; email: string } | null;
}

export interface StaffDetailResponse {
  staff: StaffDirectoryItem;
  auditLogs: StaffAuditLogItem[];
}

export interface CreateStaffPayload {
  firstName: string;
  lastName?: string | null;
  email: string;
  registrationId?: string;
  phone?: string | null;
  accountSetupMode: 'INVITATION' | 'PASSWORD';
  password?: string;
  designation?: string | null;
  department?: string | null;
  staffTier: StaffTier;
  roleCode?: string;
  displayOrder?: number;
  linkedinUrl?: string | null;
  academicProfileUrl?: string | null;
  googleScholarUrl?: string | null;
  showOnMobileApp: boolean;
}

export interface UpdateStaffPayload {
  firstName?: string;
  lastName?: string | null;
  phone?: string | null;
  designation?: string | null;
  department?: string | null;
  staffTier?: StaffTier;
  roleCode?: string;
  displayOrder?: number;
  linkedinUrl?: string | null;
  academicProfileUrl?: string | null;
  googleScholarUrl?: string | null;
  showOnMobileApp?: boolean;
  expectedVersion?: number;
}

export interface PermissionRegistryEntryDto {
  id: string;
  key: string;
  code: string;
  name: string;
  description: string;
  category: string;
  module: string;
  action: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  assignableToStaff: boolean;
  deprecated: boolean;
}

export interface PermissionCategoryGroupDto {
  category: string;
  module: string;
  label: string;
  permissions: PermissionRegistryEntryDto[];
}

export interface StaffPermissionsResponse {
  staff: StaffDirectoryItem;
  conferenceEdition: { id: string; name: string; editionCode: string } | null;
  permissionsVersion: number;
  assignedRoleCodes: string[];
  availableRoles: Array<{
    id: string;
    code: string;
    name: string;
    description: string | null;
    isSystemRole: boolean;
    permissionCodes: string[];
  }>;
  inheritedPermissions: string[];
  grantedPermissions: string[];
  deniedPermissions: string[];
  effectivePermissions: string[];
  categories: PermissionCategoryGroupDto[];
  actorPermissionCodes: string[];
  auditLogs: StaffAuditLogItem[];
}

export type PermissionOverrideEffect = 'GRANT' | 'DENY' | 'RESET';

export interface UpdateStaffPermissionsPayload {
  roleCodes?: string[];
  overrides: Array<{
    permissionCode: string;
    effect: PermissionOverrideEffect;
    reason?: string;
  }>;
  reason?: string;
  expectedPermissionsVersion?: number;
}
