import { apiRequest } from '@/lib/api/client';

export type ParticipantPassType = 'CONFERENCE_ONLY' | 'WORKSHOP_ONLY' | 'BOTH';
export type AttendanceGateType = 'ALL' | 'CONFERENCE' | 'WORKSHOP';
export type AttendanceSummary = { eligible: number; checkedIn: number; checkedOut: number; notCheckedIn: number; attendancePercentage: number; sessionSummary: Record<string, number> };
export type EventAttendance = { id: string; checkInAt: string; checkOutAt: string | null; checkInMethod: string; status: string; membership: { registrationId: string; user: { name: string }; participantProfile?: { passType: ParticipantPassType } | null } };
export type AttendanceSession = { id: string; title: string; sessionType?: string; status: string; sessionDate: string | null; startTime: string | null; endTime: string | null; timezone: string };
export type AttendanceReport = { timezone: string; eventByDate: Array<{ day: string; count: number }>; sessionSummary: Array<{ sessionId: string; title: string; status: string; count: number }> };
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

export const attendanceApi = {
  overview(id: string, token: string) { return apiRequest<AttendanceSummary>(`/admin/conferences/${id}/attendance/overview`, { headers: auth(token) }); },
  reports(id: string, token: string, from?: string, to?: string, sessionId?: string) { const params = new URLSearchParams(); if (from) params.set('from', from); if (to) params.set('to', to); if (sessionId) params.set('sessionId', sessionId); return apiRequest<AttendanceReport>(`/admin/conferences/${id}/attendance/reports${params.size ? `?${params}` : ''}`, { headers: auth(token) }); },
  events(id: string, token: string, q = '') { const search = new URLSearchParams({ page: '1', limit: '50', ...(q ? { q } : {}) }); return apiRequest<{ items: EventAttendance[]; pagination: { total: number; page: number; limit: number; totalPages: number } }>(`/admin/conferences/${id}/attendance/events?${search}`, { headers: auth(token) }); },
  sessions(id: string, token: string) { return apiRequest<AttendanceSession[]>(`/admin/conferences/${id}/attendance/sessions`, { headers: auth(token) }); },
  session(id: string, sessionId: string, token: string, q = '') { const search = q ? `?q=${encodeURIComponent(q)}` : ''; return apiRequest<{ session: AttendanceSession; participants: Array<{ membershipId: string; registrationId: string; name: string; passType?: ParticipantPassType; attendance: { status: string } | null }> }>(`/admin/conferences/${id}/attendance/sessions/${sessionId}${search}`, { headers: auth(token) }); },
  checkIn(id: string, token: string, registrationId: string) { return apiRequest<{ duplicate: boolean; participant: { registrationId: string; passType?: ParticipantPassType; user: { name: string } } }>(`/admin/conferences/${id}/attendance/check-in`, { method: 'POST', headers: auth(token), body: JSON.stringify({ registrationId, method: 'MANUAL' }) }); },
  checkOut(id: string, token: string, registrationId: string) { return apiRequest<{ attendance: EventAttendance }>(`/admin/conferences/${id}/attendance/check-out`, { method: 'POST', headers: auth(token), body: JSON.stringify({ registrationId, method: 'MANUAL' }) }); },
  correctEvent(id: string, token: string, attendanceId: string, checkInAt: string, checkOutAt: string | null, reason: string) { return apiRequest<EventAttendance>(`/admin/conferences/${id}/attendance/events/${attendanceId}`, { method: 'PATCH', headers: auth(token), body: JSON.stringify({ checkInAt, checkOutAt, reason }) }); },
  markSession(id: string, sessionId: string, token: string, registrationId: string, status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED', reason?: string) { return apiRequest<{ duplicate: boolean }>(`/admin/conferences/${id}/attendance/sessions/${sessionId}/mark`, { method: 'POST', headers: auth(token), body: JSON.stringify({ registrationId, status, ...(reason ? { reason } : {}) }) }); },
  scan(id: string, token: string, qrToken: string, gateType: AttendanceGateType = 'ALL') { return apiRequest<{ duplicate: boolean; participant: { registrationId: string; passType?: ParticipantPassType; user: { name: string } } }>(`/admin/conferences/${id}/attendance/scan`, { method: 'POST', headers: auth(token), body: JSON.stringify({ token: qrToken, gateType }) }); },
};
