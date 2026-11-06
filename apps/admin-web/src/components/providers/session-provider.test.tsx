import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionProvider, useSession } from './session-provider';
import { authApi } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';

vi.mock('@/lib/api/auth', () => ({
  authApi: {
    conferenceEditions: vi.fn(),
    login: vi.fn(),
    refresh: vi.fn(),
    me: vi.fn(),
    logout: vi.fn(),
    logoutAll: vi.fn(),
  },
}));

const mockUser = {
  id: 'user-uuid-1',
  email: 'admin@conference.org',
  name: 'Test Administrator',
  status: 'ACTIVE',
  emailVerified: true,
};

const mockSession = {
  id: 'session-uuid-1',
  expiresAt: new Date(Date.now() + 600_000).toISOString(),
};

const mockMemberships = [
  {
    id: 'membership-uuid-1',
    conferenceEditionId: 'conf-uuid-1',
    registrationId: 'REG-ADM-01',
    membershipType: 'ADMINISTRATOR',
    status: 'ACTIVE',
    conference: {
      id: 'conf-uuid-1',
      name: 'IIIC 2027',
      editionCode: 'IIIC-2027',
    },
    roles: [
      { code: 'ADMINISTRATOR', name: 'Conference Administrator' },
    ],
    permissionCodes: ['participant.read', 'participant.create'],
  },
  {
    id: 'membership-uuid-2',
    conferenceEditionId: 'conf-uuid-2',
    registrationId: 'REG-VOL-01',
    membershipType: 'VOLUNTEER',
    status: 'ACTIVE',
    conference: {
      id: 'conf-uuid-2',
      name: 'Conclave 2028',
      editionCode: 'C-2028',
    },
    roles: [
      { code: 'VOLUNTEER', name: 'Volunteer' },
    ],
    permissionCodes: ['attendance.read'],
  },
];

