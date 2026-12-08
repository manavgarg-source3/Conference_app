export type SessionType =
  | 'KEYNOTE'
  | 'WORKSHOP'
  | 'PANEL'
  | 'PRESENTATION'
  | 'DISCUSSION'
  | 'BREAK'
  | 'OTHER';

export type SessionStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'PUBLISHED'
  | 'CANCELLED'
  | 'COMPLETED';

export type PublishJobStatus = 'NONE' | 'PENDING' | 'PROCESSING' | 'FAILED';

export type SpeakerSessionRole =
  | 'KEYNOTE_SPEAKER'
  | 'PRESENTER'
  | 'PANELIST'
  | 'MODERATOR'
  | 'CO_SPEAKER'
  | 'OTHER';

export const SESSION_TYPES: readonly SessionType[] = [
  'KEYNOTE',
  'WORKSHOP',
  'PANEL',
  'PRESENTATION',
  'DISCUSSION',
  'BREAK',
  'OTHER',
];

export const SESSION_STATUSES: readonly SessionStatus[] = [
  'DRAFT',
  'SCHEDULED',
  'PUBLISHED',
  'CANCELLED',
  'COMPLETED',
];

export const SPEAKER_SESSION_ROLES: readonly SpeakerSessionRole[] = [
  'KEYNOTE_SPEAKER',
  'PRESENTER',
  'PANELIST',
  'MODERATOR',
  'CO_SPEAKER',
  'OTHER',
];

export interface ProgrammeOverview {
  timezone: string;
  totalSessions: number;
  draftSessions: number;
  scheduledSessions: number;
  publishedSessions: number;
  cancelledSessions: number;
  completedSessions?: number;
  scheduledPublishCount?: number;
  failedPublishCount?: number;
  upcomingSessionsCount?: number;
  needsAttentionCount?: number;
  nextScheduledPublish?: {
    id: string;
    title: string;
    scheduledPublishAt: string;
    timezone: string;
  } | null;
  tracksCount: number;
  venuesCount: number;
  roomsCount: number;
  byTrack?: Array<{
    trackId: string | null;
    trackName: string;
    total: number;
    published: number;
    draft: number;
    scheduledPublish: number;
  }>;
  byDay?: Array<{
    date: string;
    total: number;
    published: number;
  }>;
}

export interface PublishingHistoryEntry {
  id: string;
  action: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actor: {
    id: string;
    name: string;
    email: string;
  } | null;
}

export interface ProgrammeTrack {
  id: string;
  conferenceEditionId: string;
  name: string;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
  sessionCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProgrammeRoom {
  id: string;
  venueId: string;
  conferenceEditionId: string;
  name: string;
  roomCode: string;
  capacity: number | null;
  description: string | null;
  isActive: boolean;
  building?: {
    id: string;
    name: string;
    buildingCode: string;
    isActive: boolean;
  } | null;
  floor?: {
    id: string;
    name: string;
    floorNumber: number;
    isActive: boolean;
  } | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    sessions: number;
  };
}

export interface ProgrammeVenue {
  id: string;
  conferenceEditionId: string;
  name: string;
  address: string | null;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  rooms: ProgrammeRoom[];
}

export interface AssignedSpeaker {
  assignmentId: string;
  speakerProfileId: string;
  role: SpeakerSessionRole;
  displayOrder: number;
  isModerator: boolean;
  name: string;
  affiliation: string | null;
  designation: string | null;
  photoUrl: string | null;
  speakerStatus: string;
  speaker?: {
    id: string;
    name: string;
    email?: string;
    affiliation: string | null;
    designation: string | null;
    bio: string | null;
    photoUrl: string | null;
    status: string;
  };
}

export interface SessionRoomSummary {
  id: string;
  name: string;
  roomCode: string;
  venueName?: string;
  capacity?: number | null;
  description?: string | null;
  venue?: ProgrammeVenue;
  building?: {
    id: string;
    name: string;
    buildingCode: string;
  } | null;
  floor?: {
    id: string;
    name: string;
    floorNumber: number;
  } | null;
}

