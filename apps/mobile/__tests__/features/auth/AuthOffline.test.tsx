import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthProvider, useAuth, OFFLINE_USER_PROFILE_KEY } from '../../../src/features/auth/AuthContext';
import { authApi } from '../../../src/api/auth.api';
import { secureStorage } from '../../../src/services/secure-storage.service';
import { cachePersistenceService } from '../../../src/services/cache-persistence.service';
import type { ConferenceMembership } from '../../../src/types/conference';
import type { Session } from '../../../src/types/auth';

const mockUser = {
  id: 'u-offline-1',
  email: 'participant@ignou.ac.in',
  name: 'Dr. Ramesh Kumar',
  status: 'ACTIVE',
  emailVerified: true,
};

const mockSession: Session = {
  id: 'sess-1',
  createdAt: '2026-11-10T10:00:00Z',
  lastUsedAt: '2026-11-10T10:00:00Z',
  expiresAt: '2026-12-10T10:00:00Z',
};

const mockMemberships: ConferenceMembership[] = [
  {
    id: 'mem-offline-1',
    conferenceEditionId: 'iiic-2027',
    registrationId: 'IIIC-2027-0042',
    membershipType: 'PARTICIPANT',
    status: 'ACTIVE',
    conference: {
      id: 'iiic-2027',
      name: 'IGNOU Innovation Information Conclave 2027',
      editionCode: 'IIIC-2027',
      startDate: '2027-01-12T09:00:00Z',
      endDate: '2027-01-14T18:00:00Z',
      status: 'ACTIVE',
      timezone: 'Asia/Kolkata',
    },
    roles: [{ code: 'DELEGATE', name: 'Conference Delegate' }],
    permissionCodes: ['programme.read', 'venues.read'],
  },
];

const TestConsumer: React.FC<{ onAuth: (auth: ReturnType<typeof useAuth>) => void }> = ({ onAuth }) => {
  const auth = useAuth();
  React.useEffect(() => {
    onAuth(auth);
  }, [auth, onAuth]);
  return null;
};

describe('AuthContext Offline & Cache Isolation Lifecycle', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (AsyncStorage as any).__resetStore();
  });

  it('restores cached user session from AsyncStorage on offline cold start without crashing', async () => {
    // Seed token in secureStorage and cached profile in AsyncStorage
    jest.spyOn(secureStorage, 'getTokens').mockResolvedValue({
      accessToken: 'valid-cached-token',
      refreshToken: 'valid-refresh-token',
    });

    await AsyncStorage.setItem(
      OFFLINE_USER_PROFILE_KEY,
      JSON.stringify({ user: mockUser, session: mockSession, memberships: mockMemberships })
    );

    // Simulate network error when calling backend /auth/me
    const networkError = new Error('Network request failed');
    jest.spyOn(authApi, 'getCurrentUser').mockRejectedValueOnce(networkError);

    let authState: ReturnType<typeof useAuth> | undefined;
    await ReactTestRenderer.act(async () => {
      ReactTestRenderer.create(
        <AuthProvider>
          <TestConsumer onAuth={(a) => { authState = a; }} />
        </AuthProvider>
      );
    });

    expect(authState?.isAuthenticated).toBe(true);
    expect(authState?.user?.name).toBe('Dr. Ramesh Kumar');
    expect(authState?.memberships.length).toBe(1);
    expect(authState?.selectedMembership?.conferenceEditionId).toBe('iiic-2027');
  });

  it('purges tokens and clears cached data when backend explicitly rejects with 401', async () => {
    jest.spyOn(secureStorage, 'getTokens').mockResolvedValue({
      accessToken: 'expired-token',
      refreshToken: 'expired-refresh',
    });

    await AsyncStorage.setItem(
      OFFLINE_USER_PROFILE_KEY,
      JSON.stringify({ user: mockUser, session: mockSession, memberships: mockMemberships })
    );

    const auth401Error = { response: { status: 401, data: { code: 'UNAUTHORIZED' } } };
    jest.spyOn(authApi, 'getCurrentUser').mockRejectedValueOnce(auth401Error);
    const clearTokensSpy = jest.spyOn(secureStorage, 'clearTokens');
    const clearAllCacheSpy = jest.spyOn(cachePersistenceService, 'clearAllCache');

    let authState: ReturnType<typeof useAuth> | undefined;
    await ReactTestRenderer.act(async () => {
      ReactTestRenderer.create(
        <AuthProvider>
          <TestConsumer onAuth={(a) => { authState = a; }} />
        </AuthProvider>
      );
    });

    expect(authState?.isAuthenticated).toBe(false);
    expect(clearTokensSpy).toHaveBeenCalled();
    expect(clearAllCacheSpy).toHaveBeenCalled();
    const stored = await AsyncStorage.getItem(OFFLINE_USER_PROFILE_KEY);
    expect(stored).toBeNull();
  });

  it('logout wipes keychain tokens, offline user profile, and query cache for complete multi-tenant security', async () => {
    jest.spyOn(secureStorage, 'getTokens').mockResolvedValue({
      accessToken: 'token',
      refreshToken: 'refresh',
    });
    jest.spyOn(authApi, 'getCurrentUser').mockResolvedValue({
      user: mockUser,
      session: mockSession,
      memberships: mockMemberships,
    });
    jest.spyOn(authApi, 'logout').mockResolvedValue();

    const clearTokensSpy = jest.spyOn(secureStorage, 'clearTokens');
    const clearAllCacheSpy = jest.spyOn(cachePersistenceService, 'clearAllCache');

    let authState: ReturnType<typeof useAuth> | undefined;
    await ReactTestRenderer.act(async () => {
      ReactTestRenderer.create(
        <AuthProvider>
          <TestConsumer onAuth={(a) => { authState = a; }} />
        </AuthProvider>
      );
    });

    await ReactTestRenderer.act(async () => {
      await authState?.logout();
    });

    expect(authState?.isAuthenticated).toBe(false);
    expect(clearTokensSpy).toHaveBeenCalled();
    expect(clearAllCacheSpy).toHaveBeenCalled();
    const stored = await AsyncStorage.getItem(OFFLINE_USER_PROFILE_KEY);
    expect(stored).toBeNull();
  });

  it('login clears prior account cache to prevent cross-account data leakage', async () => {
    await AsyncStorage.setItem(OFFLINE_USER_PROFILE_KEY, JSON.stringify({ oldUser: 'leak' }));
    const clearAllCacheSpy = jest.spyOn(cachePersistenceService, 'clearAllCache');

    jest.spyOn(authApi, 'login').mockResolvedValue({
      accessToken: 'new-token',
      refreshToken: 'new-refresh',
      tokenType: 'Bearer',
      expiresIn: 600,
      user: mockUser,
      session: mockSession,
    });
    jest.spyOn(authApi, 'getCurrentUser').mockResolvedValue({
      user: mockUser,
      session: mockSession,
      memberships: mockMemberships,
    });

    let authState: ReturnType<typeof useAuth> | undefined;
    await ReactTestRenderer.act(async () => {
      ReactTestRenderer.create(
        <AuthProvider>
          <TestConsumer onAuth={(a) => { authState = a; }} />
        </AuthProvider>
      );
    });

    await ReactTestRenderer.act(async () => {
      await authState?.login({
        identifier: 'participant@ignou.ac.in',
        password: 'Password@123',
      });
    });

    expect(clearAllCacheSpy).toHaveBeenCalled();
    expect(authState?.isAuthenticated).toBe(true);
    expect(authState?.user?.id).toBe('u-offline-1');
  });
});
