import { apiRequest } from '@/lib/api/client';
import type {
  AnnouncementAnalytics, AnnouncementFilters, AnnouncementInput, AnnouncementPage, AnnouncementRecord,
  EligibleAnnouncementAudiences,
} from './announcement-types';

const base = (editionId: string) => `/admin/conferences/${encodeURIComponent(editionId)}/announcements`;
const auth = (accessToken: string) => ({ Authorization: `Bearer ${accessToken}` });

export const announcementApi = {
  list(accessToken: string, editionId: string, filters: AnnouncementFilters, signal?: AbortSignal) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) if (value !== undefined && value !== '') params.set(key, String(value));
    return apiRequest<AnnouncementPage>(`${base(editionId)}?${params}`, { headers: auth(accessToken), signal });
  },
  eligibleAudiences(accessToken: string, editionId: string, signal?: AbortSignal) {
    return apiRequest<EligibleAnnouncementAudiences>(`${base(editionId)}/audiences`, { headers: auth(accessToken), signal });
  },
  get(accessToken: string, editionId: string, id: string, signal?: AbortSignal) {
    return apiRequest<AnnouncementRecord>(`${base(editionId)}/${encodeURIComponent(id)}`, { headers: auth(accessToken), signal });
  },
  create(accessToken: string, editionId: string, input: AnnouncementInput) {
    return apiRequest<AnnouncementRecord>(base(editionId), { method: 'POST', headers: auth(accessToken), body: JSON.stringify(input) });
  },
  createAndPublish(accessToken: string, editionId: string, input: AnnouncementInput) {
    return apiRequest<AnnouncementRecord>(`${base(editionId)}/publish`, { method: 'POST', headers: auth(accessToken), body: JSON.stringify(input) });
  },
  update(accessToken: string, editionId: string, id: string, input: Partial<AnnouncementInput>) {
    return apiRequest<AnnouncementRecord>(`${base(editionId)}/${encodeURIComponent(id)}`, { method: 'PATCH', headers: auth(accessToken), body: JSON.stringify(input) });
  },
  action(accessToken: string, editionId: string, id: string, action: 'publish' | 'schedule' | 'cancel' | 'archive', body?: { scheduledAt: string }) {
    return apiRequest<AnnouncementRecord>(`${base(editionId)}/${encodeURIComponent(id)}/${action}`, { method: 'POST', headers: auth(accessToken), body: JSON.stringify(body ?? {}) });
  },
  analytics(accessToken: string, editionId: string, id: string) {
    return apiRequest<AnnouncementAnalytics>(`${base(editionId)}/${encodeURIComponent(id)}/analytics`, { headers: auth(accessToken) });
  },
};
