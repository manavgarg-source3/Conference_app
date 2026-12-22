import { apiClient } from '../services/api-client.service';
import type { ParticipantPassType } from '../types/attendance';

export type AttendanceGateType = 'ALL' | 'CONFERENCE' | 'WORKSHOP';

export interface AttendanceSummary {
  eligible: number;
  checkedIn: number;
  checkedOut: number;
  notCheckedIn: number;
  attendancePercentage: number;
  sessionSummary: Record<string, number>;
}

export interface AttendanceParticipant {
  id: string;
  registrationId: string;
  passType?: ParticipantPassType;
  user: {
    name: string;
  };
}

export interface ScanResult {
  duplicate: boolean;
  participant: AttendanceParticipant;
  attendance: {
    id: string;
    checkInAt: string;
    checkInMethod: string;
    status: string;
  };
}

export interface AttendanceSessionItem {
  id: string;
  title: string;
  sessionType?: string;
  status: string;
  sessionDate: string | null;
  startTime: string | null;
  endTime: string | null;
  timezone: string;
}

export type SessionAttendanceStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED';

export interface SessionDirectoryParticipant {
  membershipId: string;
  registrationId: string;
  name: string;
  passType?: ParticipantPassType;
  attendance: {
    id?: string;
    status: SessionAttendanceStatus;
    checkInAt?: string | null;
    checkOutAt?: string | null;
    checkInMethod?: string | null;
  } | null;
}

export interface SessionDirectoryResult {
  session: {
    id: string;
    title: string;
    sessionType?: string;
    status: string;
    sessionDate?: string | null;
    startTime?: string | null;
    timezone?: string;
  };
  participants: SessionDirectoryParticipant[];
}

export interface EventAttendanceRecord {
  id: string;
  conferenceEditionId: string;
  membershipId: string;
  checkInAt: string;
  checkOutAt: string | null;
  checkInMethod: string;
  checkOutMethod: string | null;
  status: string;
  membership: {
    registrationId: string;
    user: {
      name: string;
    };
  };
}

export interface EventAttendancePage {
  items: EventAttendanceRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ParticipantEventHistoryEntry {
  id: string;
  checkInAt: string;
  checkOutAt: string | null;
  checkInMethod: string;
  checkOutMethod: string | null;
  status: string;
}

export interface AttendanceReportResult {
  timezone: string;
  eventByDate: Array<{ day: string; count: number }>;
  sessionSummary: Array<{
    sessionId: string;
    title: string;
    status: string;
    count: number;
  }>;
}

export const adminAttendanceApi = {
  /**
   * Get attendance overview metrics for an edition
   */
  async getOverview(conferenceEditionId: string): Promise<AttendanceSummary> {
    const response = await apiClient.get<{ success: boolean; data: AttendanceSummary }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/attendance/overview`
    );
    return response.data.data;
  },

  /**
   * Event attendance paginated directory
   */
  async listEventAttendances(
    conferenceEditionId: string,
    params: {
      page?: number;
      limit?: number;
      q?: string;
      status?: 'CHECKED_IN' | 'CHECKED_OUT';
    } = {}
  ): Promise<EventAttendancePage> {
    const query: Record<string, string | number> = {
      page: params.page ?? 1,
      limit: params.limit ?? 25,
    };
    if (params.q?.trim()) query.q = params.q.trim();
    if (params.status) query.status = params.status;

    const response = await apiClient.get<{
      success: boolean;
      data: EventAttendancePage;
    }>(`/admin/conferences/${encodeURIComponent(conferenceEditionId)}/attendance/events`, {
      params: query,
    });
    return response.data.data;
  },

  /**
   * Correct event attendance timestamps with mandatory audit reason
   */
  async correctEventAttendance(
    conferenceEditionId: string,
    attendanceId: string,
    payload: {
      checkInAt?: string;
      checkOutAt?: string | null;
      reason: string;
    }
  ): Promise<EventAttendanceRecord> {
    const response = await apiClient.patch<{
      success: boolean;
      data: EventAttendanceRecord;
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/attendance/events/${encodeURIComponent(attendanceId)}`,
      payload
    );
    return response.data.data;
  },