describe('SessionProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('keeps tokens in memory and NEVER writes to localStorage or sessionStorage', async () => {
    vi.mocked(authApi.login).mockResolvedValueOnce({
      accessToken: 'sample-access-jwt-token',
      tokenType: 'Bearer',
      expiresIn: 600,
      session: mockSession,
      user: { id: mockUser.id, name: mockUser.name, email: mockUser.email },
    });
    vi.mocked(authApi.me).mockResolvedValueOnce({
      user: mockUser,
      session: mockSession,
      memberships: mockMemberships,
    });

    const { result } = renderHook(() => useSession(), { wrapper: SessionProvider });

    await act(async () => {
      await result.current.login({ identifier: 'admin@conference.org', password: 'secret-password' });
    });

    expect(result.current.status).toBe('authenticated');
    expect(result.current.accessToken).toBe('sample-access-jwt-token');

    // STRICT CHECK: verify no token is stored in localStorage or sessionStorage
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(localStorage.getItem('refreshToken')).toBeNull();
    expect(sessionStorage.getItem('token')).toBeNull();
    expect(sessionStorage.getItem('accessToken')).toBeNull();
    expect(sessionStorage.getItem('refreshToken')).toBeNull();
    expect(Object.keys(localStorage)).toHaveLength(0);
    expect(Object.keys(sessionStorage)).toHaveLength(0);
  });

  it('restores session after browser reload via refresh cookie and /me endpoint', async () => {
    vi.mocked(authApi.refresh).mockResolvedValueOnce({
      accessToken: 'new-restored-jwt',
      tokenType: 'Bearer',
      expiresIn: 600,
      session: mockSession,
    });
    vi.mocked(authApi.me).mockResolvedValueOnce({
      user: mockUser,
      session: mockSession,
      memberships: mockMemberships,
    });

    const { result } = renderHook(() => useSession(), { wrapper: SessionProvider });

    expect(result.current.status).toBe('unknown');

    let success = false;
    await act(async () => {
      success = await result.current.refreshSession();
    });

    expect(success).toBe(true);
    expect(result.current.status).toBe('authenticated');
    expect(result.current.accessToken).toBe('new-restored-jwt');
    expect(result.current.user?.email).toBe('admin@conference.org');
    expect(result.current.activeConference?.editionCode).toBe('IIIC-2027');
    expect(result.current.hasPermission('participant.read')).toBe(true);
  });

  it('does not create an authenticated shell when /me cannot load memberships and permissions', async () => {
    vi.mocked(authApi.login).mockResolvedValueOnce({
      accessToken: 'login-token', tokenType: 'Bearer', expiresIn: 600, session: mockSession,
      user: { id: mockUser.id, name: mockUser.name, email: mockUser.email },
    });
    vi.mocked(authApi.me).mockRejectedValueOnce(new ApiError('Session details unavailable', 500, 'INTERNAL_SERVER_ERROR'));
    vi.mocked(authApi.logout).mockResolvedValueOnce(undefined);
    const { result } = renderHook(() => useSession(), { wrapper: SessionProvider });

    let success = true;
    await act(async () => { success = await result.current.login({ identifier: mockUser.email, password: 'secret' }); });

    expect(success).toBe(false);
    expect(result.current.status).toBe('unauthenticated');
    expect(result.current.accessToken).toBeNull();
    expect(result.current.memberships).toEqual([]);
    expect(authApi.logout).toHaveBeenCalledWith('login-token');
  });

  it('coalesces multiple concurrent refreshSession() calls into a SINGLE backend request', async () => {
    let resolveRefresh: (val: unknown) => void;
    const refreshPromise = new Promise((resolve) => {
      resolveRefresh = resolve;
    });

    vi.mocked(authApi.refresh).mockReturnValueOnce(refreshPromise as ReturnType<typeof authApi.refresh>);
    vi.mocked(authApi.me).mockResolvedValue({
      user: mockUser,
      session: mockSession,
      memberships: mockMemberships,
    });

    const { result } = renderHook(() => useSession(), { wrapper: SessionProvider });

    // Trigger 3 concurrent refresh calls simultaneously
    let p1: Promise<boolean>;
    let p2: Promise<boolean>;
    let p3: Promise<boolean>;
    act(() => {
      p1 = result.current.refreshSession();
      p2 = result.current.refreshSession();
      p3 = result.current.refreshSession();
    });

    // Verify backend refresh was only called ONCE
    expect(authApi.refresh).toHaveBeenCalledTimes(1);

    // Now resolve the backend call
    await act(async () => {
      resolveRefresh!({
        accessToken: 'shared-refreshed-jwt',
        tokenType: 'Bearer',
        expiresIn: 600,
        session: mockSession,
      });
      const [r1, r2, r3] = await Promise.all([p1, p2, p3]);
      expect(r1).toBe(true);
      expect(r2).toBe(true);
      expect(r3).toBe(true);
    });

    expect(authApi.refresh).toHaveBeenCalledTimes(1);
    expect(result.current.accessToken).toBe('shared-refreshed-jwt');
  });

  it('sets status to unauthenticated and clears state when refresh fails (401 or revoked)', async () => {
    vi.mocked(authApi.refresh).mockRejectedValueOnce(
      new ApiError('Authentication failed', 401, 'AUTHENTICATION_FAILED'),
    );

    const { result } = renderHook(() => useSession(), { wrapper: SessionProvider });

    let success = true;
    await act(async () => {
      success = await result.current.refreshSession();
    });

    expect(success).toBe(false);
    expect(result.current.status).toBe('unauthenticated');
    expect(result.current.accessToken).toBeNull();
    expect(result.current.user).toBeNull();
    expect(result.current.memberships).toEqual([]);
  });

  it('revokes session on logout and clears in-memory credentials', async () => {
    vi.mocked(authApi.login).mockResolvedValueOnce({
      accessToken: 'token-to-logout',
      tokenType: 'Bearer',
      expiresIn: 600,
      session: mockSession,
      user: { id: mockUser.id, name: mockUser.name, email: mockUser.email },
    });
    vi.mocked(authApi.me).mockResolvedValueOnce({
      user: mockUser,
      session: mockSession,
      memberships: mockMemberships,
    });
    vi.mocked(authApi.logout).mockResolvedValueOnce(undefined);

    const { result } = renderHook(() => useSession(), { wrapper: SessionProvider });

    await act(async () => {
      await result.current.login({ identifier: 'admin@conference.org', password: 'secret' });
    });

    expect(result.current.status).toBe('authenticated');

    await act(async () => {
      await result.current.logout();
    });

    expect(authApi.logout).toHaveBeenCalledWith('token-to-logout');
    expect(result.current.status).toBe('unauthenticated');
    expect(result.current.accessToken).toBeNull();
    expect(result.current.user).toBeNull();
    expect(result.current.activeConference).toBeNull();
  });

  it('allows switching active conference and updates conference-scoped permissions', async () => {
    vi.mocked(authApi.login).mockResolvedValueOnce({
      accessToken: 'jwt-multiconf',
      tokenType: 'Bearer',
      expiresIn: 600,
      session: mockSession,
      user: { id: mockUser.id, name: mockUser.name, email: mockUser.email },
    });
    vi.mocked(authApi.me).mockResolvedValueOnce({
      user: mockUser,
      session: mockSession,
      memberships: mockMemberships,
    });

    const { result } = renderHook(() => useSession(), { wrapper: SessionProvider });

    await act(async () => {
      await result.current.login({ identifier: 'admin@conference.org', password: 'secret' });
    });

    // Default to first membership (IIIC-2027, ADMINISTRATOR)
    expect(result.current.activeConference?.id).toBe('conf-uuid-1');
    expect(result.current.hasPermission('participant.read')).toBe(true);
    expect(result.current.hasPermission('volunteer.manage')).toBe(false);

    // Switch to second conference (C-2028, VOLUNTEER)
    act(() => {
      result.current.setActiveConference('conf-uuid-2');
    });

    expect(result.current.activeConference?.id).toBe('conf-uuid-2');
    expect(result.current.activeConference?.editionCode).toBe('C-2028');
    // Volunteer has attendance.scan, but NOT participant.read or volunteer.manage
    expect(result.current.hasPermission('attendance.scan')).toBe(false);
    expect(result.current.hasPermission('participant.read')).toBe(false);
    expect(result.current.hasPermission('volunteer.manage')).toBe(false);
  });
});
