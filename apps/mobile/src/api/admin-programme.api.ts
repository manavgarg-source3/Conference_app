import { apiClient } from '../services/api-client.service';
import type {
  ApplySessionDelayPayload,
  ApplySessionDelayResult,
  AssignSpeakerPayload,
  CreateSessionPayload,
  CreateTrackPayload,
  EligibleSpeaker,
  ProgrammeOverview,
  ProgrammeTrack,
  ProgrammeVenue,
  PublishingHistoryEntry,
  ScheduleViewResult,
  SessionDetail,
  SessionDirectoryPage,
  SessionFilters,
  SessionRecord,
  SessionStatus,
  UpdateSessionPayload,
  UpdateSpeakerAssignmentPayload,
} from '../types/programme';

function buildSessionParams(filters: SessionFilters = {}): Record<string, string | number> {
  const params: Record<string, string | number> = {
    page: filters.page ?? 1,
    limit: filters.limit ?? 20,
  };
  if (filters.q?.trim()) params.q = filters.q.trim();
  if (filters.trackId) params.trackId = filters.trackId;
  if (filters.venueId) params.venueId = filters.venueId;
  if (filters.roomId) params.roomId = filters.roomId;
  if (filters.sessionDate) params.sessionDate = filters.sessionDate;
  if (filters.status) params.status = filters.status;
  if (filters.sessionType) params.sessionType = filters.sessionType;
  if (filters.publishJobStatus) params.publishJobStatus = filters.publishJobStatus;
  return params;
}

