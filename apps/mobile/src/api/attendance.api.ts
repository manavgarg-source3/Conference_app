import { apiClient } from '../services/api-client.service';
import type {
  AttendanceTokenData,
  ParticipantAttendanceData,
} from '../types/attendance';

export interface GeofenceCheckInPayload {
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  sessionId?: string;
}

export interface GeofenceCheckInResult {
  attendanceId: string;
  checkedInAt: string;
  message: string;
}

export const attendanceApi = {
  /**
   * Issue a short-lived signed attendance JWT for live scanner verification
   */
  async getToken(conferenceEditionId: string): Promise<AttendanceTokenData> {
    const response = await apiClient.get<{
      success: boolean;
      data: AttendanceTokenData;
    }>(`/conferences/${conferenceEditionId}/attendance-token`);
    return response.data.data;
  },

  /**
   * Fetch authenticated participant's attendance log and certificate eligibility
   */
  async getMyAttendance(
    conferenceEditionId: string
  ): Promise<ParticipantAttendanceData> {
    const response = await apiClient.get<{
      success: boolean;
      data: ParticipantAttendanceData;
    }>(`/conferences/${conferenceEditionId}/me/attendance`);
    return response.data.data;
  },

  /**
   * Submit geofence-based location self check-in
   */
  async geofenceCheckIn(
    conferenceEditionId: string,
    payload: GeofenceCheckInPayload
  ): Promise<GeofenceCheckInResult> {
    const response = await apiClient.post<{
      success: boolean;
      data: GeofenceCheckInResult;
    }>(`/conferences/${conferenceEditionId}/attendance/geofence-checkin`, payload);
    return response.data.data;
  },
};
