export type MembershipStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
export type AccountStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
export type ActivationStatus = 'ACTIVATED' | 'PENDING';
export type InvitationDeliveryStatus = 'SENT' | 'FAILED' | 'NOT_REQUIRED';
export type ParticipantPassType = 'CONFERENCE_ONLY' | 'WORKSHOP_ONLY' | 'BOTH';

export interface ParticipantCategoryRecord {
  id: string;
  conferenceEditionId: string;
  name: string;
  code: string;
  description: string | null;
  color: string | null;
  displayOrder: number;
  isActive: boolean;
  participantCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateParticipantCategoryInput {
  name: string;
  code?: string;
  description?: string | null;
  color?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

export interface UpdateParticipantCategoryInput {
  name?: string;
  description?: string | null;
  color?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

export interface ParticipantDirectoryRecord {
  participantId: string;
  membershipId: string;
  registrationId: string;
  name: string;
  email: string;
  phone: string | null;
  affiliation: string | null;
  designation: string | null;
  department: string | null;
  country: string | null;
  city: string | null;
  gender: string | null;
  participantCategory: string | null;
  categoryId: string | null;
  categoryColor: string | null;
  passType?: ParticipantPassType;
  registrationType: string;
  membershipStatus: MembershipStatus;
  accountStatus: AccountStatus;
  activationStatus: ActivationStatus;
  invitationStatus: 'PENDING' | 'SENT' | 'FAILED' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED' | null;
  createdAt: string;
}

export interface ParticipantPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ParticipantDirectoryPage {
  participants: ParticipantDirectoryRecord[];
  pagination: ParticipantPagination;
}

export interface ParticipantDetailData {
  participant: ParticipantDetailRecord;
}

export interface ParticipantInvitationDetails {
  status: 'PENDING' | 'SENT' | 'FAILED' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED' | null;
  expiresAt: string | null;
  sentAt: string | null;
  lastDeliveryStatus: 'SENT' | 'FAILED' | 'PENDING' | null;
}

export interface ParticipantAttendanceSummary {
  eventCheckedIn: boolean;
  eventCheckedInAt: string | null;
  sessionsAttendedCount: number;
}

export interface ParticipantDetailRecord extends ParticipantDirectoryRecord {
  avatarUrl: string | null;
  joinedAt: string | null;
  lastLoginAt: string | null;
  invitation: ParticipantInvitationDetails;
  attendance: ParticipantAttendanceSummary;
}

export interface UpdateParticipantProfileInput {
  name?: string;
  phone?: string | null;
  gender?: string | null;
  city?: string | null;
  affiliation?: string | null;
  designation?: string | null;
  department?: string | null;
  country?: string | null;
  categoryId?: string | null;
  participantCategory?: string;
  passType?: ParticipantPassType;
  registrationType?: string;
  membershipStatus?: MembershipStatus;
}

export type ParticipantImportRowInput = Record<string, string>;

export interface ParticipantImportRowResult {
  rowNumber: number;
  status: 'IMPORTED' | 'DUPLICATE' | 'INVALID' | 'FAILED';
  registrationId?: string;
  membershipId?: string;
  errorCode?: string;
  errorFields?: string[];
  invitationDeliveryStatus?: 'PENDING' | 'SENT' | 'FAILED';
}

export interface ParticipantImportReport {
  idempotencyKey: string;
  status: 'PROCESSING' | 'COMPLETE';
  totalRows: number;
  successfulRecords: number;
  failedRows: number;
  duplicateRows: number;
  invalidRows: number;
  invitationDeliveryFailures: number;
  rows: ParticipantImportRowResult[];
}

export interface ParticipantDirectoryFilters {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  passType?: ParticipantPassType;
  membershipStatus?: MembershipStatus;
  accountStatus?: AccountStatus;
  activationStatus?: ActivationStatus;
  registeredFrom?: string;
  registeredTo?: string;
  sortBy?: 'createdAt' | 'name' | 'registrationId';
  sortOrder?: 'asc' | 'desc';
}

export interface CreateParticipantInput {
  name: string;
  email: string;
  phone?: string;
  gender?: string;
  city?: string;
  registrationId?: string;
  affiliation?: string;
  designation?: string;
  department?: string;
  country?: string;
  categoryId?: string;
  participantCategory?: string;
  passType?: ParticipantPassType;
  registrationType?: string;
  membershipStatus?: 'PENDING' | 'ACTIVE';
  password?: string;
}

export interface CreatedParticipant {
  participantId: string;
  membershipId: string;
  registrationId: string;
  name: string;
  email: string;
  participantCategory: string;
  categoryId: string | null;
  passType?: ParticipantPassType;
  membershipStatus: 'PENDING' | 'ACTIVE';
  accountStatus: 'PENDING' | 'ACTIVE';
  creationMethod: 'PASSWORD_CREATED' | 'INVITATION_SENT';
  invitationDeliveryStatus: InvitationDeliveryStatus;
}
