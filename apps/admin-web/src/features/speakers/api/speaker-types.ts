export type SpeakerStatus = 'DRAFT' | 'INVITED' | 'CONFIRMED' | 'DECLINED' | 'WITHDRAWN';

export const VALID_SPEAKER_TRANSITIONS: Record<SpeakerStatus, readonly SpeakerStatus[]> = {
  DRAFT: ['INVITED', 'CONFIRMED', 'WITHDRAWN'],
  INVITED: ['CONFIRMED', 'DECLINED', 'WITHDRAWN'],
  CONFIRMED: ['WITHDRAWN'],
  DECLINED: ['INVITED', 'WITHDRAWN'],
  WITHDRAWN: ['DRAFT', 'INVITED'],
};

export interface SpeakerRecord {
  id: string;
  membershipId: string;
  conferenceEditionId: string;
  displayName: string | null;
  name: string;
  email: string;
  registrationId: string;
  membershipStatus: string;
  bio: string | null;
  designation: string | null;
  affiliation: string | null;
  department: string | null;
  country: string | null;
  expertise: string[];
  websiteUrl: string | null;
  photoUrl: string | null;
  status: SpeakerStatus;
  internalNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SpeakerPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface SpeakerDirectoryResponse {
  speakers: SpeakerRecord[];
  pagination: SpeakerPagination;
}

export interface SpeakerDirectoryFilters {
  page?: number;
  limit?: number;
  search?: string;
  status?: SpeakerStatus;
  country?: string;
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
  expertise?: string[];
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
  expertise?: string[];
  websiteUrl?: string;
  photoUrl?: string;
  internalNotes?: string;
}

export interface CreatedExternalSpeakerResponse {
  speakerId: string;
  membershipId: string;
  userId: string;
  registrationId: string;
  name: string;
  email: string;
  status: SpeakerStatus;
  invitationDeliveryStatus: 'SENT' | 'FAILED';
}

export interface UpdateSpeakerProfileInput {
  displayName?: string | null;
  bio?: string | null;
  designation?: string | null;
  affiliation?: string | null;
  department?: string | null;
  country?: string | null;
  expertise?: string[];
  websiteUrl?: string | null;
  photoUrl?: string | null;
  internalNotes?: string | null;
}

export interface TransitionSpeakerStatusInput {
  status: SpeakerStatus;
  reason?: string;
}

