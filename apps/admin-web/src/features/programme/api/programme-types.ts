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

export type SpeakerSessionRole =
  | 'KEYNOTE_SPEAKER'
  | 'PRESENTER'
  | 'PANELIST'
  | 'MODERATOR'
  | 'CO_SPEAKER'
  | 'OTHER';

export interface ProgrammeOverview {
  timezone: string;
  totalSessions: number;
  draftSessions: number;
  scheduledSessions: number;
  publishedSessions: number;
  cancelledSessions: number;
  tracksCount: number;
  venuesCount: number;
  roomsCount: number;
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

export interface Room {
  id: string;
  venueId: string;
  conferenceEditionId: string;
  name: string;
  roomCode: string;
  capacity: number | null;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    sessions: number;
  };
}

export interface Venue {
  id: string;
  conferenceEditionId: string;
  name: string;
  address: string | null;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  rooms: Room[];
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
  venue?: Venue;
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

export interface EligibleSpeaker {
  id: string;
  name: string;
  email?: string;
  affiliation: string | null;
  designation: string | null;
  status: string;
  photoUrl: string | null;
}

export interface ScheduleGroup {
  label: string;
  sessions: Array<{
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
  }>;
}

export interface ScheduleViewResult {
  groupBy: 'date' | 'track' | 'room';
  groups: ScheduleGroup[];
}

export interface CreateTrackInput {
  name: string;
  description?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

export interface CreateVenueInput {
  name: string;
  address?: string | null;
  description?: string | null;
  isActive?: boolean;
}

export interface CreateRoomInput {
  name: string;
  roomCode: string;
  capacity?: number | null;
  description?: string | null;
  isActive?: boolean;
}

export interface CreateSessionInput {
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

export type UpdateSessionInput = Partial<Omit<CreateSessionInput, 'status'>>;

export interface AssignSpeakerInput {
  speakerProfileId: string;
  role?: SpeakerSessionRole;
  displayOrder?: number;
  isModerator?: boolean;
}

export interface SessionFilters {
  page?: number;
  limit?: number;
  q?: string;
  trackId?: string;
  roomId?: string;
  sessionDate?: string;
  status?: SessionStatus;
  sessionType?: SessionType;
}