export interface SessionRecord {
  id: string;
  conferenceEditionId: string;
  title: string;
  shortDescription: string | null;
  description: string | null;
  sessionType: SessionType;
  sessionDate: string | null;
  startTime: string | null;
  endTime: string | null;
  timezone: string;
  status: SessionStatus;
  scheduledPublishAt?: string | null;
  publishedAt?: string | null;
  publishJobStatus?: PublishJobStatus;
  scheduledByUserId?: string | null;
  publishAttempts?: number;
  lastPublishAttemptAt?: string | null;
  publishError?: string | null;
  displayOrder: number;
  track: { id: string; name: string } | null;
  room: SessionRoomSummary | null;
  speakers: AssignedSpeaker[];
  createdAt: string;
  updatedAt: string;
}

export interface SessionDetail extends SessionRecord {
  track: ProgrammeTrack | null;
  room: SessionRoomSummary | null;
  speakers: Array<
    AssignedSpeaker & {
      speaker: {
        id: string;
        name: string;
        email?: string;
        affiliation: string | null;
        designation: string | null;
        bio: string | null;
        photoUrl: string | null;
        status: string;
      };
    }
  >;
}

export interface SessionDirectoryPage {
  sessions: SessionRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface SessionFilters {
  page?: number;
  limit?: number;
  q?: string;
  trackId?: string;
  venueId?: string;
  roomId?: string;
  sessionDate?: string;
  status?: SessionStatus | '';
  sessionType?: SessionType | '';
  publishJobStatus?: PublishJobStatus | '';
}

export type DelayScope =
  | 'UPCOMING_FROM_NOW'
  | 'FROM_SESSION'
  | 'ALL_ON_DATE'
  | 'ALL_ACTIVE';

export interface ApplySessionDelayPayload {
  delayMinutes: number;
  scope: DelayScope;
  fromSessionId?: string;
  sessionDate?: string;
  reason?: string;
}

export interface ApplySessionDelayResult {
  affectedCount: number;
  delayMinutes: number;
  scope: DelayScope;
  updatedSessions: Array<{
    id: string;
    title: string;
    startTime: string;
    endTime: string;
  }>;
}

export interface EligibleSpeaker {
  id: string;
  name: string;
  email?: string;
  affiliation: string | null;
  designation: string | null;
  status: string;
  photoUrl: string | null;
}

export interface ScheduleSessionItem {
  id: string;
  title: string;
  shortDescription: string | null;
  sessionType: SessionType;
  sessionDate: string | null;
  startTime: string | null;
  endTime: string | null;
  timezone: string;
  status: SessionStatus;
  track: { id: string; name: string } | null;
  room: {
    id: string;
    name: string;
    roomCode: string;
    venueName: string;
  } | null;
  speakers: Array<{
    id: string;
    name: string;
    role: SpeakerSessionRole;
    isModerator: boolean;
    affiliation: string | null;
    photoUrl: string | null;
  }>;
}

export interface ScheduleGroup {
  label: string;
  sessions: ScheduleSessionItem[];
}

export interface ScheduleViewResult {
  groupBy: 'date' | 'track' | 'room';
  groups: ScheduleGroup[];
}

export interface CreateTrackPayload {
  name: string;
  description?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

export interface CreateSessionPayload {
  title: string;
  shortDescription?: string | null;
  description?: string | null;
  sessionType?: SessionType;
  trackId?: string | null;
  roomId?: string | null;
  sessionDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  timezone?: string;
  status?: SessionStatus;
  displayOrder?: number;
}

export type UpdateSessionPayload = Partial<Omit<CreateSessionPayload, 'status'>>;

export interface AssignSpeakerPayload {
  speakerProfileId: string;
  role: SpeakerSessionRole;
  displayOrder?: number;
  isModerator?: boolean;
}

export interface UpdateSpeakerAssignmentPayload {
  role?: SpeakerSessionRole;
  displayOrder?: number;
  isModerator?: boolean;
}
