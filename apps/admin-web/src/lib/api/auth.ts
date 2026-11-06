import { apiRequest } from './client';
import type { LoginFormValues } from '@/lib/auth/validation';

export type UserInfo = {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  status: string;
  emailVerified: boolean;
};

export type SessionInfo = {
  id: string;
  deviceId?: string | null;
  deviceName?: string | null;
  platform?: string | null;
  createdAt?: string;
  lastUsedAt?: string;
  expiresAt: string;
};

export type ConferenceEditionInfo = {
  id: string;
  name: string;
  editionCode: string;
  startDate?: string;
  endDate?: string;
  status?: string;
  timezone?: string;
};

export type RoleInfo = {
  code: string;
  name: string;
};

export type MembershipInfo = {
  id: string;
  conferenceEditionId: string;
  registrationId: string;
  membershipType: string;
  status: string;
  conference: ConferenceEditionInfo;
  roles: RoleInfo[];
  permissionCodes: string[];
};

export type LoginConferenceEdition = Pick<ConferenceEditionInfo, 'id' | 'name' | 'editionCode'>;

export type LoginResult = {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  session: { id: string; expiresAt: string };
  user: { id: string; name: string; email: string };
};

export type RefreshResult = {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  session: { id: string; expiresAt: string };
};

export type CurrentUserResult = {
  user: UserInfo;
  session: SessionInfo;
  memberships: MembershipInfo[];
};

export const authApi = {
  conferenceEditions(signal?: AbortSignal) {
    return apiRequest<{ conferenceEditions: LoginConferenceEdition[] }>('/auth/conference-editions', { signal });
  },

  login(input: LoginFormValues, signal?: AbortSignal) {
    const payload: { identifier: string; password: string; conferenceEditionId?: string } = {
      identifier: input.identifier.trim(),
      password: input.password,
    };
    if (input.conferenceEditionId && input.conferenceEditionId.trim().length > 0) {
      payload.conferenceEditionId = input.conferenceEditionId.trim();
    }
    return apiRequest<LoginResult>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
      signal,
    });
  },

  refresh(signal?: AbortSignal) {
    return apiRequest<RefreshResult>('/auth/refresh', {
      method: 'POST',
      body: '{}',
      signal,
    });
  },

  me(accessToken: string, signal?: AbortSignal) {
    return apiRequest<CurrentUserResult>('/auth/me', {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal,
    });
  },

  logout(accessToken: string, signal?: AbortSignal) {
    return apiRequest<void>('/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal,
    });
  },

  logoutAll(accessToken: string, signal?: AbortSignal) {
    return apiRequest<void>('/auth/logout-all', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal,
    });
  },
};
