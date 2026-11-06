import { apiRequest } from '@/lib/api/client';
import type {
  AccessRole,
  AccessUserListItem,
  PermissionCatalogResponse,
  PermissionOverrideInput,
  PermissionPreviewResult,
  UserAccessDetail,
} from './access-types';

export interface Page<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const adminBase = (editionId: string) =>
  `/admin/conferences/${encodeURIComponent(editionId)}/access`;
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

const query = (filters: Record<string, string | number | boolean | undefined>) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== '') params.set(key, String(value));
  });
  const qs = params.toString();
  return qs ? `?${qs}` : '';
};

const body = (value: unknown) => JSON.stringify(value);

export const accessApi = {
  // List users in edition
  listUsers(
    token: string,
    editionId: string,
    filters: {
      q?: string;
      search?: string;
      role?: string;
      status?: string;
      page?: number;
      limit?: number;
    } = {}
  ) {
    const qParams: Record<string, string | number | undefined> = {};
    if (filters.q || filters.search) {
      qParams.q = filters.q || filters.search;
    }
    if (filters.role) qParams.role = filters.role;
    if (filters.status) qParams.status = filters.status;
    if (filters.page) qParams.page = filters.page;
    if (filters.limit) qParams.limit = filters.limit;

    return apiRequest<Page<AccessUserListItem>>(`${adminBase(editionId)}/users${query(qParams)}`, {
      headers: auth(token),
    });
  },

  // Get user access detail
  getUserDetail(token: string, editionId: string, membershipId: string) {
    return apiRequest<UserAccessDetail>(
      `${adminBase(editionId)}/users/${encodeURIComponent(membershipId)}`,
      {
        headers: auth(token),
      }
    );
  },

  // List available conference roles
  listRoles(token: string, editionId: string) {
    return apiRequest<AccessRole[]>(`${adminBase(editionId)}/roles`, {
      headers: auth(token),
    });
  },

  // Permissions catalog grouped by module
  listPermissions(token: string, editionId: string) {
    return apiRequest<PermissionCatalogResponse>(`${adminBase(editionId)}/permissions`, {
      headers: auth(token),
    });
  },

  getPermissionCatalog(token: string, editionId: string) {
    return this.listPermissions(token, editionId);
  },

  // Get recalculated effective permissions
  getEffectivePermissions(token: string, editionId: string, membershipId: string) {
    return apiRequest<{
      effectivePermissions: string[];
      roleCodes?: string[];
      inheritedPermissions?: string[];
      grantedPermissions?: string[];
      deniedPermissions?: string[];
    }>(`${adminBase(editionId)}/users/${encodeURIComponent(membershipId)}/effective-permissions`, {
      headers: auth(token),
    });
  },

  // Preview effective permissions with proposed changes
  previewPermissions(
    token: string,
    editionId: string,
    membershipId: string,
    payload: {
      roleIds?: string[];
      roleCodes?: string[];
      overrides?: PermissionOverrideInput[];
    }
  ) {
    return apiRequest<PermissionPreviewResult>(
      `${adminBase(editionId)}/users/${encodeURIComponent(membershipId)}/permission-preview`,
      {
        method: 'POST',
        headers: { ...auth(token), 'Content-Type': 'application/json' },
        body: body(payload),
      }
    );
  },

  previewUserPermissions(
    token: string,
    editionId: string,
    membershipId: string,
    payload: {
      roleIds?: string[];
      roleCodes?: string[];
      overrides?: PermissionOverrideInput[];
    }
  ) {
    return this.previewPermissions(token, editionId, membershipId, payload);
  },

  // Update assigned roles
  updateRoles(
    token: string,
    editionId: string,
    membershipId: string,
    roleIdsOrPayload: string[] | { roleIds?: string[]; roleCodes?: string[]; reason?: string },
    reason?: string
  ) {
    const payload = Array.isArray(roleIdsOrPayload)
      ? { roleIds: roleIdsOrPayload, ...(reason ? { reason } : {}) }
      : roleIdsOrPayload;

    return apiRequest<{
      effectivePermissions: string[];
    }>(`${adminBase(editionId)}/users/${encodeURIComponent(membershipId)}/roles`, {
      method: 'PUT',
      headers: { ...auth(token), 'Content-Type': 'application/json' },
      body: body(payload),
    });
  },

  updateUserRoles(
    token: string,
    editionId: string,
    membershipId: string,
    payload: { roleIds?: string[]; roleCodes?: string[]; reason?: string }
  ) {
    return this.updateRoles(token, editionId, membershipId, payload);
  },

  // Update individual permission overrides
  updatePermissionOverrides(
    token: string,
    editionId: string,
    membershipId: string,
    overridesOrPayload: PermissionOverrideInput[] | { overrides: PermissionOverrideInput[] }
  ) {
    const payload = Array.isArray(overridesOrPayload)
      ? { overrides: overridesOrPayload }
      : overridesOrPayload;

    return apiRequest<{
      effectivePermissions: string[];
    }>(`${adminBase(editionId)}/users/${encodeURIComponent(membershipId)}/permission-overrides`, {
      method: 'PUT',
      headers: { ...auth(token), 'Content-Type': 'application/json' },
      body: body(payload),
    });
  },

  updateUserPermissionOverrides(
    token: string,
    editionId: string,
    membershipId: string,
    payload: { overrides: PermissionOverrideInput[] }
  ) {
    return this.updatePermissionOverrides(token, editionId, membershipId, payload);
  },
};
