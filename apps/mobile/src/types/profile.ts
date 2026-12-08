import type { ConferenceEdition } from './conference';

export interface UserPreferences {
  theme?: 'system' | 'light' | 'dark';
  language?: string;
  accessibility?: {
    largerText?: boolean;
    reduceMotion?: boolean;
  };
}

export interface NotificationPreferences {
  announcements?: boolean;
  scheduleUpdates?: boolean;
  reminders?: boolean;
  transportUpdates?: boolean;
  supportUpdates?: boolean;
}

export interface PrivacyPreferences {
  directoryVisible?: boolean;
  showEmail?: boolean;
  showPhone?: boolean;
  allowNetworking?: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  avatarUrl: string | null;
  preferences: UserPreferences;
  status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
  emailVerified: boolean;
  createdAt: string;
}

export interface ParticipantProfileData {
  affiliation: string | null;
  designation: string | null;
  department: string | null;
  country: string | null;
  participantCategory: string | null;
  additionalProfileData: {
    city?: string | null;
    bio?: string | null;
    notificationPreferences?: NotificationPreferences;
    privacyPreferences?: PrivacyPreferences;
    [key: string]: any;
  } | null;
}

export interface ConferenceMembershipProfile {
  id: string;
  conferenceEditionId: string;
  registrationId: string;
  membershipType: string;
  status: string;
  conference: ConferenceEdition;
  roles: Array<{ code: string; name: string }>;
  permissionCodes: readonly string[];
  participantProfile: ParticipantProfileData | null;
  completionPercentage: number;
}

export interface MyProfileResponse {
  user: UserProfile;
  memberships: ConferenceMembershipProfile[];
  activeMembership: ConferenceMembershipProfile | null;
}

export interface UpdateProfilePayload {
  // Global account fields
  name?: string;
  phone?: string | null;
  preferences?: UserPreferences;

  // Conference-specific profile fields
  conferenceEditionId?: string;
  affiliation?: string | null;
  designation?: string | null;
  department?: string | null;
  country?: string | null;
  city?: string | null;
  bio?: string | null;
  notificationPreferences?: NotificationPreferences;
  privacyPreferences?: PrivacyPreferences;
}

export interface ActiveSession {
  id: string;
  deviceId: string | null;
  deviceName: string | null;
  platform: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  current: boolean;
}
