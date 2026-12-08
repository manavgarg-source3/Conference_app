export type SpeakerStatus = 'DRAFT' | 'INVITED' | 'CONFIRMED' | 'DECLINED' | 'WITHDRAWN';

export const VALID_SPEAKER_TRANSITIONS: Record<SpeakerStatus, readonly SpeakerStatus[]> = {
  DRAFT: ['INVITED', 'CONFIRMED', 'WITHDRAWN'],
  INVITED: ['CONFIRMED', 'DECLINED', 'WITHDRAWN'],
  CONFIRMED: ['WITHDRAWN'],
  DECLINED: ['INVITED', 'WITHDRAWN'],
  WITHDRAWN: ['DRAFT', 'INVITED'],
};

export const SPEAKER_TYPES = [
  'KEYNOTE',
  'PANELIST',
  'WORKSHOP_LEAD',
  'MODERATOR',
  'PRESENTER',
  'GUEST',
] as const;

export type SpeakerAccountStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
export type SpeakerActivationStatus = 'ACTIVATED' | 'PENDING';
export type SpeakerInvitationStatus =
  | 'PENDING'
  | 'SENT'
  | 'FAILED'
  | 'ACCEPTED'
  | 'EXPIRED'
  | 'REVOKED'
  | null;

export interface SpeakerRecord {
  id: string;
  membershipId: string;
  conferenceEditionId: string;
  displayName: string | null;
  name: string;
  email: string;
  phone: string | null;
  registrationId: string;
  membershipStatus: string;
  accountStatus: SpeakerAccountStatus;
  activationStatus: SpeakerActivationStatus;
  invitationStatus: SpeakerInvitationStatus;
  assignedSessionsCount: number;
  bio: string | null;
  designation: string | null;
  affiliation: string | null;
  department: string | null;
  country: string | null;
  city: string | null;
  expertise: string[];
  experience: string | null;
  speakerType: string | null;
  linkedinUrl: string | null;
  websiteUrl: string | null;
  photoUrl: string | null;
  status: SpeakerStatus;
  internalNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SpeakerAssignedSession {
  id: string;
  title: string;
  sessionType: string;
  status: string;
  startsAt: string | null;
  endsAt: string | null;
  role: string;
}

export interface SpeakerAuditEntry {
  id: string;
  action: string;
  actorName: string | null;
  createdAt: string;
  metadata: Record<string, unknown> | null;
}

export interface SpeakerDetailRecord extends SpeakerRecord {
  joinedAt: string | null;
  lastLoginAt: string | null;
  invitation: {
    status: SpeakerInvitationStatus;
    sentAt: string | null;
    expiresAt: string | null;
    lastDeliveryStatus: 'SENT' | 'FAILED' | 'PENDING' | null;
  };
  assignedSessions: SpeakerAssignedSession[];
  auditHistory: SpeakerAuditEntry[];
}

export interface SpeakerPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface SpeakerDirectoryPage {
  speakers: SpeakerRecord[];
  pagination: SpeakerPagination;
}

export interface SpeakerDirectoryFilters {
  page?: number;
  limit?: number;
  search?: string;
  status?: SpeakerStatus;
  speakerType?: string;
  country?: string;
  invitationStatus?: Exclude<SpeakerInvitationStatus, null>;
  sessionFilter?: 'ASSIGNED' | 'UNASSIGNED';
  accountStatus?: SpeakerAccountStatus;
  missingProfile?: 'true' | 'false';
  sortBy?: 'createdAt' | 'displayName' | 'name' | 'status';
  sortOrder?: 'asc' | 'desc';
}

export interface EligibleMemberRecord {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  registrationId: string;
  membershipStatus: string;
  affiliation: string | null;
  designation: string | null;
}

export interface CreateSpeakerFromMemberInput {
  membershipId: string;
  displayName?: string;
  bio?: string;
  designation?: string;
  affiliation?: string;
  department?: string;
  country?: string;
  city?: string;
  expertise?: string[];
  experience?: string;
  speakerType?: string;
  linkedinUrl?: string;
  websiteUrl?: string;
  photoUrl?: string;
  status?: 'DRAFT' | 'INVITED' | 'CONFIRMED';
  internalNotes?: string;
}

export interface InviteExternalSpeakerInput {
  name: string;
  email: string;
  phone?: string;
  registrationId?: string;
  displayName?: string;
  bio?: string;
  designation?: string;
  affiliation?: string;
  department?: string;
  country?: string;
  city?: string;
  expertise?: string[];
  experience?: string;
  speakerType?: string;
  linkedinUrl?: string;
  websiteUrl?: string;
  photoUrl?: string;
  status?: 'DRAFT' | 'INVITED' | 'CONFIRMED';
  internalNotes?: string;
  password?: string;
}

export interface CreatedExternalSpeaker {
  speakerId: string;
  membershipId: string;
  userId: string;
  registrationId: string;
  name: string;
  email: string;
  status: SpeakerStatus;
  accountStatus: 'PENDING' | 'ACTIVE';
  membershipStatus: 'PENDING' | 'ACTIVE';
  creationMethod: 'PASSWORD_CREATED' | 'INVITATION_SENT';
  invitationDeliveryStatus: 'SENT' | 'FAILED' | 'NOT_REQUIRED';
}

export interface UpdateSpeakerProfileInput {
  name?: string;
  phone?: string | null;
  displayName?: string | null;
  bio?: string | null;
  designation?: string | null;
  affiliation?: string | null;
  department?: string | null;
  country?: string | null;
  city?: string | null;
  expertise?: string[];
  experience?: string | null;
  speakerType?: string | null;
  linkedinUrl?: string | null;
  websiteUrl?: string | null;
  photoUrl?: string | null;
  status?: SpeakerStatus;
  internalNotes?: string | null;
}

export interface TransitionSpeakerStatusInput {
  status: SpeakerStatus;
  reason?: string;
}

export interface SpeakerOverviewAnalytics {
  kpis: {
    totalSpeakers: number;
    activeSpeakers: number;
    pendingInvitations: number;
    acceptedInvitations: number;
    expiredOrFailedInvitations: number;
    speakersWithSessions: number;
    speakersWithoutSessions: number;
    revokedAccounts: number;
  };
  distribution: {
    byStatus: Array<{ status: string; count: number }>;
    byType: Array<{ speakerType: string; count: number }>;
    byOrganization: Array<{ organization: string; count: number }>;
  };
  sessions: {
    totalSessionAssignments: number;
    upcomingSessionsCount: number;
    multiSessionSpeakersCount: number;
  };
  needsAttention: {
    pendingInvitationsCount: number;
    expiredOrFailedInvitationsCount: number;
    missingProfilesCount: number;
    unassignedSpeakersCount: number;
    revokedAccountsCount: number;
  };
  recentActivity: SpeakerAuditEntry[];
}
