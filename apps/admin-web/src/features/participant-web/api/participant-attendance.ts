import { participantRequest } from './participant-client';

export type AttendanceCheckInMethod = 'QR_SCAN' | 'MANUAL' | 'GEOFENCE';
export type ParticipantPassType = 'CONFERENCE_ONLY' | 'WORKSHOP_ONLY' | 'BOTH';

export interface AttendanceTokenResponse {
  token: string;
  expiresIn: number;
  passType?: ParticipantPassType;
}

export interface EventAttendanceRecord {
  id: string;
  checkInAt: string;
  checkOutAt: string | null;
  checkInMethod: AttendanceCheckInMethod;
  status: string;
}

export interface SessionAttendanceRecord {
  id: string;
  sessionId: string;
  sessionTitle: string;
  sessionDate: string | null;
  startTime: string | null;
  endTime: string | null;
  roomName: string | null;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
  checkInAt: string | null;
}

export interface CertificateEligibilitySummary {
  isEligible: boolean;
  eventCheckedIn: boolean;
  sessionsAttended: number;
  totalSessions: number;
  statusMessage: string;
}

export interface ParticipantAttendanceResponse {
  membership: {
    id: string;
    registrationId: string;
    membershipType: string;
    status: string;
    roles: Array<{ code: string; name: string }>;
  };
  participantProfile: {
    affiliation: string | null;
    designation: string | null;
    department: string | null;
    country: string | null;
    participantCategory: string | null;
    passType?: ParticipantPassType;
  } | null;
  eventAttendance: EventAttendanceRecord | null;
  sessionAttendances: SessionAttendanceRecord[];
  certificateEligibility: CertificateEligibilitySummary;
}

export interface GeofenceCheckInPayload {
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  sessionId?: string;
}

export interface GeofenceCheckInResponse {
  type: 'EVENT' | 'SESSION';
  sessionId?: string;
  geofenceName: string;
  distanceMeters: number;
  attendanceId: string;
  checkInAt: string;
}

export const participantAttendanceApi = {
  getToken(conferenceEditionId: string, signal?: AbortSignal) {
    return participantRequest<AttendanceTokenResponse>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/attendance-token`,
      { method: 'GET', signal },
    );
  },

  getMyAttendance(conferenceEditionId: string, signal?: AbortSignal) {
    return participantRequest<ParticipantAttendanceResponse>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/me/attendance`,
      { method: 'GET', signal },
    );
  },

  geofenceCheckIn(conferenceEditionId: string, payload: GeofenceCheckInPayload) {
    return participantRequest<GeofenceCheckInResponse>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/attendance/geofence-checkin`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },
};
