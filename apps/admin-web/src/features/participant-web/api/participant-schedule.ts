import { participantRequest } from './participant-client';

export type ParticipantSessionSpeaker = {
  id: string;
  name: string;
  role: string;
  isModerator: boolean;
  affiliation?: string | null;
  designation?: string | null;
  photoUrl?: string | null;
};

export type ParticipantSessionRoom = {
  id: string;
  name: string;
  roomCode?: string | null;
  venueName?: string | null;
  venue?: {
    id: string;
    name: string;
    address?: string | null;
    city?: string | null;
  } | null;
  building?: {
    id: string;
    name: string;
    buildingCode?: string | null;
  } | null;
  floor?: {
    id: string;
    name: string;
    floorNumber: number;
  } | null;
};

export type ParticipantSessionTrack = {
  id: string;
  name: string;
};

export type ParticipantSessionItem = {
  id: string;
  title: string;
  shortDescription?: string | null;
  description?: string | null;
  sessionType: string;
  sessionDate: string | null;
  startTime: string | null;
  endTime: string | null;
  timezone: string;
  status: string;
  track?: ParticipantSessionTrack | null;
  room?: ParticipantSessionRoom | null;
  speakers: ParticipantSessionSpeaker[];
};

export type ParticipantScheduleGroup = {
  label: string;
  sessions: ParticipantSessionItem[];
};

export type ParticipantScheduleResponse = {
  groupBy: string;
  groups: ParticipantScheduleGroup[];
};

export type ParticipantTrackItem = {
  id: string;
  name: string;
  description?: string | null;
  displayOrder?: number;
};

export type ParticipantBookmarkRecord = {
  sessionId: string;
  bookmarkedAt: string;
};

export type ParticipantScheduleConflict = {
  sessionId: string;
  conflictingSessionIds: string[];
  conflictingTitles: string[];
};

export type ParticipantSessionDetailResponse = {
  id: string;
  conferenceEditionId: string;
  title: string;
  shortDescription?: string | null;
  description?: string | null;
  sessionType: string;
  sessionDate: string | null;
  startTime: string | null;
  endTime: string | null;
  timezone: string;
  status: string;
  track?: ParticipantSessionTrack | null;
  room?: ParticipantSessionRoom | null;
  speakers: Array<{
    assignmentId?: string;
    speakerProfileId?: string;
    role: string;
    isModerator: boolean;
    name: string;
    affiliation?: string | null;
    designation?: string | null;
    photoUrl?: string | null;
    speaker?: {
      id: string;
      name: string;
    };
  }>;
};

export type SpeakerScheduleAssignment = {
  assignmentId?: string;
  role: string;
  isModerator: boolean;
  session: Omit<ParticipantSessionItem, 'speakers'>;
};

export const participantScheduleApi = {
  getSchedule(conferenceEditionId: string, signal?: AbortSignal) {
    return participantRequest<ParticipantScheduleResponse>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/programme/schedule`,
      { method: 'GET', signal },
    );
  },

  getSessionDetail(
    conferenceEditionId: string,
    sessionId: string,
    signal?: AbortSignal,
  ) {
    return participantRequest<ParticipantSessionDetailResponse>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/programme/sessions/${encodeURIComponent(sessionId)}`,
      { method: 'GET', signal },
    );
  },

  async getTracks(
    conferenceEditionId: string,
    signal?: AbortSignal,
  ): Promise<ParticipantTrackItem[]> {
    const res = await participantRequest<{ tracks: ParticipantTrackItem[] }>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/programme/tracks`,
      { method: 'GET', signal },
    );
    return res.tracks ?? [];
  },

  async getBookmarks(
    conferenceEditionId: string,
    signal?: AbortSignal,
  ): Promise<ParticipantBookmarkRecord[]> {
    const res = await participantRequest<{ bookmarks: ParticipantBookmarkRecord[] }>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/programme/bookmarks`,
      { method: 'GET', signal },
    );
    return res.bookmarks ?? [];
  },

  addBookmark(conferenceEditionId: string, sessionId: string) {
    return participantRequest<{
      sessionId: string;
      bookmarkedAt: string;
      action: 'created' | 'already_exists';
    }>(`/conferences/${encodeURIComponent(conferenceEditionId)}/programme/bookmarks`, {
      method: 'POST',
      body: JSON.stringify({ sessionId }),
    });
  },

  removeBookmark(conferenceEditionId: string, sessionId: string) {
    return participantRequest<{ sessionId: string; action: 'deleted' | 'not_found' }>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/programme/bookmarks/${encodeURIComponent(sessionId)}`,
      { method: 'DELETE' },
    );
  },

  async getSpeakerSchedule(
    conferenceEditionId: string,
    speakerProfileId: string,
    signal?: AbortSignal,
  ): Promise<SpeakerScheduleAssignment[]> {
    const res = await participantRequest<{ schedule: SpeakerScheduleAssignment[] }>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/programme/speakers/${encodeURIComponent(speakerProfileId)}/schedule`,
      { method: 'GET', signal },
    );
    return res.schedule ?? [];
  },
};
