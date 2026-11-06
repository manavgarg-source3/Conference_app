import { apiRequest } from '@/lib/api/client';
import type {
  CreateSpeakerFromMemberInput,
  CreatedExternalSpeakerResponse,
  EligibleMemberRecord,
  InviteExternalSpeakerInput,
  SpeakerDirectoryFilters,
  SpeakerDirectoryResponse,
  SpeakerRecord,
  TransitionSpeakerStatusInput,
  UpdateSpeakerProfileInput,
} from './speaker-types';

export const speakerApi = {
  async list(
    accessToken: string,
    conferenceEditionId: string,
    filters: SpeakerDirectoryFilters = {},
    signal?: AbortSignal,
  ): Promise<SpeakerDirectoryResponse> {
    const params = new URLSearchParams();

    if (filters.page !== undefined) params.set('page', String(filters.page));
    if (filters.limit !== undefined) params.set('limit', String(filters.limit));
    if (filters.search && filters.search.trim().length > 0) params.set('search', filters.search.trim());
    if (filters.status) params.set('status', filters.status);
    if (filters.country && filters.country.trim().length > 0) params.set('country', filters.country.trim());
    if (filters.sortBy) params.set('sortBy', filters.sortBy);
    if (filters.sortOrder) params.set('sortOrder', filters.sortOrder);

    const queryString = params.toString();
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers${queryString ? `?${queryString}` : ''}`;

    return apiRequest<SpeakerDirectoryResponse>(endpoint, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      signal,
    });
  },

  async detail(
    accessToken: string,
    conferenceEditionId: string,
    speakerId: string,
    signal?: AbortSignal,
  ): Promise<SpeakerRecord> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/${encodeURIComponent(speakerId)}`;
    const data = await apiRequest<{ speaker: SpeakerRecord }>(endpoint, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      signal,
    });
    return data.speaker;
  },

  async eligibleMembers(
    accessToken: string,
    conferenceEditionId: string,
    search?: string,
    signal?: AbortSignal,
  ): Promise<EligibleMemberRecord[]> {
    const params = new URLSearchParams();
    if (search && search.trim().length > 0) params.set('search', search.trim());
    const queryString = params.toString();
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/eligible-members${queryString ? `?${queryString}` : ''}`;

    const data = await apiRequest<{ members: EligibleMemberRecord[] }>(endpoint, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      signal,
    });
    return data.members;
  },

  async createFromMember(
    accessToken: string,
    conferenceEditionId: string,
    input: CreateSpeakerFromMemberInput,
  ): Promise<SpeakerRecord> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers`;
    const data = await apiRequest<{ speaker: SpeakerRecord }>(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(input),
    });
    return data.speaker;
  },

  async inviteExternal(
    accessToken: string,
    conferenceEditionId: string,
    input: InviteExternalSpeakerInput,
  ): Promise<CreatedExternalSpeakerResponse> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/invite-external`;
    return apiRequest<CreatedExternalSpeakerResponse>(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(input),
    });
  },

  async update(
    accessToken: string,
    conferenceEditionId: string,
    speakerId: string,
    input: UpdateSpeakerProfileInput,
  ): Promise<SpeakerRecord> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/${encodeURIComponent(speakerId)}`;
    const data = await apiRequest<{ speaker: SpeakerRecord }>(endpoint, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(input),
    });
    return data.speaker;
  },

  async transitionStatus(
    accessToken: string,
    conferenceEditionId: string,
    speakerId: string,
    input: TransitionSpeakerStatusInput,
  ): Promise<SpeakerRecord> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/${encodeURIComponent(speakerId)}/status`;
    const data = await apiRequest<{ speaker: SpeakerRecord }>(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(input),
    });
    return data.speaker;
  },

  async resendInvitation(
    accessToken: string,
    conferenceEditionId: string,
    speakerId: string,
  ): Promise<{ status: 'SENT'; expiresAt: string }> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/${encodeURIComponent(speakerId)}/resend-invitation`;
    const data = await apiRequest<{ status: 'SENT'; expiresAt: string }>(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({}),
    });
    return data;
  },
};

