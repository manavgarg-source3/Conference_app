export type VolunteerStatus = 'INVITED' | 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
export type VolunteerTeamRole = 'MEMBER' | 'COORDINATOR' | 'LEAD';
export type VolunteerDutyPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export type VolunteerShiftStatus = 'DRAFT' | 'OPEN' | 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type VolunteerAssignmentStatus = 'ASSIGNED' | 'CONFIRMED' | 'DECLINED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW';
export type VolunteerShiftAttendanceStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED';

export interface VolunteerProfile {
  id: string;
  membershipId: string;
  conferenceEditionId: string;
  status: VolunteerStatus;
  skills: string[];
  languages: string[];
  preferredDutyAreas: string[];
  availabilityNotes?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  adminNotes?: string | null;
  createdAt: string;
  updatedAt: string;
  membership: {
    id: string;
    registrationId: string;
    user: { id: string; name: string; email: string; phone?: string | null };
  };
  teamMemberships?: Array<{
    id: string;
    role: VolunteerTeamRole;
    isActive: boolean;
    joinedAt: string;
    team: { id: string; name: string; code: string };
  }>;
  _count?: {
    shiftAssignments: number;
  };
}

export interface VolunteerTeam {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  isActive: boolean;
  coordinator?: {
    id: string;
    registrationId: string;
    user: { id: string; name: string; email: string };
  } | null;
  _count?: {
    members: number;
    duties: number;
  };
}

export interface VolunteerDuty {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  teamId?: string | null;
  venueId?: string | null;
  roomId?: string | null;
  requiredSkills: string[];
  requiredVolunteerCount: number;
  priority: VolunteerDutyPriority;
  isActive: boolean;
  team?: { id: string; name: string; code: string } | null;
  venue?: { id: string; name: string } | null;
  room?: { id: string; name: string; roomCode?: string } | null;
  _count?: {
    shifts: number;
  };
}

export interface VolunteerShiftAssignment {
  id: string;
  shiftId: string;
  volunteerProfileId: string;
  status: VolunteerAssignmentStatus;
  assignedAt: string;
  confirmedAt?: string | null;
  declinedAt?: string | null;
  declineReason?: string | null;
  isCapacityOverride: boolean;
  volunteer: {
    id: string;
    status: VolunteerStatus;
    membership: {
      id: string;
      registrationId: string;
      user: { id: string; name: string; email: string };
    };
  };
  attendance?: {
    id: string;
    status: VolunteerShiftAttendanceStatus;
    checkInTime: string;
    checkOutTime?: string | null;
  } | null;
}

export interface VolunteerShift {
  id: string;
  dutyId: string;
  venueId?: string | null;
  roomId?: string | null;
  locationDetails?: string | null;
  startTime: string;
  endTime: string;
  timezone: string;
  requiredVolunteerCount: number;
  status: VolunteerShiftStatus;
  notes?: string | null;
  duty: {
    id: string;
    name: string;
    code: string;
    priority: VolunteerDutyPriority;
    team?: { id: string; name: string; code: string } | null;
  };
  venue?: { id: string; name: string } | null;
  room?: { id: string; name: string; roomCode?: string } | null;
  assignments: VolunteerShiftAssignment[];
}

export interface VolunteerShiftAttendance {
  id: string;
  shiftAssignmentId: string;
  volunteerProfileId: string;
  shiftId: string;
  status: VolunteerShiftAttendanceStatus;
  checkInTime: string;
  checkOutTime?: string | null;
  checkInMethod: string;
  correctionReason?: string | null;
  notes?: string | null;
  volunteer: {
    membership: {
      registrationId: string;
      user: { name: string; email: string };
    };
  };
  verifiedBy?: {
    registrationId: string;
    user: { name: string };
  } | null;
}

export interface VolunteerDashboardMetrics {
  totalVolunteers: number;
  activeVolunteers: number;
  unfilledDuties: number;
  confirmedAssignments: number;
  pendingConfirmations: number;
  attendanceStats: {
    present: number;
    late: number;
    absent: number;
    excused: number;
  };
  teamDistribution: Array<{
    id: string;
    name: string;
    code: string;
    memberCount: number;
  }>;
  upcomingShifts: Array<{
    id: string;
    dutyName: string;
    priority: string;
    venueName?: string;
    roomName?: string;
    startTime: string;
    endTime: string;
    requiredCount: number;
    assignedCount: number;
  }>;
}

export interface SelfVolunteerData {
  isVolunteer: boolean;
  profile: {
    id: string;
    status: VolunteerStatus;
    skills: string[];
    languages: string[];
    preferredDutyAreas: string[];
    availabilityNotes?: string | null;
  } | null;
  teams: Array<{
    id: string;
    name: string;
    code: string;
    role: VolunteerTeamRole;
    joinedAt: string;
  }>;
  assignments: Array<{
    id: string;
    status: VolunteerAssignmentStatus;
    assignedAt: string;
    confirmedAt?: string | null;
    declinedAt?: string | null;
    shift: {
      id: string;
      dutyName: string;
      priority: string;
      startTime: string;
      endTime: string;
      timezone: string;
      locationDetails?: string | null;
      venueName?: string;
      roomName?: string;
    };
    attendance?: {
      status: string;
      checkInTime: string;
      checkOutTime?: string | null;
    } | null;
  }>;
}

export interface VolunteerReportRow {
  assignmentId: string;
  volunteerName: string;
  volunteerEmail: string;
  registrationId: string;
  dutyName: string;
  venue: string;
  room: string;
  shiftStart: string;
  shiftEnd: string;
  assignmentStatus: string;
  attendanceStatus: string;
  checkInTime: string;
  checkOutTime: string;
}

