import { apiRequest } from '@/lib/api/client';
import type {
  CreateStaffPayload,
  PermissionCategoryGroupDto,
  PermissionRegistryEntryDto,
  StaffDirectoryItem,
  StaffListFilters,
  StaffListResponse,
  StaffPermissionsResponse,
  UpdateStaffPayload,
  UpdateStaffPermissionsPayload,
} from './staff-types';

function authHeaders(accessToken: string): Record<string, string> {
  return { Authorization: `Bearer ${accessToken}` };
}

export const staffApi = {
  async list(
    accessToken: string,
    conferenceEditionId: string,
    filters: StaffListFilters = {},
    signal?: AbortSignal,
  ): Promise<StaffListResponse> {
    const params = new URLSearchParams();
    if (filters.page !== undefined) params.set('page', String(filters.page));
    if (filters.limit !== undefined) params.set('limit', String(filters.limit));
    if (filters.search?.trim()) params.set('search', filters.search.trim());
    if (filters.role?.trim()) params.set('role', filters.role.trim());
    if (filters.tier) params.set('tier', filters.tier);
    if (filters.department?.trim()) params.set('department', filters.department.trim());
    if (filters.status) params.set('status', filters.status);
    if (filters.sortBy) params.set('sortBy', filters.sortBy);
    if (filters.sortOrder) params.set('sortOrder', filters.sortOrder);

    const qs = params.toString();
    return apiRequest<StaffListResponse>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff${qs ? `?${qs}` : ''}`,
      { method: 'GET', headers: authHeaders(accessToken), signal },
    );
  },

  async previewNextRegistrationId(
    accessToken: string,
    conferenceEditionId: string,
  ): Promise<{ previewRegistrationId: string }> {
    return apiRequest<{ previewRegistrationId: string }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff/next-registration-id`,
      { method: 'GET', headers: authHeaders(accessToken) },
    );
  },

  async create(
    accessToken: string,
    conferenceEditionId: string,
    payload: CreateStaffPayload,
  ): Promise<{ staff: StaffDirectoryItem; invitationDeliveryStatus: 'SENT' | 'FAILED' | 'NOT_REQUIRED' }> {
    return apiRequest(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff`,
      {
        method: 'POST',
        headers: authHeaders(accessToken),
        body: JSON.stringify(payload),
      },
    );
  },

  async update(
    accessToken: string,
    conferenceEditionId: string,
    membershipId: string,
    payload: UpdateStaffPayload,
  ): Promise<{ staff: StaffDirectoryItem }> {
    return apiRequest(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff/${encodeURIComponent(membershipId)}`,
      {
        method: 'PATCH',
        headers: authHeaders(accessToken),
        body: JSON.stringify(payload),
      },
    );
  },

  async updateStatus(
    accessToken: string,
    conferenceEditionId: string,
    membershipId: string,
    payload: { isActive: boolean; reason: string; expectedVersion?: number },
  ): Promise<{ staff: StaffDirectoryItem }> {
    return apiRequest(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff/${encodeURIComponent(membershipId)}/status`,
      {
        method: 'PATCH',
        headers: authHeaders(accessToken),
        body: JSON.stringify(payload),
      },
    );
  },

  async remove(
    accessToken: string,
    conferenceEditionId: string,
    membershipId: string,
    reason?: string,
  ): Promise<{ deleted: true; membershipId: string }> {
    return apiRequest(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff/${encodeURIComponent(membershipId)}`,
      {
        method: 'DELETE',
        headers: authHeaders(accessToken),
        body: JSON.stringify(reason ? { reason } : {}),
      },
    );
  },

  async reorder(
    accessToken: string,
    conferenceEditionId: string,
    items: Array<{ membershipId: string; displayOrder: number }>,
  ): Promise<{ updatedCount: number }> {
    return apiRequest(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff/reorder`,
      {
        method: 'PUT',
        headers: authHeaders(accessToken),
        body: JSON.stringify({ items }),
      },
    );
  },

  async getPermissionsRegistry(
    accessToken: string,
    conferenceEditionId: string,
  ): Promise<{ all: PermissionRegistryEntryDto[]; categories: PermissionCategoryGroupDto[] }> {
    return apiRequest(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff/permissions-registry`,
      { method: 'GET', headers: authHeaders(accessToken) },
    );
  },

  async getStaffPermissions(
    accessToken: string,
    conferenceEditionId: string,
    membershipId: string,
    signal?: AbortSignal,
  ): Promise<StaffPermissionsResponse> {
    return apiRequest<StaffPermissionsResponse>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff/${encodeURIComponent(membershipId)}/permissions`,
      { method: 'GET', headers: authHeaders(accessToken), signal },
    );
  },

  async updateStaffPermissions(
    accessToken: string,
    conferenceEditionId: string,
    membershipId: string,
    payload: UpdateStaffPermissionsPayload,
  ): Promise<StaffPermissionsResponse> {
    return apiRequest<StaffPermissionsResponse>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff/${encodeURIComponent(membershipId)}/permissions`,
      {
        method: 'PUT',
        headers: authHeaders(accessToken),
        body: JSON.stringify(payload),
      },
    );
  },
};
