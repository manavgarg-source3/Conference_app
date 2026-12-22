export type MembershipStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
export type ParticipantPassType = 'CONFERENCE_ONLY' | 'WORKSHOP_ONLY' | 'BOTH';
export type ParticipantAccountStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
export type ParticipantActivationStatus = 'ACTIVATED' | 'PENDING';
export type ParticipantInvitationDeliveryStatus = 'SENT' | 'FAILED' | 'NOT_REQUIRED';
export type ParticipantInvitationStatus =
  | 'PENDING'
  | 'SENT'
  | 'FAILED'
  | 'ACCEPTED'
  | 'EXPIRED'
  | 'REVOKED'
  | null;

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
  country?: string | null;
  city?: string | null;
  gender?: string | null;
  participantCategory: string | null;
  categoryId?: string | null;
  categoryColor?: string | null;
  passType?: ParticipantPassType;
  registrationType?: string;
  membershipStatus: MembershipStatus;
  accountStatus: ParticipantAccountStatus;
  activationStatus: ParticipantActivationStatus;
  invitationStatus?: ParticipantInvitationStatus;
  createdAt?: string;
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

export interface ParticipantInvitationDetails {
  status: ParticipantInvitationStatus;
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

export interface ParticipantDirectoryFilters {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  passType?: ParticipantPassType;
  membershipStatus?: MembershipStatus;
  accountStatus?: ParticipantAccountStatus;
  activationStatus?: ParticipantActivationStatus;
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
  invitationDeliveryStatus: ParticipantInvitationDeliveryStatus;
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
