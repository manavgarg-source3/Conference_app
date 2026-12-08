import { apiClient } from '../services/api-client.service';
import { arrayBufferToBase64 } from './certificate.api';
import type {
  CreatedParticipant,
  CreateParticipantInput,
  ParticipantCategoryRecord,
  ParticipantDetailRecord,
  ParticipantDirectoryFilters,
  ParticipantDirectoryPage,
  ParticipantDirectoryRecord,
  ParticipantPagination,
  UpdateParticipantProfileInput,
} from '../types/participants';

export type StaffParticipantListItem = ParticipantDirectoryRecord;
export type StaffParticipantsPagination = ParticipantPagination;
export type StaffParticipantsListResponse = ParticipantDirectoryPage;
export type CreateStaffParticipantPayload = CreateParticipantInput;

function buildListParams(
  filters: ParticipantDirectoryFilters = {},
  includePagination: boolean
): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  if (includePagination) {
    params.page = filters.page ?? 1;
    params.limit = filters.limit ?? 20;
  }
  if (filters.search?.trim()) params.search = filters.search.trim();
  if (filters.category?.trim()) params.category = filters.category.trim();
  if (filters.membershipStatus) params.membershipStatus = filters.membershipStatus;
  if (filters.accountStatus) params.accountStatus = filters.accountStatus;
  if (filters.activationStatus) params.activationStatus = filters.activationStatus;
  if (filters.registeredFrom) params.registeredFrom = filters.registeredFrom;
  if (filters.registeredTo) params.registeredTo = filters.registeredTo;
  if (filters.sortBy) params.sortBy = filters.sortBy;
  if (filters.sortOrder) params.sortOrder = filters.sortOrder;
  return params;
}

export const adminParticipantsApi = {
  listParticipants: async (
    conferenceEditionId: string,
    filters: ParticipantDirectoryFilters = {}
  ): Promise<ParticipantDirectoryPage> => {
    const response = await apiClient.get<{
      success: boolean;
      data: ParticipantDirectoryPage;
    }>(`/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants`, {
      params: buildListParams(filters, true),
    });
    return response.data.data;
  },

  previewNextRegistrationId: async (
    conferenceEditionId: string
  ): Promise<{ prefix: string; previewRegistrationId: string }> => {
    const response = await apiClient.get<{
      success: boolean;
      data: { prefix: string; previewRegistrationId: string };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants/next-registration-id`
    );
    return response.data.data;
  },

  listCategories: async (
    conferenceEditionId: string,
    options: { search?: string; includeInactive?: boolean } = {}
  ): Promise<ParticipantCategoryRecord[]> => {
    const params: Record<string, string> = {};
    if (options.search?.trim()) params.search = options.search.trim();
    if (options.includeInactive) params.includeInactive = 'true';
    const response = await apiClient.get<{
      success: boolean;
      data: { categories: ParticipantCategoryRecord[] };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participant-categories`,
      { params }
    );
    return response.data.data.categories;
  },

  getParticipantDetail: async (
    conferenceEditionId: string,
    membershipId: string
  ): Promise<ParticipantDetailRecord> => {
    const response = await apiClient.get<{
      success: boolean;
      data: { participant: ParticipantDetailRecord };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants/${encodeURIComponent(membershipId)}`
    );
    return response.data.data.participant;
  },

  createParticipant: async (
    conferenceEditionId: string,
    payload: CreateParticipantInput
  ): Promise<CreatedParticipant> => {
    const response = await apiClient.post<{
      success: boolean;
      data: CreatedParticipant;
    }>(`/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants`, payload);
    return response.data.data;
  },

  updateProfile: async (
    conferenceEditionId: string,
    membershipId: string,
    payload: UpdateParticipantProfileInput
  ): Promise<ParticipantDetailRecord> => {
    const response = await apiClient.patch<{
      success: boolean;
      data: { participant: ParticipantDetailRecord };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants/${encodeURIComponent(membershipId)}`,
      payload
    );
    return response.data.data.participant;
  },

  resendInvitation: async (
    conferenceEditionId: string,
    membershipId: string
  ): Promise<{ status: 'SENT'; expiresAt: string }> => {
    const response = await apiClient.post<{
      success: boolean;
      data: { status: 'SENT'; expiresAt: string };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants/${encodeURIComponent(membershipId)}/resend-invitation`,
      {}
    );
    return response.data.data;
  },

  revokeAccount: async (
    conferenceEditionId: string,
    membershipId: string,
    reason: string
  ): Promise<ParticipantDetailRecord> => {
    const response = await apiClient.post<{
      success: boolean;
      data: { participant: ParticipantDetailRecord };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants/${encodeURIComponent(membershipId)}/revoke-account`,
      { reason }
    );
    return response.data.data.participant;
  },

  reactivateAccount: async (
    conferenceEditionId: string,
    membershipId: string,
    reason?: string
  ): Promise<ParticipantDetailRecord> => {
    const response = await apiClient.post<{
      success: boolean;
      data: { participant: ParticipantDetailRecord };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants/${encodeURIComponent(membershipId)}/reactivate`,
      reason?.trim() ? { reason: reason.trim() } : {}
    );
    return response.data.data.participant;
  },

  revokeMembership: async (
    conferenceEditionId: string,
    membershipId: string,
    reason: string
  ): Promise<ParticipantDetailRecord> => {
    const response = await apiClient.post<{
      success: boolean;
      data: { participant: ParticipantDetailRecord };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants/${encodeURIComponent(membershipId)}/revoke`,
      { reason }
    );
    return response.data.data.participant;
  },

  exportCsv: async (
    conferenceEditionId: string,
    filters: ParticipantDirectoryFilters = {}
  ): Promise<{ content: string; filename: string }> => {
    const response = await apiClient.get<string>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants/export-csv`,
      {
        params: buildListParams(filters, false),
        responseType: 'text',
      }
    );
    const disposition = String(response.headers?.['content-disposition'] ?? '');
    const match = /filename="([^"]+)"/i.exec(disposition);
    return {
      content: typeof response.data === 'string' ? response.data : String(response.data ?? ''),
      filename: match?.[1] ?? `participants-${new Date().toISOString().slice(0, 10)}.csv`,
    };
  },

  exportPdf: async (
    conferenceEditionId: string,
    filters: ParticipantDirectoryFilters = {}
  ): Promise<{ base64: string; byteLength: number; filename: string }> => {
    const response = await apiClient.get<ArrayBuffer>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants/export-pdf`,
      {
        params: buildListParams(filters, false),
        responseType: 'arraybuffer',
      }
    );
    const buffer = response.data;
    const disposition = String(response.headers?.['content-disposition'] ?? '');
    const match = /filename="([^"]+)"/i.exec(disposition);
    return {
      base64: arrayBufferToBase64(buffer),
      byteLength: buffer?.byteLength ?? 0,
      filename: match?.[1] ?? `participants-${new Date().toISOString().slice(0, 10)}.pdf`,
    };
  },
};
