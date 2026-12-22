export type ParticipantPassType = 'CONFERENCE_ONLY' | 'WORKSHOP_ONLY' | 'BOTH';

export interface AttendanceTokenData {
  token: string;
  expiresIn: number;
  passType?: ParticipantPassType;
}

export interface EventAttendanceRecord {
  id: string;
  checkInAt: string;
  checkOutAt: string | null;
  checkInMethod: 'MANUAL' | 'QR_SCAN';
  status: string;
}

export interface SessionAttendanceRecord {
  id: string;
  sessionId: string;
  sessionTitle: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  roomName: string | null;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
  checkInAt: string | null;
}

export interface CertificateEligibility {
  isEligible: boolean;
  eventCheckedIn: boolean;
  sessionsAttended: number;
  totalSessions: number;
  statusMessage: string;
}

export interface ParticipantAttendanceData {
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
  certificateEligibility: CertificateEligibility;
}
