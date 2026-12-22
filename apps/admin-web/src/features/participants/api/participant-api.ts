import { ApiError, apiRequest } from '@/lib/api/client';
import type {
  CreatedParticipant,
  CreateParticipantCategoryInput,
  CreateParticipantInput,
  ParticipantCategoryRecord,
  ParticipantDetailData,
  ParticipantDirectoryFilters,
  ParticipantDirectoryPage,
  ParticipantDetailRecord,
  ParticipantImportReport,
  ParticipantImportRowInput,
  UpdateParticipantCategoryInput,
  UpdateParticipantProfileInput,
} from './participant-types';

function getBackendBaseUrl(): string {
  const value = process.env.NEXT_PUBLIC_BACKEND_API_URL?.trim();
  if (!value) throw new ApiError('The backend API is not configured.', 0, 'API_NOT_CONFIGURED');
  return value.replace(/\/$/, '');
}

function buildDirectoryParams(filters: ParticipantDirectoryFilters, includePagination: boolean): string {
  const params = new URLSearchParams();
  if (includePagination) {
    if (filters.page !== undefined) params.set('page', String(filters.page));
    if (filters.limit !== undefined) params.set('limit', String(filters.limit));
  }
  if (filters.search && filters.search.trim().length > 0) params.set('search', filters.search.trim());
  if (filters.category && filters.category.trim().length > 0) params.set('category', filters.category.trim());
  if (filters.passType) params.set('passType', filters.passType);
  if (filters.membershipStatus) params.set('membershipStatus', filters.membershipStatus);
  if (filters.accountStatus) params.set('accountStatus', filters.accountStatus);
  if (filters.activationStatus) params.set('activationStatus', filters.activationStatus);
  if (filters.registeredFrom) params.set('registeredFrom', filters.registeredFrom);
  if (filters.registeredTo) params.set('registeredTo', filters.registeredTo);
  if (filters.sortBy) params.set('sortBy', filters.sortBy);
  if (filters.sortOrder) params.set('sortOrder', filters.sortOrder);
  return params.toString();
}

