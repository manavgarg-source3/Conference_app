import { apiClient } from '../services/api-client.service';
import type {
  CreateStaffPayload,
  PermissionCategoryGroupDto,
  PermissionRegistryEntryDto,
  StaffDetailResponse,
  StaffDirectoryItem,
  StaffListFilters,
  StaffListResponse,
  StaffPermissionsResponse,
  UpdateStaffPayload,
  UpdateStaffPermissionsPayload,
} from '../types/staff';

function buildListParams(filters: StaffListFilters = {}): Record<string, string | number> {
  const params: Record<string, string | number> = {
    page: filters.page ?? 1,
    limit: filters.limit ?? 20,
  };
  if (filters.search?.trim()) params.search = filters.search.trim();
  if (filters.role?.trim()) params.role = filters.role.trim();
  if (filters.tier) params.tier = filters.tier;
  if (filters.department?.trim()) params.department = filters.department.trim();
  if (filters.status) params.status = filters.status;
  if (filters.sortBy) params.sortBy = filters.sortBy;
  if (filters.sortOrder) params.sortOrder = filters.sortOrder;
  return params;
}

export const adminStaffApi = {
  listStaff: async (
    conferenceEditionId: string,
    filters: StaffListFilters = {}
  ): Promise<StaffListResponse> => {
    const response = await apiClient.get<{
      success: boolean;
      data: StaffListResponse;
    }>(`/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff`, {
      params: buildListParams(filters),
    });
    return response.data.data;
  },

  previewNextRegistrationId: async (
    conferenceEditionId: string
  ): Promise<{ previewRegistrationId: string }> => {
    const response = await apiClient.get<{
      success: boolean;
      data: { previewRegistrationId: string };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff/next-registration-id`
    );
    return response.data.data;
  },

  getStaffDetail: async (
    conferenceEditionId: string,
    membershipId: string
  ): Promise<StaffDetailResponse> => {
    const response = await apiClient.get<{
      success: boolean;
      data: StaffDetailResponse;
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff/${encodeURIComponent(membershipId)}`
    );
    return response.data.data;
  },

  createStaff: async (
    conferenceEditionId: string,
    payload: CreateStaffPayload
  ): Promise<{
    staff: StaffDirectoryItem;
    invitationDeliveryStatus: 'SENT' | 'FAILED' | 'NOT_REQUIRED';
  }> => {
    const response = await apiClient.post<{
      success: boolean;
      data: {
        staff: StaffDirectoryItem;
        invitationDeliveryStatus: 'SENT' | 'FAILED' | 'NOT_REQUIRED';
      };
    }>(`/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff`, payload);
    return response.data.data;
  },

  updateStaff: async (
    conferenceEditionId: string,
    membershipId: string,
    payload: UpdateStaffPayload
  ): Promise<{ staff: StaffDirectoryItem }> => {
    const response = await apiClient.patch<{
      success: boolean;
      data: { staff: StaffDirectoryItem };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff/${encodeURIComponent(membershipId)}`,
      payload
    );
    return response.data.data;
  },

  updateStaffStatus: async (
    conferenceEditionId: string,
    membershipId: string,
    payload: { isActive: boolean; reason: string; expectedVersion?: number }
  ): Promise<{ staff: StaffDirectoryItem }> => {
    const response = await apiClient.patch<{
      success: boolean;
      data: { staff: StaffDirectoryItem };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff/${encodeURIComponent(membershipId)}/status`,
      payload
    );
    return response.data.data;
  },

  deleteStaff: async (
    conferenceEditionId: string,
    membershipId: string,
    reason?: string
  ): Promise<{ deleted: true; membershipId: string }> => {
    const response = await apiClient.delete<{
      success: boolean;
      data: { deleted: true; membershipId: string };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff/${encodeURIComponent(membershipId)}`,
      { data: reason ? { reason } : {} }
    );
    return response.data.data;
  },

  reorderStaff: async (
    conferenceEditionId: string,
    items: Array<{ membershipId: string; displayOrder: number }>
  ): Promise<{ updatedCount: number }> => {
    const response = await apiClient.put<{
      success: boolean;
      data: { updatedCount: number };
    }>(`/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff/reorder`, {
      items,
    });
    return response.data.data;
  },

  getPermissionsRegistry: async (
    conferenceEditionId: string
  ): Promise<{
    all: PermissionRegistryEntryDto[];
    categories: PermissionCategoryGroupDto[];
  }> => {
    const response = await apiClient.get<{
      success: boolean;
      data: {
        all: PermissionRegistryEntryDto[];
        categories: PermissionCategoryGroupDto[];
      };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff/permissions-registry`
    );
    return response.data.data;
  },

  getStaffPermissions: async (
    conferenceEditionId: string,
    membershipId: string
  ): Promise<StaffPermissionsResponse> => {
    const response = await apiClient.get<{
      success: boolean;
      data: StaffPermissionsResponse;
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff/${encodeURIComponent(membershipId)}/permissions`
    );
    return response.data.data;
  },

  updateStaffPermissions: async (
    conferenceEditionId: string,
    membershipId: string,
    payload: UpdateStaffPermissionsPayload
  ): Promise<StaffPermissionsResponse> => {
    const response = await apiClient.put<{
      success: boolean;
      data: StaffPermissionsResponse;
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/staff/${encodeURIComponent(membershipId)}/permissions`,
      payload
    );
    return response.data.data;
  },
};
