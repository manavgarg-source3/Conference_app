import type { StaffProfileSummary } from './permissions';

export interface ConferenceEdition {
  id: string;
  name: string;
  editionCode: string;
  startDate: string;
  endDate: string;
  status: 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  timezone: string;
}

export interface MembershipRole {
  code: string;
  name: string;
}

export interface ConferenceMembership {
  id: string; // membershipId
  conferenceEditionId: string;
  registrationId: string;
  membershipType: string;
  passType?: 'CONFERENCE_ONLY' | 'WORKSHOP_ONLY' | 'BOTH';
  status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
  conference: ConferenceEdition;
  roles: MembershipRole[];
  permissionCodes: string[];
  permissionsVersion?: number;
  isStaff?: boolean;
  staffProfile?: StaffProfileSummary | null;
}