async function downloadParticipantsExport(
  format: 'csv' | 'pdf',
  accessToken: string,
  conferenceEditionId: string,
  filters: ParticipantDirectoryFilters = {},
): Promise<{ blob: Blob; filename: string }> {
  const queryString = buildDirectoryParams(filters, false);
  const path = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants/export-${format}${queryString ? `?${queryString}` : ''}`;
  const response = await fetch(`${getBackendBaseUrl()}${path}`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    let message = `Failed to export participants (${response.status})`;
    let code = 'EXPORT_FAILED';
    try {
      const payload = (await response.json()) as { error?: { message?: string; code?: string } };
      if (payload.error?.message) message = payload.error.message;
      if (payload.error?.code) code = payload.error.code;
    } catch {
      // Ignore non-JSON error bodies
    }
    throw new ApiError(message, response.status, code);
  }

  const disposition = response.headers.get('Content-Disposition') ?? '';
  const match = /filename="([^"]+)"/i.exec(disposition);
  const fallbackName = `participants-${new Date().toISOString().slice(0, 10)}.${format}`;
  const blob = await response.blob();
  return {
    blob,
    filename: match?.[1] ?? fallbackName,
  };
}

export const participantApi = {
  async list(
    accessToken: string,
    conferenceEditionId: string,
    filters: ParticipantDirectoryFilters = {},
    signal?: AbortSignal,
  ): Promise<ParticipantDirectoryPage> {
    const queryString = buildDirectoryParams(filters, true);
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants${queryString ? `?${queryString}` : ''}`;

    return apiRequest<ParticipantDirectoryPage>(endpoint, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      signal,
    });
  },

  async previewNextRegistrationId(
    accessToken: string,
    conferenceEditionId: string,
    signal?: AbortSignal,
  ): Promise<{ prefix: string; previewRegistrationId: string }> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants/next-registration-id`;
    return apiRequest<{ prefix: string; previewRegistrationId: string }>(endpoint, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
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

  async revokeAccount(
    accessToken: string,
    conferenceEditionId: string,
    membershipId: string,
    reason: string,
    signal?: AbortSignal,
  ): Promise<ParticipantDetailRecord> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants/${encodeURIComponent(membershipId)}/revoke-account`;
    const data = await apiRequest<ParticipantDetailData>(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ reason }),
      signal,
    });
    return data.participant;
  },

  async reactivateAccount(
    accessToken: string,
    conferenceEditionId: string,
    membershipId: string,
    reason?: string,
    signal?: AbortSignal,
  ): Promise<ParticipantDetailRecord> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participants/${encodeURIComponent(membershipId)}/reactivate`;
    const data = await apiRequest<ParticipantDetailData>(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(reason ? { reason } : {}),
      signal,
    });
    return data.participant;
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

    const payload: Record<string, unknown> = {
      name: input.name.trim(),
      email: input.email.trim(),
    };

    if (input.registrationId && input.registrationId.trim()) {
      payload.registrationId = input.registrationId.trim().toUpperCase();
    }
    if (input.categoryId && input.categoryId.trim()) {
      payload.categoryId = input.categoryId.trim();
    }
    if (input.participantCategory && input.participantCategory.trim()) {
      payload.participantCategory = input.participantCategory.trim();
    }
    if (input.phone && input.phone.trim()) payload.phone = input.phone.trim();
    if (input.gender && input.gender.trim()) payload.gender = input.gender.trim();
    if (input.city && input.city.trim()) payload.city = input.city.trim();
    if (input.affiliation && input.affiliation.trim()) payload.affiliation = input.affiliation.trim();
    if (input.designation && input.designation.trim()) payload.designation = input.designation.trim();
    if (input.department && input.department.trim()) payload.department = input.department.trim();
    if (input.country && input.country.trim()) payload.country = input.country.trim();
    if (input.registrationType && input.registrationType.trim()) payload.registrationType = input.registrationType.trim();
    if (input.membershipStatus) payload.membershipStatus = input.membershipStatus;
    if (input.password && input.password.length > 0) payload.password = input.password;

    return apiRequest<CreatedParticipant>(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
      signal,
    });
  },

  // --- Participant Categories ---
  async listCategories(
    accessToken: string,
    conferenceEditionId: string,
    options: { search?: string; includeInactive?: boolean } = {},
    signal?: AbortSignal,
  ): Promise<ParticipantCategoryRecord[]> {
    const params = new URLSearchParams();
    if (options.search && options.search.trim()) params.set('search', options.search.trim());
    if (options.includeInactive) params.set('includeInactive', 'true');
    const qs = params.toString();
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participant-categories${qs ? `?${qs}` : ''}`;
    const data = await apiRequest<{ categories: ParticipantCategoryRecord[] }>(endpoint, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal,
    });
    return data.categories;
  },

  async createCategory(
    accessToken: string,
    conferenceEditionId: string,
    input: CreateParticipantCategoryInput,
    signal?: AbortSignal,
  ): Promise<ParticipantCategoryRecord> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participant-categories`;
    const data = await apiRequest<{ category: ParticipantCategoryRecord }>(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(input),
      signal,
    });
    return data.category;
  },

  async updateCategory(
    accessToken: string,
    conferenceEditionId: string,
    categoryId: string,
    input: UpdateParticipantCategoryInput,
    signal?: AbortSignal,
  ): Promise<ParticipantCategoryRecord> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participant-categories/${encodeURIComponent(categoryId)}`;
    const data = await apiRequest<{ category: ParticipantCategoryRecord }>(endpoint, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(input),
      signal,
    });
    return data.category;
  },

  async deleteCategory(
    accessToken: string,
    conferenceEditionId: string,
    categoryId: string,
    signal?: AbortSignal,
  ): Promise<void> {
    const endpoint = `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/participant-categories/${encodeURIComponent(categoryId)}`;
    await apiRequest<Record<string, never>>(endpoint, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal,
    });
  },

  exportCsv(
    accessToken: string,
    conferenceEditionId: string,
    filters: ParticipantDirectoryFilters = {},
  ): Promise<{ blob: Blob; filename: string }> {
    return downloadParticipantsExport('csv', accessToken, conferenceEditionId, filters);
  },

  exportPdf(
    accessToken: string,
    conferenceEditionId: string,
    filters: ParticipantDirectoryFilters = {},
  ): Promise<{ blob: Blob; filename: string }> {
    return downloadParticipantsExport('pdf', accessToken, conferenceEditionId, filters);
  },
};
