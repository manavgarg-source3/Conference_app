export interface User {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  status: string;
  emailVerified: boolean;
}

export interface Session {
  id: string;
  deviceId?: string | null;
  deviceName?: string | null;
  platform?: string | null;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
}

export interface LoginCredentials {
  identifier: string; // Email or Registration ID
  password: string;
  conferenceEditionId?: string; // Required when signing in with registration ID
}

export interface LoginResponseData {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  user: User;
  session: Session;
}

export interface CurrentUserResponseData {
  user: User;
  session: Session;
  memberships: ConferenceMembership[];
}

export interface ConferenceEditionSummary {
  id: string;
  name: string;
  editionCode: string;
}

import type { ConferenceMembership } from './conference';

