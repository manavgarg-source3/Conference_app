import { apiRequest } from '@/lib/api/client';
import type {
  CreatedParticipant,
  CreateParticipantInput,
  ParticipantDetailData,
  ParticipantDirectoryFilters,
  ParticipantDirectoryPage,
  ParticipantDetailRecord,
  ParticipantImportReport,
  ParticipantImportRowInput,
  UpdateParticipantProfileInput,
} from './participant-types';

export const participantApi = {
  async list(
    accessToken: string,
    conferenceEditionId: string,
    filters: ParticipantDirectoryFilters = {},
    signal?: AbortSignal,
  ): Promise<ParticipantDirectoryPage> {
    const params = new URLSearchParams();

    if (filters.page !== undefined) params.set('page', String(filters.page));
    if (filters.limit !== undefined) params.set('limit', String(filters.limit));
    if (filters.search && filters.search.trim().length > 0) params.set('search', filters.search.trim());
    if (filters.category && filters.category.trim().length > 0) params.set('category', filters.category.trim());
    if (filters.membershipStatus) params.set('membershipStatus', filters.membershipStatus);
    if (filters.accountStatus) params.set('accountStatus', filters.accountStatus);
    if (filters.activationStatus) params.set('activationStatus', filters.activationStatus);
    if (filters.registeredFrom) params.set('registeredFrom', filters.registeredFrom);
    if (filters.registeredTo) params.set('registeredTo', filters.registeredTo);
    if (filters.sortBy) params.set('sortBy', filters.sortBy);
    if (filters.sortOrder) params.set('sortOrder', filters.sortOrder);

    const queryString = params.toString();
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants${queryString ? `?${queryString}` : ''}`;

    return apiRequest<ParticipantDirectoryPage>(endpoint, {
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
    membershipId: string,
    signal?: AbortSignal,
  ): Promise<ParticipantDetailRecord> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants/${encodeURIComponent(membershipId)}`;
    const data = await apiRequest<ParticipantDetailData>(endpoint, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      signal,
    });
    return data.participant;
  },

  async updateProfile(
    accessToken: string,
    conferenceEditionId: string,
    membershipId: string,
    input: UpdateParticipantProfileInput,
    signal?: AbortSignal,
  ): Promise<ParticipantDetailRecord> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants/${encodeURIComponent(membershipId)}`;
    const data = await apiRequest<ParticipantDetailData>(endpoint, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(input),
      signal,
    });
    return data.participant;
  },

  resendInvitation(accessToken: string, conferenceEditionId: string, membershipId: string, signal?: AbortSignal) {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants/${encodeURIComponent(membershipId)}/resend-invitation`;
    return apiRequest<{ status: 'SENT'; expiresAt: string }>(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: '{}',
      signal,
    });
  },

  async revokeMembership(
    accessToken: string,
    conferenceEditionId: string,
    membershipId: string,
    reason: string,
    signal?: AbortSignal,
  ): Promise<ParticipantDetailRecord> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants/${encodeURIComponent(membershipId)}/revoke`;
    const data = await apiRequest<ParticipantDetailData>(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ reason }),
      signal,
    });
    return data.participant;
  },

  importBatch(accessToken: string, conferenceEditionId: string, idempotencyKey: string, rows: ParticipantImportRowInput[], signal?: AbortSignal) {
    return apiRequest<ParticipantImportReport>(`/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants/import`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({ rows }),
      signal,
    });
  },

  importReport(accessToken: string, conferenceEditionId: string, idempotencyKey: string, signal?: AbortSignal) {
    return apiRequest<ParticipantImportReport>(`/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants/imports/${encodeURIComponent(idempotencyKey)}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal,
    });
  },

  async create(
    accessToken: string,
    conferenceEditionId: string,
    input: CreateParticipantInput,
    signal?: AbortSignal,
  ): Promise<CreatedParticipant> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants`;

    // Construct strict payload without undefined fields
    const payload: Record<string, string> = {
      name: input.name.trim(),
      email: input.email.trim(),
      registrationId: input.registrationId.trim().toUpperCase(),
      participantCategory: input.participantCategory.trim(),
    };

    if (input.phone && input.phone.trim()) payload.phone = input.phone.trim();
    if (input.affiliation && input.affiliation.trim()) payload.affiliation = input.affiliation.trim();
    if (input.designation && input.designation.trim()) payload.designation = input.designation.trim();
    if (input.department && input.department.trim()) payload.department = input.department.trim();
    if (input.country && input.country.trim()) payload.country = input.country.trim();

    return apiRequest<CreatedParticipant>(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
      signal,
    });
  },
};

