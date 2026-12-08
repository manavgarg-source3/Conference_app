import { apiClient } from '../services/api-client.service';
import type {
  CreatedExternalSpeaker,
  CreateSpeakerFromMemberInput,
  EligibleMemberRecord,
  InviteExternalSpeakerInput,
  SpeakerDetailRecord,
  SpeakerDirectoryFilters,
  SpeakerDirectoryPage,
  SpeakerOverviewAnalytics,
  SpeakerRecord,
  TransitionSpeakerStatusInput,
  UpdateSpeakerProfileInput,
} from '../types/speakers';

export const adminSpeakersApi = {
  getOverview: async (conferenceEditionId: string): Promise<SpeakerOverviewAnalytics> => {
    const response = await apiClient.get<{
      success: boolean;
      data: SpeakerOverviewAnalytics;
    }>(`/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/overview`);
    return response.data.data;
  },

  previewNextSpeakerId: async (
    conferenceEditionId: string
  ): Promise<{ prefix: string; previewSpeakerId: string }> => {
    const response = await apiClient.get<{
      success: boolean;
      data: { prefix: string; previewSpeakerId: string };
    }>(`/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/next-speaker-id`);
    return response.data.data;
  },

  listSpeakers: async (
    conferenceEditionId: string,
    filters: SpeakerDirectoryFilters = {}
  ): Promise<SpeakerDirectoryPage> => {
    const params: Record<string, string | number> = {
      page: filters.page ?? 1,
      limit: filters.limit ?? 20,
    };
    if (filters.search?.trim()) params.search = filters.search.trim();
    if (filters.status) params.status = filters.status;
    if (filters.speakerType) params.speakerType = filters.speakerType;
    if (filters.country?.trim()) params.country = filters.country.trim();
    if (filters.invitationStatus) params.invitationStatus = filters.invitationStatus;
    if (filters.sessionFilter) params.sessionFilter = filters.sessionFilter;
    if (filters.accountStatus) params.accountStatus = filters.accountStatus;
    if (filters.missingProfile) params.missingProfile = filters.missingProfile;
    if (filters.sortBy) params.sortBy = filters.sortBy;
    if (filters.sortOrder) params.sortOrder = filters.sortOrder;

    const response = await apiClient.get<{
      success: boolean;
      data: SpeakerDirectoryPage;
    }>(`/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers`, {
      params,
    });
    return response.data.data;
  },

  getEligibleMembers: async (
    conferenceEditionId: string,
    search?: string
  ): Promise<EligibleMemberRecord[]> => {
    const response = await apiClient.get<{
      success: boolean;
      data: { members: EligibleMemberRecord[] };
    }>(`/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/eligible-members`, {
      params: search?.trim() ? { search: search.trim() } : undefined,
    });
    return response.data.data.members;
  },

  getSpeakerDetail: async (
    conferenceEditionId: string,
    speakerId: string
  ): Promise<SpeakerDetailRecord> => {
    const response = await apiClient.get<{
      success: boolean;
      data: { speaker: SpeakerDetailRecord };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/${encodeURIComponent(speakerId)}`
    );
    return response.data.data.speaker;
  },

  createFromMember: async (
    conferenceEditionId: string,
    input: CreateSpeakerFromMemberInput
  ): Promise<SpeakerRecord> => {
    const response = await apiClient.post<{
      success: boolean;
      data: { speaker: SpeakerRecord };
    }>(`/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers`, input);
    return response.data.data.speaker;
  },

  inviteExternal: async (
    conferenceEditionId: string,
    input: InviteExternalSpeakerInput
  ): Promise<CreatedExternalSpeaker> => {
    const response = await apiClient.post<{
      success: boolean;
      data: CreatedExternalSpeaker;
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/invite-external`,
      input
    );
    return response.data.data;
  },

  resendInvitation: async (
    conferenceEditionId: string,
    speakerId: string
  ): Promise<{ status: 'SENT'; expiresAt: string }> => {
    const response = await apiClient.post<{
      success: boolean;
      data: { status: 'SENT'; expiresAt: string };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/${encodeURIComponent(speakerId)}/resend-invitation`,
      {}
    );
    return response.data.data;
  },

  revokeAccount: async (
    conferenceEditionId: string,
    speakerId: string,
    reason: string
  ): Promise<SpeakerDetailRecord> => {
    const response = await apiClient.post<{
      success: boolean;
      data: { speaker: SpeakerDetailRecord };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/${encodeURIComponent(speakerId)}/revoke-account`,
      { reason }
    );
    return response.data.data.speaker;
  },

  reactivateAccount: async (
    conferenceEditionId: string,
    speakerId: string,
    reason?: string
  ): Promise<SpeakerDetailRecord> => {
    const response = await apiClient.post<{
      success: boolean;
      data: { speaker: SpeakerDetailRecord };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/${encodeURIComponent(speakerId)}/reactivate`,
      reason?.trim() ? { reason: reason.trim() } : {}
    );
    return response.data.data.speaker;
  },

  updateProfile: async (
    conferenceEditionId: string,
    speakerId: string,
    input: UpdateSpeakerProfileInput
  ): Promise<SpeakerRecord> => {
    const response = await apiClient.patch<{
      success: boolean;
      data: { speaker: SpeakerRecord };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/${encodeURIComponent(speakerId)}`,
      input
    );
    return response.data.data.speaker;
  },

  transitionStatus: async (
    conferenceEditionId: string,
    speakerId: string,
    input: TransitionSpeakerStatusInput
  ): Promise<SpeakerRecord> => {
    const response = await apiClient.post<{
      success: boolean;
      data: { speaker: SpeakerRecord };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/${encodeURIComponent(speakerId)}/status`,
      input
    );
    return response.data.data.speaker;
  },
};
