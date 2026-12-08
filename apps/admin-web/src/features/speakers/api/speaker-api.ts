import { apiRequest } from '@/lib/api/client';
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
} from './speaker-types';

export const speakerApi = {
  async overview(
    accessToken: string,
    conferenceEditionId: string,
    signal?: AbortSignal,
  ): Promise<SpeakerOverviewAnalytics> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/overview`;
    return apiRequest<SpeakerOverviewAnalytics>(endpoint, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal,
    });
  },

  async previewNextSpeakerId(
    accessToken: string,
    conferenceEditionId: string,
    signal?: AbortSignal,
  ): Promise<{ prefix: string; previewSpeakerId: string }> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/next-speaker-id`;
    return apiRequest<{ prefix: string; previewSpeakerId: string }>(endpoint, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal,
    });
  },

  async list(
    accessToken: string,
    conferenceEditionId: string,
    filters: SpeakerDirectoryFilters = {},
    signal?: AbortSignal,
  ): Promise<SpeakerDirectoryPage> {
    const params = new URLSearchParams();
    if (filters.page !== undefined) params.set('page', String(filters.page));
    if (filters.limit !== undefined) params.set('limit', String(filters.limit));
    if (filters.search && filters.search.trim().length > 0) params.set('search', filters.search.trim());
    if (filters.status) params.set('status', filters.status);
    if (filters.speakerType) params.set('speakerType', filters.speakerType);
    if (filters.country && filters.country.trim().length > 0) params.set('country', filters.country.trim());
    if (filters.invitationStatus) params.set('invitationStatus', filters.invitationStatus);
    if (filters.sessionFilter) params.set('sessionFilter', filters.sessionFilter);
    if (filters.accountStatus) params.set('accountStatus', filters.accountStatus);
    if (filters.missingProfile) params.set('missingProfile', filters.missingProfile);
    if (filters.sortBy) params.set('sortBy', filters.sortBy);
    if (filters.sortOrder) params.set('sortOrder', filters.sortOrder);

    const qs = params.toString();
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers${qs ? `?${qs}` : ''}`;
    return apiRequest<SpeakerDirectoryPage>(endpoint, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal,
    });
  },

  async eligibleMembers(
    accessToken: string,
    conferenceEditionId: string,
    search?: string,
    signal?: AbortSignal,
  ): Promise<EligibleMemberRecord[]> {
    const params = new URLSearchParams();
    if (search && search.trim().length > 0) params.set('search', search.trim());
    const qs = params.toString();
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/eligible-members${qs ? `?${qs}` : ''}`;
    const data = await apiRequest<{ members: EligibleMemberRecord[] }>(endpoint, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal,
    });
    return data.members;
  },

  async detail(
    accessToken: string,
    conferenceEditionId: string,
    speakerId: string,
    signal?: AbortSignal,
  ): Promise<SpeakerDetailRecord> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/${encodeURIComponent(speakerId)}`;
    const data = await apiRequest<{ speaker: SpeakerDetailRecord }>(endpoint, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal,
    });
    return data.speaker;
  },

  async createFromMember(
    accessToken: string,
    conferenceEditionId: string,
    input: CreateSpeakerFromMemberInput,
    signal?: AbortSignal,
  ): Promise<SpeakerRecord> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers`;
    const data = await apiRequest<{ speaker: SpeakerRecord }>(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal,
    });
    return data.speaker;
  },

  async inviteExternal(
    accessToken: string,
    conferenceEditionId: string,
    input: InviteExternalSpeakerInput,
    signal?: AbortSignal,
  ): Promise<CreatedExternalSpeaker> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/invite-external`;
    const payload: Record<string, unknown> = {
      name: input.name.trim(),
      email: input.email.trim(),
    };
    if (input.phone?.trim()) payload.phone = input.phone.trim();
    if (input.registrationId?.trim()) payload.registrationId = input.registrationId.trim().toUpperCase();
    if (input.displayName?.trim()) payload.displayName = input.displayName.trim();
    if (input.bio?.trim()) payload.bio = input.bio.trim();
    if (input.designation?.trim()) payload.designation = input.designation.trim();
    if (input.affiliation?.trim()) payload.affiliation = input.affiliation.trim();
    if (input.department?.trim()) payload.department = input.department.trim();
    if (input.country?.trim()) payload.country = input.country.trim();
    if (input.city?.trim()) payload.city = input.city.trim();
    if (input.expertise && input.expertise.length > 0) payload.expertise = input.expertise;
    if (input.experience?.trim()) payload.experience = input.experience.trim();
    if (input.speakerType?.trim()) payload.speakerType = input.speakerType.trim();
    if (input.linkedinUrl?.trim()) payload.linkedinUrl = input.linkedinUrl.trim();
    if (input.websiteUrl?.trim()) payload.websiteUrl = input.websiteUrl.trim();
    if (input.photoUrl?.trim()) payload.photoUrl = input.photoUrl.trim();
    if (input.status) payload.status = input.status;
    if (input.internalNotes?.trim()) payload.internalNotes = input.internalNotes.trim();
    if (input.password && input.password.length > 0) payload.password = input.password;

    return apiRequest<CreatedExternalSpeaker>(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(payload),
      signal,
    });
  },

  resendInvitation(accessToken: string, conferenceEditionId: string, speakerId: string, signal?: AbortSignal) {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/${encodeURIComponent(speakerId)}/resend-invitation`;
    return apiRequest<{ status: 'SENT'; expiresAt: string }>(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: '{}',
      signal,
    });
  },

  async revokeAccount(
    accessToken: string,
    conferenceEditionId: string,
    speakerId: string,
    reason: string,
    signal?: AbortSignal,
  ): Promise<SpeakerDetailRecord> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/${encodeURIComponent(speakerId)}/revoke-account`;
    const data = await apiRequest<{ speaker: SpeakerDetailRecord }>(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ reason }),
      signal,
    });
    return data.speaker;
  },

  async reactivateAccount(
    accessToken: string,
    conferenceEditionId: string,
    speakerId: string,
    reason?: string,
    signal?: AbortSignal,
  ): Promise<SpeakerDetailRecord> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/${encodeURIComponent(speakerId)}/reactivate`;
    const data = await apiRequest<{ speaker: SpeakerDetailRecord }>(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(reason ? { reason } : {}),
      signal,
    });
    return data.speaker;
  },

  async updateProfile(
    accessToken: string,
    conferenceEditionId: string,
    speakerId: string,
    input: UpdateSpeakerProfileInput,
    signal?: AbortSignal,
  ): Promise<SpeakerRecord> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/${encodeURIComponent(speakerId)}`;
    const data = await apiRequest<{ speaker: SpeakerRecord }>(endpoint, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(input),
      signal,
    });
    return data.speaker;
  },

  async transitionStatus(
    accessToken: string,
    conferenceEditionId: string,
    speakerId: string,
    input: TransitionSpeakerStatusInput,
    signal?: AbortSignal,
  ): Promise<SpeakerRecord> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/speakers/${encodeURIComponent(speakerId)}/status`;
    const data = await apiRequest<{ speaker: SpeakerRecord }>(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal,
    });
    return data.speaker;
  },
};
