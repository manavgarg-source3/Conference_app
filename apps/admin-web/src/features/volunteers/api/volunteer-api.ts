import { apiRequest } from '@/lib/api/client';
import type {
  SelfVolunteerData,
  VolunteerDashboardMetrics,
  VolunteerDuty,
  VolunteerProfile,
  VolunteerReportRow,
  VolunteerShift,
  VolunteerShiftAssignment,
  VolunteerShiftAttendance,
  VolunteerTeam,
} from './volunteer-types';

export interface Page<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const adminBase = (editionId: string) => `/admin/conferences/${encodeURIComponent(editionId)}/volunteers`;
const memberBase = (editionId: string) => `/conferences/${encodeURIComponent(editionId)}/me/volunteer`;
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

const query = (filters: Record<string, string | number | boolean | undefined>) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== '') params.set(key, String(value));
  });
  const qs = params.toString();
  return qs ? `?${qs}` : '';
};

const body = (value: unknown) => JSON.stringify(value);

export const volunteerApi = {
  // Dashboard
  dashboard(token: string, editionId: string) {
    return apiRequest<VolunteerDashboardMetrics>(`${adminBase(editionId)}/dashboard`, {
      headers: auth(token),
    });
  },

  // Profiles & Directory
  listVolunteers(token: string, editionId: string, filters: Record<string, string | number | boolean | undefined> = {}) {
    return apiRequest<Page<VolunteerProfile>>(`${adminBase(editionId)}/directory${query(filters)}`, {
      headers: auth(token),
    });
  },
  getVolunteerProfile(token: string, editionId: string, id: string) {
    return apiRequest<VolunteerProfile>(`${adminBase(editionId)}/profiles/${encodeURIComponent(id)}`, {
      headers: auth(token),
    });
  },
  listEligibleMembers(token: string, editionId: string, filters: Record<string, string | number | boolean | undefined> = {}) {
    return apiRequest<Page<{
      id: string;
      registrationId: string;
      membershipType: string;
      user: { id: string; name: string; email: string; phone?: string | null };
    }>>(`${adminBase(editionId)}/eligible-members${query(filters)}`, {
      headers: auth(token),
    });
  },
  createVolunteerProfile(token: string, editionId: string, input: Record<string, unknown>) {
    return apiRequest<VolunteerProfile>(`${adminBase(editionId)}/profiles`, {
      method: 'POST',
      headers: auth(token),
      body: body(input),
    });
  },
  updateVolunteerProfile(token: string, editionId: string, id: string, input: Record<string, unknown>) {
    return apiRequest<VolunteerProfile>(`${adminBase(editionId)}/profiles/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: auth(token),
      body: body(input),
    });
  },

  // Teams
  listTeams(token: string, editionId: string, filters: Record<string, string | number | boolean | undefined> = {}) {
    return apiRequest<Page<VolunteerTeam>>(`${adminBase(editionId)}/teams${query(filters)}`, {
      headers: auth(token),
    });
  },
  createTeam(token: string, editionId: string, input: Record<string, unknown>) {
    return apiRequest<VolunteerTeam>(`${adminBase(editionId)}/teams`, {
      method: 'POST',
      headers: auth(token),
      body: body(input),
    });
  },
  updateTeam(token: string, editionId: string, id: string, input: Record<string, unknown>) {
    return apiRequest<VolunteerTeam>(`${adminBase(editionId)}/teams/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: auth(token),
      body: body(input),
    });
  },
  addTeamMember(token: string, editionId: string, teamId: string, input: Record<string, unknown>) {
    return apiRequest(`${adminBase(editionId)}/teams/${encodeURIComponent(teamId)}/members`, {
      method: 'POST',
      headers: auth(token),
      body: body(input),
    });
  },
  removeTeamMember(token: string, editionId: string, teamId: string, volunteerProfileId: string) {
    return apiRequest(`${adminBase(editionId)}/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(volunteerProfileId)}`, {
      method: 'DELETE',
      headers: auth(token),
    });
  },

  // Duties
  listDuties(token: string, editionId: string, filters: Record<string, string | number | boolean | undefined> = {}) {
    return apiRequest<Page<VolunteerDuty>>(`${adminBase(editionId)}/duties${query(filters)}`, {
      headers: auth(token),
    });
  },
  createDuty(token: string, editionId: string, input: Record<string, unknown>) {
    return apiRequest<VolunteerDuty>(`${adminBase(editionId)}/duties`, {
      method: 'POST',
      headers: auth(token),
      body: body(input),
    });
  },
  updateDuty(token: string, editionId: string, id: string, input: Record<string, unknown>) {
    return apiRequest<VolunteerDuty>(`${adminBase(editionId)}/duties/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: auth(token),
      body: body(input),
    });
  },

  // Shifts
  listShifts(token: string, editionId: string, filters: Record<string, string | number | boolean | undefined> = {}) {
    return apiRequest<Page<VolunteerShift>>(`${adminBase(editionId)}/shifts${query(filters)}`, {
      headers: auth(token),
    });
  },
  createShift(token: string, editionId: string, input: Record<string, unknown>) {
    return apiRequest<VolunteerShift>(`${adminBase(editionId)}/shifts`, {
      method: 'POST',
      headers: auth(token),
      body: body(input),
    });
  },
  updateShift(token: string, editionId: string, id: string, input: Record<string, unknown>) {
    return apiRequest<VolunteerShift>(`${adminBase(editionId)}/shifts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: auth(token),
      body: body(input),
    });
  },

  // Assignments
  assignVolunteer(token: string, editionId: string, shiftId: string, input: Record<string, unknown>) {
    return apiRequest<VolunteerShiftAssignment>(`${adminBase(editionId)}/shifts/${encodeURIComponent(shiftId)}/assignments`, {
      method: 'POST',
      headers: auth(token),
      body: body(input),
    });
  },
  cancelAssignment(token: string, editionId: string, shiftId: string, assignmentId: string) {
    return apiRequest(`${adminBase(editionId)}/shifts/${encodeURIComponent(shiftId)}/assignments/${encodeURIComponent(assignmentId)}`, {
      method: 'DELETE',
      headers: auth(token),
    });
  },

  // Attendances
  listShiftAttendances(token: string, editionId: string, shiftId: string) {
    return apiRequest<VolunteerShiftAttendance[]>(`${adminBase(editionId)}/shifts/${encodeURIComponent(shiftId)}/attendances`, {
      headers: auth(token),
    });
  },
  checkInVolunteer(token: string, editionId: string, shiftId: string, assignmentId: string, input: Record<string, unknown> = {}) {
    return apiRequest<VolunteerShiftAttendance>(`${adminBase(editionId)}/shifts/${encodeURIComponent(shiftId)}/assignments/${encodeURIComponent(assignmentId)}/check-in`, {
      method: 'POST',
      headers: auth(token),
      body: body(input),
    });
  },
  checkOutVolunteer(token: string, editionId: string, shiftId: string, assignmentId: string) {
    return apiRequest<VolunteerShiftAttendance>(`${adminBase(editionId)}/shifts/${encodeURIComponent(shiftId)}/assignments/${encodeURIComponent(assignmentId)}/check-out`, {
      method: 'POST',
      headers: auth(token),
    });
  },
  correctAttendance(token: string, editionId: string, attendanceId: string, input: Record<string, unknown>) {
    return apiRequest<VolunteerShiftAttendance>(`${adminBase(editionId)}/attendances/${encodeURIComponent(attendanceId)}`, {
      method: 'PATCH',
      headers: auth(token),
      body: body(input),
    });
  },

  // Volunteer Self-Service
  getSelfVolunteerData(token: string, editionId: string) {
    return apiRequest<SelfVolunteerData>(memberBase(editionId), {
      headers: auth(token),
    });
  },
  respondToAssignment(token: string, editionId: string, assignmentId: string, input: { status: 'CONFIRMED' | 'DECLINED'; reason?: string | null }) {
    return apiRequest(`${memberBase(editionId)}/assignments/${encodeURIComponent(assignmentId)}/respond`, {
      method: 'POST',
      headers: auth(token),
      body: body(input),
    });
  },

  // Reports
  getReports(token: string, editionId: string, filters: Record<string, string | number | boolean | undefined> = {}) {
    return apiRequest<{
      rows: VolunteerReportRow[];
      pagination: { page: number; limit: number; total: number; totalPages: number };
    }>(`${adminBase(editionId)}/reports${query(filters)}`, {
      headers: auth(token),
    });
  },
};

