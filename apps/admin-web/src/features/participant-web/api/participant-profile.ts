import { participantRequest } from './participant-client';
import type { ParticipantConferenceEdition } from './participant-auth';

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
}

export interface PrivacyPreferences {
  directoryVisible?: boolean;
  showEmail?: boolean;
  showPhone?: boolean;
  allowNetworking?: boolean;
}

export interface UserProfileData {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  avatarUrl: string | null;
  preferences: UserPreferences;
  status: string;
  emailVerified: boolean;
  createdAt: string;
}

export interface ParticipantProfileFields {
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
    [key: string]: unknown;
  } | null;
}

export interface ConferenceMembershipProfile {
  id: string;
  conferenceEditionId: string;
  registrationId: string | null;
  membershipType: string;
  status: string;
  conference: ParticipantConferenceEdition;
  roles: Array<{ code: string; name: string }>;
  permissionCodes: readonly string[];
  participantProfile: ParticipantProfileFields | null;
  completionPercentage: number;
}

export interface MyProfileResponse {
  user: UserProfileData;
  memberships: ConferenceMembershipProfile[];
  activeMembership: ConferenceMembershipProfile | null;
}

export interface UpdateProfilePayload {
  name?: string;
  phone?: string | null;
  preferences?: UserPreferences;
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

export interface UploadPhotoPayload {
  photoBase64?: string;
  mimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
  photoUrl?: string;
}

export interface ActiveSessionRecord {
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

export const participantProfileApi = {
  getProfile(conferenceEditionId?: string, signal?: AbortSignal): Promise<MyProfileResponse> {
    const suffix = conferenceEditionId
      ? `?conferenceEditionId=${encodeURIComponent(conferenceEditionId)}`
      : '';
    return participantRequest<MyProfileResponse>(`/me/profile${suffix}`, {
      method: 'GET',
      signal,
    });
  },

  updateProfile(payload: UpdateProfilePayload): Promise<MyProfileResponse> {
    return participantRequest<MyProfileResponse>('/me/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  uploadPhoto(payload: UploadPhotoPayload): Promise<{ avatarUrl: string }> {
    return participantRequest<{ avatarUrl: string }>('/me/photo', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  removePhoto(): Promise<{ avatarUrl: null }> {
    return participantRequest<{ avatarUrl: null }>('/me/photo', {
      method: 'DELETE',
    });
  },

  async changePassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<{ message: string }> {
    const payload = await participantRequest<{ message?: string }>(
      '/me/change-password',
      {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
        unwrapEnvelope: false,
      },
    );
    return { message: payload?.message || 'Password changed successfully' };
  },

  async getActiveSessions(signal?: AbortSignal): Promise<ActiveSessionRecord[]> {
    const data = await participantRequest<{ sessions: ActiveSessionRecord[] }>('/auth/sessions', {
      method: 'GET',
      signal,
    });
    return data.sessions ?? [];
  },

  revokeSession(sessionId: string): Promise<void> {
    return participantRequest<void>(`/auth/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    });
  },
};