export const adminProgrammeApi = {
  getOverview: async (conferenceEditionId: string): Promise<ProgrammeOverview> => {
    const response = await apiClient.get<{ success: boolean; data: ProgrammeOverview }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/overview`
    );
    return response.data.data;
  },

  listTracks: async (conferenceEditionId: string): Promise<ProgrammeTrack[]> => {
    const response = await apiClient.get<{
      success: boolean;
      data: { tracks: ProgrammeTrack[] };
    }>(`/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/tracks`);
    return response.data.data.tracks;
  },

  createTrack: async (
    conferenceEditionId: string,
    payload: CreateTrackPayload
  ): Promise<ProgrammeTrack> => {
    const response = await apiClient.post<{ success: boolean; data: ProgrammeTrack }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/tracks`,
      payload
    );
    return response.data.data;
  },

  updateTrack: async (
    conferenceEditionId: string,
    trackId: string,
    payload: Partial<CreateTrackPayload>
  ): Promise<ProgrammeTrack> => {
    const response = await apiClient.patch<{ success: boolean; data: ProgrammeTrack }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/tracks/${encodeURIComponent(trackId)}`,
      payload
    );
    return response.data.data;
  },

  listVenues: async (
    conferenceEditionId: string,
    activeOnly = false
  ): Promise<ProgrammeVenue[]> => {
    const response = await apiClient.get<{
      success: boolean;
      data: { venues: ProgrammeVenue[] };
    }>(`/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/venues`, {
      params: activeOnly ? { activeOnly: 'true' } : undefined,
    });
    return response.data.data.venues;
  },

  listSessions: async (
    conferenceEditionId: string,
    filters: SessionFilters = {}
  ): Promise<SessionDirectoryPage> => {
    const response = await apiClient.get<{
      success: boolean;
      data: SessionDirectoryPage;
    }>(`/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/sessions`, {
      params: buildSessionParams(filters),
    });
    return response.data.data;
  },

  getSession: async (
    conferenceEditionId: string,
    sessionId: string
  ): Promise<SessionDetail> => {
    const response = await apiClient.get<{ success: boolean; data: SessionDetail }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/sessions/${encodeURIComponent(sessionId)}`
    );
    return response.data.data;
  },

  createSession: async (
    conferenceEditionId: string,
    payload: CreateSessionPayload
  ): Promise<SessionRecord> => {
    const response = await apiClient.post<{ success: boolean; data: SessionRecord }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/sessions`,
      payload
    );
    return response.data.data;
  },

  updateSession: async (
    conferenceEditionId: string,
    sessionId: string,
    payload: UpdateSessionPayload
  ): Promise<SessionRecord> => {
    const response = await apiClient.patch<{ success: boolean; data: SessionRecord }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/sessions/${encodeURIComponent(sessionId)}`,
      payload
    );
    return response.data.data;
  },

  transitionStatus: async (
    conferenceEditionId: string,
    sessionId: string,
    status: SessionStatus,
    reason?: string
  ): Promise<SessionRecord> => {
    const response = await apiClient.post<{ success: boolean; data: SessionRecord }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/sessions/${encodeURIComponent(sessionId)}/status`,
      { status, reason }
    );
    return response.data.data;
  },

  publishNow: async (
    conferenceEditionId: string,
    sessionId: string
  ): Promise<SessionRecord> => {
    const response = await apiClient.post<{ success: boolean; data: SessionRecord }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/sessions/${encodeURIComponent(sessionId)}/publish-now`
    );
    return response.data.data;
  },

  unpublishSession: async (
    conferenceEditionId: string,
    sessionId: string,
    reason?: string
  ): Promise<SessionRecord> => {
    const response = await apiClient.post<{ success: boolean; data: SessionRecord }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/sessions/${encodeURIComponent(sessionId)}/unpublish`,
      reason ? { reason } : {}
    );
    return response.data.data;
  },

  schedulePublish: async (
    conferenceEditionId: string,
    sessionId: string,
    scheduledPublishAt: string
  ): Promise<SessionRecord> => {
    const response = await apiClient.post<{ success: boolean; data: SessionRecord }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/sessions/${encodeURIComponent(sessionId)}/schedule-publish`,
      { scheduledPublishAt }
    );
    return response.data.data;
  },

  cancelScheduledPublish: async (
    conferenceEditionId: string,
    sessionId: string
  ): Promise<SessionRecord> => {
    const response = await apiClient.post<{ success: boolean; data: SessionRecord }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/sessions/${encodeURIComponent(sessionId)}/cancel-schedule`
    );
    return response.data.data;
  },

  getPublishingHistory: async (
    conferenceEditionId: string,
    sessionId: string
  ): Promise<PublishingHistoryEntry[]> => {
    const response = await apiClient.get<{
      success: boolean;
      data: { history: PublishingHistoryEntry[] };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/sessions/${encodeURIComponent(sessionId)}/publishing-history`
    );
    return response.data.data.history;
  },

  listEligibleSpeakers: async (
    conferenceEditionId: string,
    q?: string
  ): Promise<EligibleSpeaker[]> => {
    const response = await apiClient.get<{
      success: boolean;
      data: { speakers: EligibleSpeaker[] };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/eligible-speakers`,
      { params: q?.trim() ? { q: q.trim() } : undefined }
    );
    return response.data.data.speakers;
  },

  assignSpeaker: async (
    conferenceEditionId: string,
    sessionId: string,
    payload: AssignSpeakerPayload
  ): Promise<{ id: string }> => {
    const response = await apiClient.post<{ success: boolean; data: { id: string } }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/sessions/${encodeURIComponent(sessionId)}/speakers`,
      payload
    );
    return response.data.data;
  },

  updateSpeakerAssignment: async (
    conferenceEditionId: string,
    sessionId: string,
    speakerProfileId: string,
    payload: UpdateSpeakerAssignmentPayload
  ): Promise<{ id: string }> => {
    const response = await apiClient.patch<{ success: boolean; data: { id: string } }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/sessions/${encodeURIComponent(sessionId)}/speakers/${encodeURIComponent(speakerProfileId)}`,
      payload
    );
    return response.data.data;
  },

  removeSpeakerAssignment: async (
    conferenceEditionId: string,
    sessionId: string,
    speakerProfileId: string
  ): Promise<{ success: boolean }> => {
    const response = await apiClient.delete<{
      success: boolean;
      data: { success: boolean };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/sessions/${encodeURIComponent(sessionId)}/speakers/${encodeURIComponent(speakerProfileId)}`
    );
    return response.data.data;
  },

  getSchedule: async (
    conferenceEditionId: string,
    params: {
      groupBy?: 'date' | 'track' | 'room';
      date?: string;
      trackId?: string;
      status?: SessionStatus;
    } = {}
  ): Promise<ScheduleViewResult> => {
    const query: Record<string, string> = {
      groupBy: params.groupBy ?? 'date',
    };
    if (params.date) query.date = params.date;
    if (params.trackId) query.trackId = params.trackId;
    if (params.status) query.status = params.status;

    const response = await apiClient.get<{
      success: boolean;
      data: ScheduleViewResult;
    }>(`/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/schedule`, {
      params: query,
    });
    return response.data.data;
  },

  applySessionDelay: async (
    conferenceEditionId: string,
    payload: ApplySessionDelayPayload
  ): Promise<ApplySessionDelayResult> => {
    const response = await apiClient.post<{
      success: boolean;
      data: ApplySessionDelayResult;
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/programme/sessions/apply-delay`,
      payload
    );
    return response.data.data;
  },
};
