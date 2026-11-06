export type MembershipStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
export type AccountStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
export type ActivationStatus = 'ACTIVATED' | 'PENDING';
export type InvitationDeliveryStatus = 'SENT' | 'FAILED';

export interface ParticipantDirectoryRecord {
  participantId: string;
  membershipId: string;
  registrationId: string;
  name: string;
  email: string;
  affiliation: string | null;
  designation: string | null;
  department: string | null;
  country: string | null;
  participantCategory: string | null;
  membershipStatus: MembershipStatus;
  accountStatus: AccountStatus;
  activationStatus: ActivationStatus;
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
  lastDeliveryStatus: 'SENT' | 'FAILED' | 'PENDING' | null;
}

export interface ParticipantDetailRecord extends ParticipantDirectoryRecord {
  invitation: ParticipantInvitationDetails;
}

export interface UpdateParticipantProfileInput {
  affiliation?: string | null;
  designation?: string | null;
  department?: string | null;
  country?: string | null;
  participantCategory?: string;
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
  registrationId: string;
  affiliation?: string;
  designation?: string;
  department?: string;
  country?: string;
  participantCategory: string;
}

export interface CreatedParticipant {
  participantId: string;
  membershipId: string;
  registrationId: string;
  name: string;
  email: string;
  participantCategory: string;
  membershipStatus: 'PENDING';
  invitationDeliveryStatus: InvitationDeliveryStatus;
}

