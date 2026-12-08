import { apiRequest } from '@/lib/api/client';
import type {
  AssignSpeakerInput,
  CreateSessionInput,
  CreateTrackInput,
  EligibleSpeaker,
  ProgrammeOverview,
  ProgrammeTrack,
  PublishingHistoryEntry,
  ScheduleViewResult,
  SessionDetail,
  SessionDirectoryPage,
  SessionFilters,
  SessionRecord,
  SessionStatus,
  UpdateSessionInput,
  Venue,
} from './programme-types';

export const programmeApi = {
  async getOverview(accessToken: string, editionId: string, signal?: AbortSignal): Promise<ProgrammeOverview> {
    return apiRequest<ProgrammeOverview>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/overview`,
      { method: 'GET', headers: { Authorization: `Bearer ${accessToken}` }, signal },
    );
  },

  // Tracks
  async listTracks(accessToken: string, editionId: string, signal?: AbortSignal): Promise<ProgrammeTrack[]> {
    const res = await apiRequest<{ tracks: ProgrammeTrack[] }>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/tracks`,
      { method: 'GET', headers: { Authorization: `Bearer ${accessToken}` }, signal },
    );
    return res.tracks;
  },

  async createTrack(accessToken: string, editionId: string, input: CreateTrackInput): Promise<ProgrammeTrack> {
    return apiRequest<ProgrammeTrack>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/tracks`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      },
    );
  },

  async updateTrack(accessToken: string, editionId: string, trackId: string, input: Partial<CreateTrackInput>): Promise<ProgrammeTrack> {
    return apiRequest<ProgrammeTrack>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/tracks/${encodeURIComponent(trackId)}`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      },
    );
  },

  // Shared Venues & Rooms (Read-only; master data owned by Venues module)
  async listVenues(accessToken: string, editionId: string, activeOnly = false, signal?: AbortSignal): Promise<Venue[]> {
    const qs = activeOnly ? '?activeOnly=true' : '';
    const res = await apiRequest<{ venues: Venue[] }>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/venues${qs}`,
      { method: 'GET', headers: { Authorization: `Bearer ${accessToken}` }, signal },
    );
    return res.venues;
  },

  // Sessions
  async listSessions(accessToken: string, editionId: string, filters: SessionFilters = {}, signal?: AbortSignal): Promise<SessionDirectoryPage> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.q?.trim()) params.set('q', filters.q.trim());
    if (filters.trackId) params.set('trackId', filters.trackId);
    if (filters.venueId) params.set('venueId', filters.venueId);
    if (filters.roomId) params.set('roomId', filters.roomId);
    if (filters.sessionDate) params.set('sessionDate', filters.sessionDate);
    if (filters.status) params.set('status', filters.status);
    if (filters.sessionType) params.set('sessionType', filters.sessionType);
    if (filters.publishJobStatus) params.set('publishJobStatus', filters.publishJobStatus);

    const qs = params.toString();
    return apiRequest<SessionDirectoryPage>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/sessions${qs ? `?${qs}` : ''}`,
      { method: 'GET', headers: { Authorization: `Bearer ${accessToken}` }, signal },
    );
  },

  async getSession(accessToken: string, editionId: string, sessionId: string, signal?: AbortSignal): Promise<SessionDetail> {
    return apiRequest<SessionDetail>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/sessions/${encodeURIComponent(sessionId)}`,
      { method: 'GET', headers: { Authorization: `Bearer ${accessToken}` }, signal },
    );
  },

  async createSession(accessToken: string, editionId: string, input: CreateSessionInput): Promise<SessionRecord> {
    return apiRequest<SessionRecord>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/sessions`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      },
    );
  },

  async updateSession(accessToken: string, editionId: string, sessionId: string, input: UpdateSessionInput): Promise<SessionRecord> {
    return apiRequest<SessionRecord>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/sessions/${encodeURIComponent(sessionId)}`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      },
    );
  },

  async transitionStatus(accessToken: string, editionId: string, sessionId: string, status: SessionStatus, reason?: string): Promise<SessionRecord> {
    return apiRequest<SessionRecord>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/sessions/${encodeURIComponent(sessionId)}/status`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reason }),
      },
    );
  },

  async schedulePublish(accessToken: string, editionId: string, sessionId: string, scheduledPublishAt: string): Promise<SessionRecord> {
    return apiRequest<SessionRecord>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/sessions/${encodeURIComponent(sessionId)}/schedule-publish`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ scheduledPublishAt }),
      },
    );
  },

  async cancelScheduledPublish(accessToken: string, editionId: string, sessionId: string): Promise<SessionRecord> {
    return apiRequest<SessionRecord>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/sessions/${encodeURIComponent(sessionId)}/cancel-schedule`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
  },

  async publishNow(accessToken: string, editionId: string, sessionId: string): Promise<SessionRecord> {
    return apiRequest<SessionRecord>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/sessions/${encodeURIComponent(sessionId)}/publish-now`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
  },

  async unpublishSession(accessToken: string, editionId: string, sessionId: string, reason?: string): Promise<SessionRecord> {
    return apiRequest<SessionRecord>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/sessions/${encodeURIComponent(sessionId)}/unpublish`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      },
    );
  },

  async getPublishingHistory(accessToken: string, editionId: string, sessionId: string, signal?: AbortSignal): Promise<PublishingHistoryEntry[]> {
    const res = await apiRequest<{ history: PublishingHistoryEntry[] }>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/sessions/${encodeURIComponent(sessionId)}/publishing-history`,
      { method: 'GET', headers: { Authorization: `Bearer ${accessToken}` }, signal },
    );
    return res.history;
  },

  // Speaker Assignments
  async listEligibleSpeakers(accessToken: string, editionId: string, search?: string, signal?: AbortSignal): Promise<EligibleSpeaker[]> {
    const params = new URLSearchParams();
    if (search?.trim()) params.set('q', search.trim());
    const qs = params.toString();
    const res = await apiRequest<{ speakers: EligibleSpeaker[] }>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/eligible-speakers${qs ? `?${qs}` : ''}`,
      { method: 'GET', headers: { Authorization: `Bearer ${accessToken}` }, signal },
    );
    return res.speakers;
  },

  async assignSpeaker(accessToken: string, editionId: string, sessionId: string, input: AssignSpeakerInput): Promise<{ id: string }> {
    return apiRequest<{ id: string }>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/sessions/${encodeURIComponent(sessionId)}/speakers`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      },
    );
  },

  async updateSpeakerAssignment(
    accessToken: string,
    editionId: string,
    sessionId: string,
    speakerProfileId: string,
    input: { role?: string; displayOrder?: number; isModerator?: boolean },
  ): Promise<{ id: string }> {
    return apiRequest<{ id: string }>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/sessions/${encodeURIComponent(sessionId)}/speakers/${encodeURIComponent(speakerProfileId)}`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      },
    );
  },

  async removeSpeakerAssignment(accessToken: string, editionId: string, sessionId: string, speakerProfileId: string): Promise<{ success: boolean }> {
    return apiRequest<{ success: boolean }>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/sessions/${encodeURIComponent(sessionId)}/speakers/${encodeURIComponent(speakerProfileId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
  },

  // Schedule Views
  async getSchedule(
    accessToken: string,
    editionId: string,
    groupBy: 'date' | 'track' | 'room' = 'date',
    date?: string,
    trackId?: string,
    signal?: AbortSignal,
  ): Promise<ScheduleViewResult> {
    const params = new URLSearchParams({ groupBy });
    if (date) params.set('date', date);
    if (trackId) params.set('trackId', trackId);
    return apiRequest<ScheduleViewResult>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/schedule?${params.toString()}`,
      { method: 'GET', headers: { Authorization: `Bearer ${accessToken}` }, signal },
    );
  },

  async applySessionDelay(
    accessToken: string,
    editionId: string,
    input: import('./programme-types').ApplySessionDelayInput,
  ): Promise<import('./programme-types').ApplySessionDelayResult> {
    return apiRequest<import('./programme-types').ApplySessionDelayResult>(
      `/admin/conferences/${encodeURIComponent(editionId)}/programme/sessions/apply-delay`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      },
    );
  },
};

