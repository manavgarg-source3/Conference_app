export interface AccessUserListItem {
  id: string; // membershipId
  userId: string;
  registrationId: string;
  membershipType: string;
  status: 'ACTIVE' | 'PENDING' | 'SUSPENDED' | 'CANCELLED';
  name: string;
  email: string;
  phone?: string | null;
  joinedAt: string;
  roles: Array<{
    id: string;
    code: string;
    name: string;
    isSystemRole?: boolean;
    isActive?: boolean;
  }>;
  effectivePermissionCount: number;
  overrideCount: number;
}

export interface AccessRole {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  isSystemRole: boolean;
  isActive?: boolean;
  memberCount: number;
  permissions: Array<{
    id: string;
    code: string;
    description: string;
  }>;
}

export interface PermissionItem {
  id: string;
  code: string;
  description: string;
}

export interface PermissionCategory {
  module: string;
  label: string;
  permissions: PermissionItem[];
}

export interface PermissionCatalogResponse {
  all: PermissionItem[];
  categories: PermissionCategory[];
}

export interface PermissionOverrideRecord {
  id: string;
  permissionId: string;
  code: string;
  description: string;
  reason?: string | null;
  expiresAt?: string | null;
  grantedBy?: string | null;
  createdAt: string;
}

export interface AccessAuditLogItem {
  id: string;
  action: string;
  metadata?: Record<string, unknown> | null;
  timestamp: string;
  actorName: string;
  actorEmail: string;
}

export interface UserAccessDetail {
  membership: {
    id: string;
    userId: string;
    registrationId: string;
    membershipType: string;
    status: 'ACTIVE' | 'PENDING' | 'SUSPENDED' | 'CANCELLED';
    createdAt: string;
  };
  user: {
    id: string;
    name: string;
    email: string;
    phone?: string | null;
    status: string;
  };
  edition: {
    id: string;
    name: string;
    editionCode: string;
    organizationId: string;
  };
  roles: Array<{
    id: string;
    code: string;
    name: string;
    description?: string | null;
    isSystemRole: boolean;
    isActive?: boolean;
    permissions: string[];
  }>;
  inheritedPermissions: string[];
  grantedPermissions: PermissionOverrideRecord[];
  deniedPermissions: PermissionOverrideRecord[];
  effectivePermissions: string[];
  recentAuditHistory: AccessAuditLogItem[];
}

export interface PermissionPreviewResult {
  currentEffective: string[];
  proposedEffective: string[];
  newlyGranted: string[];
  newlyDenied: string[];
  inheritedFromRoles: string[];
}

export interface PermissionOverrideInput {
  permissionCode: string;
  effect: 'GRANT' | 'DENY' | 'RESET';
  reason?: string;
  expiresAt?: string | null;
}

