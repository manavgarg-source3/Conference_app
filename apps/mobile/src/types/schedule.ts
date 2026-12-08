export interface SessionSpeaker {
  id: string;
  name: string;
  role: string;
  isModerator: boolean;
  affiliation?: string | null;
  photoUrl?: string | null;
}

export interface SessionRoom {
  id: string;
  name: string;
  roomCode?: string | null;
  venueName?: string;
  venue?: {
    id: string;
    name: string;
    address?: string | null;
    city?: string | null;
    latitude?: number | string | null;
    longitude?: number | string | null;
    mapZoom?: number | null;
  } | null;
  building?: {
    id: string;
    name: string;
    buildingCode?: string | null;
    latitude?: number | string | null;
    longitude?: number | string | null;
    floorPlanUrl?: string | null;
  } | null;
  floor?: {
    id: string;
    name: string;
    floorNumber: number;
    floorPlanUrl?: string | null;
  } | null;
  indoorX?: number | string | null;
  indoorY?: number | string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
}

export interface SessionTrack {
  id: string;
  name: string;
}

export interface SessionItem {
  id: string;
  title: string;
  shortDescription?: string | null;
  description?: string | null;
  sessionType: string;
  sessionDate: string | null; // e.g. '2027-02-15'
  startTime: string | null; // ISO string
  endTime: string | null; // ISO string
  timezone: string;
  status: string;
  track?: SessionTrack | null;
  room?: SessionRoom | null;
  speakers: SessionSpeaker[];
}

export interface ScheduleGroup {
  label: string; // e.g. '2027-02-15'
  sessions: SessionItem[];
}

export interface ScheduleResponse {
  groupBy: string;
  groups: ScheduleGroup[];
}

export interface TrackItem {
  id: string;
  name: string;
  description?: string | null;
  displayOrder?: number;
}

export interface BookmarkRecord {
  sessionId: string;
  bookmarkedAt: string;
}

export interface ScheduleConflict {
  sessionId: string;
  conflictingSessionIds: string[];
  conflictingTitles: string[];
}