  /**
   * Participant event attendance history
   */
  async getParticipantHistory(
    conferenceEditionId: string,
    registrationId: string
  ): Promise<ParticipantEventHistoryEntry[]> {
    const response = await apiClient.get<{
      success: boolean;
      data: ParticipantEventHistoryEntry[];
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/attendance/history/${encodeURIComponent(registrationId)}`
    );
    return response.data.data;
  },

  /**
   * Date-wise & session-wise attendance reports
   */
  async getReports(
    conferenceEditionId: string,
    params: { from?: string; to?: string; sessionId?: string } = {}
  ): Promise<AttendanceReportResult> {
    const query: Record<string, string> = {};
    if (params.from) query.from = params.from;
    if (params.to) query.to = params.to;
    if (params.sessionId) query.sessionId = params.sessionId;
    const response = await apiClient.get<{
      success: boolean;
      data: AttendanceReportResult;
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/attendance/reports`,
      { params: Object.keys(query).length ? query : undefined }
    );
    return response.data.data;
  },

  /**
   * Server-validated QR scan check-in
   */
  async scanToken(
    conferenceEditionId: string,
    token: string,
    gateType: AttendanceGateType = 'ALL',
  ): Promise<ScanResult> {
    const response = await apiClient.post<{ success: boolean; data: ScanResult }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/attendance/scan`,
      { token, gateType }
    );
    return response.data.data;
  },

  /**
   * Server-validated QR scan for a published session
   */
  async scanSessionToken(
    conferenceEditionId: string,
    sessionId: string,
    token: string
  ): Promise<ScanResult> {
    const response = await apiClient.post<{ success: boolean; data: ScanResult }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/attendance/sessions/${encodeURIComponent(sessionId)}/scan`,
      { token }
    );
    return response.data.data;
  },

  /**
   * Manual registration ID check-in
   */
  async manualCheckIn(
    conferenceEditionId: string,
    registrationId: string
  ): Promise<ScanResult> {
    const response = await apiClient.post<{ success: boolean; data: ScanResult }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/attendance/check-in`,
      { registrationId, method: 'MANUAL' }
    );
    return response.data.data;
  },

  /**
   * Manual checkout
   */
  async checkOut(
    conferenceEditionId: string,
    registrationId: string
  ): Promise<{ attendance: unknown; participant: AttendanceParticipant }> {
    const response = await apiClient.post<{
      success: boolean;
      data: { attendance: unknown; participant: AttendanceParticipant };
    }>(`/admin/conferences/${encodeURIComponent(conferenceEditionId)}/attendance/check-out`, {
      registrationId,
      method: 'MANUAL',
    });
    return response.data.data;
  },

  /**
   * List sessions for attendance
   */
  async getSessions(conferenceEditionId: string): Promise<AttendanceSessionItem[]> {
    const response = await apiClient.get<{
      success: boolean;
      data: AttendanceSessionItem[];
    }>(`/admin/conferences/${encodeURIComponent(conferenceEditionId)}/attendance/sessions`);
    return response.data.data;
  },

  /**
   * Get session participant roster
   */
  async getSessionDirectory(
    conferenceEditionId: string,
    sessionId: string,
    query?: string
  ): Promise<SessionDirectoryResult> {
    const params = query ? { q: query } : undefined;
    const response = await apiClient.get<{
      success: boolean;
      data: SessionDirectoryResult;
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/attendance/sessions/${encodeURIComponent(sessionId)}`,
      { params }
    );
    return response.data.data;
  },

  /**
   * Mark individual session attendance
   */
  async markSession(
    conferenceEditionId: string,
    sessionId: string,
    registrationId: string,
    status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED',
    reason?: string
  ): Promise<{ duplicate: boolean; attendance: unknown }> {
    const response = await apiClient.post<{
      success: boolean;
      data: { duplicate: boolean; attendance: unknown };
    }>(
      `/admin/conferences/${encodeURIComponent(conferenceEditionId)}/attendance/sessions/${encodeURIComponent(sessionId)}/mark`,
      {
        registrationId,
        status,
        ...(reason ? { reason } : {}),
      }
    );
    return response.data.data;
  },
};
