import { participantRequest } from './participant-client';

export type ParticipantUser = {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  avatarUrl?: string | null;
  status: string;
  emailVerified: boolean;
};

export type ParticipantSessionInfo = {
  id: string;
  deviceId?: string | null;
  deviceName?: string | null;
  platform?: string | null;
  createdAt?: string;
  lastUsedAt?: string;
  expiresAt: string;
};

export type ParticipantConferenceEdition = {
  id: string;
  name: string;
  editionCode: string;
  startDate: string;
  endDate: string;
  status: string;
  timezone: string;
};

export type ParticipantRole = {
  code: string;
  name: string;
};

export type ParticipantMembership = {
  id: string;
  conferenceEditionId: string;
  registrationId: string | null;
  membershipType: string;
  status: string;
  conference: ParticipantConferenceEdition;
  roles: ParticipantRole[];
  permissionCodes: string[];
};

export type AvailableEditionSummary = {
  id: string;
  name: string;
  editionCode: string;
};

export type ParticipantLoginInput = {
  identifier: string;
  password: string;
  conferenceEditionId?: string;
};

export type ParticipantLoginResult = {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  session: { id: string; expiresAt: string };
  user: { id: string; name: string; email: string };
};

export type ParticipantRefreshResult = {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  session: { id: string; expiresAt: string };
};

export type ParticipantMeResult = {
  user: ParticipantUser;
  session: ParticipantSessionInfo;
  memberships: ParticipantMembership[];
};

export const participantAuthApi = {
  getAvailableConferenceEditions(signal?: AbortSignal) {
    return participantRequest<{ conferenceEditions: AvailableEditionSummary[] }>(
      '/auth/conference-editions',
      { method: 'GET', skipAuth: true, signal },
    );
  },

  login(input: ParticipantLoginInput, signal?: AbortSignal) {
    const payload: { identifier: string; password: string; conferenceEditionId?: string } = {
      identifier: input.identifier.trim(),
      password: input.password,
    };
    if (input.conferenceEditionId?.trim()) {
      payload.conferenceEditionId = input.conferenceEditionId.trim();
    }
    return participantRequest<ParticipantLoginResult>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuth: true,
      signal,
    });
  },

  refresh(signal?: AbortSignal) {
    return participantRequest<ParticipantRefreshResult>('/auth/refresh', {
      method: 'POST',
      body: '{}',
      skipAuth: true,
      signal,
    });
  },

  me(accessTokenOverride?: string, signal?: AbortSignal) {
    return participantRequest<ParticipantMeResult>('/auth/me', {
      method: 'GET',
      ...(accessTokenOverride
        ? { headers: { Authorization: `Bearer ${accessTokenOverride}` }, skipAuth: true }
        : {}),
      signal,
    });
  },

  logout(signal?: AbortSignal) {
    return participantRequest<void>('/auth/logout', {
      method: 'POST',
      body: '{}',
      signal,
    });
  },

  logoutAll(signal?: AbortSignal) {
    return participantRequest<void>('/auth/logout-all', {
      method: 'POST',
      body: '{}',
      signal,
    });
  },
};
