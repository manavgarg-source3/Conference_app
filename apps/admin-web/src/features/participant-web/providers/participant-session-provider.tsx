'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { configureParticipantApiAuth } from '../api/participant-client';
import {
  participantAuthApi,
  type ParticipantConferenceEdition,
  type ParticipantLoginInput,
  type ParticipantMembership,
  type ParticipantSessionInfo,
  type ParticipantUser,
} from '../api/participant-auth';
import { unregisterWebPushOnLogout } from '../services/firebase-web-push';
import { toUserFriendlyWebError } from '../utils/error-messages';

export type ParticipantAuthStatus = 'unknown' | 'authenticated' | 'unauthenticated';

const ACTIVE_MEMBERSHIP_KEY = 'participant_pwa_active_membership_id';

export type ParticipantSessionValue = {
  status: ParticipantAuthStatus;
  authError?: string | null;
  clearAuthError?: () => void;
  user: ParticipantUser | null;
  session: ParticipantSessionInfo | null;
  memberships: ParticipantMembership[];
  activeMembership: ParticipantMembership | null;
  activeConference: ParticipantConferenceEdition | null;
  login: (input: ParticipantLoginInput) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  selectConference: (membershipId: string) => void;
  refreshCurrentUser: () => Promise<void>;
};

const ParticipantSessionContext = createContext<ParticipantSessionValue | null>(null);

let inFlightRefresh: Promise<string | null> | null = null;

function readStoredMembershipId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(ACTIVE_MEMBERSHIP_KEY);
  } catch {
    return null;
  }
}

function writeStoredMembershipId(id: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (id) {
      window.sessionStorage.setItem(ACTIVE_MEMBERSHIP_KEY, id);
    } else {
      window.sessionStorage.removeItem(ACTIVE_MEMBERSHIP_KEY);
    }
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
}

export function ParticipantSessionProvider({ children }: Readonly<{ children: ReactNode }>) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<ParticipantAuthStatus>('unknown');
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<ParticipantUser | null>(null);
  const [session, setSession] = useState<ParticipantSessionInfo | null>(null);
  const [memberships, setMemberships] = useState<ParticipantMembership[]>([]);
  const [activeMembershipId, setActiveMembershipId] = useState<string | null>(() => readStoredMembershipId());
  const [authError, setAuthError] = useState<string | null>(null);

  const accessTokenRef = useRef<string | null>(null);
  accessTokenRef.current = accessToken;

  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshFnRef = useRef<(() => Promise<string | null>) | null>(null);

  const clearTimer = useCallback(() => {
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
  }, []);

  const clearSessionState = useCallback(() => {
    clearTimer();
    accessTokenRef.current = null;
    setAccessToken(null);
    setUser(null);
    setSession(null);
    setMemberships([]);
    setActiveMembershipId(null);
    writeStoredMembershipId(null);
    setStatus('unauthenticated');
    queryClient.clear();
  }, [clearTimer, queryClient]);

  const scheduleRefresh = useCallback(
    (expiresInSeconds: number) => {
      clearTimer();
      const delayMs = Math.max(5_000, (expiresInSeconds - 30) * 1000);
      refreshTimerRef.current = setTimeout(() => {
        void refreshFnRef.current?.();
      }, delayMs);
    },
    [clearTimer],
  );

  const applyMemberships = useCallback((nextMemberships: ParticipantMembership[]) => {
    setMemberships(nextMemberships);
    setActiveMembershipId((prev) => {
      const candidate = prev ?? readStoredMembershipId();
      if (candidate && nextMemberships.some((m) => m.id === candidate)) {
        writeStoredMembershipId(candidate);
        return candidate;
      }
      if (nextMemberships.length === 1 && nextMemberships[0]) {
        writeStoredMembershipId(nextMemberships[0].id);
        return nextMemberships[0].id;
      }
      writeStoredMembershipId(null);
      return null;
    });
  }, []);

  const refreshAccessToken = useCallback(async (): Promise<string | null> => {
    if (inFlightRefresh) {
      return inFlightRefresh;
    }

    inFlightRefresh = (async () => {
      try {
        const refreshed = await participantAuthApi.refresh();
        accessTokenRef.current = refreshed.accessToken;
        setAccessToken(refreshed.accessToken);
        scheduleRefresh(refreshed.expiresIn);

        const me = await participantAuthApi.me(refreshed.accessToken);
        setUser(me.user);
        setSession(me.session);
        applyMemberships(me.memberships);
        setStatus('authenticated');
        return refreshed.accessToken;
      } catch {
        clearSessionState();
        return null;
      } finally {
        inFlightRefresh = null;
      }
    })();

    return inFlightRefresh;
  }, [applyMemberships, clearSessionState, scheduleRefresh]);

  refreshFnRef.current = refreshAccessToken;

  useEffect(() => {
    configureParticipantApiAuth({
      getAccessToken: () => accessTokenRef.current,
      refreshAccessToken,
      onSessionExpired: clearSessionState,
    });
  }, [clearSessionState, refreshAccessToken]);

  useEffect(() => {
    let active = true;
    void (async () => {
      if (!active) return;
      await refreshAccessToken();
    })();
    return () => {
      active = false;
      clearTimer();
    };
  }, [clearTimer, refreshAccessToken]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const login = useCallback(
    async (input: ParticipantLoginInput) => {
      setAuthError(null);
      try {
        const result = await participantAuthApi.login(input);
        accessTokenRef.current = result.accessToken;
        setAccessToken(result.accessToken);
        scheduleRefresh(result.expiresIn);

        const me = await participantAuthApi.me(result.accessToken);
        setUser(me.user);
        setSession(me.session);
        applyMemberships(me.memberships);
        setStatus('authenticated');
        queryClient.clear();
      } catch (err) {
        const friendly = toUserFriendlyWebError(err, { context: 'login' });
        setAuthError(friendly);
        throw new Error(friendly);
      }
    },
    [applyMemberships, queryClient, scheduleRefresh],
  );

  const logout = useCallback(async () => {
    try {
      if (accessTokenRef.current) {
        await unregisterWebPushOnLogout();
        await participantAuthApi.logout();
      }
    } catch {
      // Clear local session state even if network logout fails.
    } finally {
      clearSessionState();
    }
  }, [clearSessionState]);

  const logoutAll = useCallback(async () => {
    if (accessTokenRef.current) {
      await unregisterWebPushOnLogout();
    }
    await participantAuthApi.logoutAll();
    clearSessionState();
  }, [clearSessionState]);

  const selectConference = useCallback(
    (membershipId: string) => {
      const target = memberships.find((m) => m.id === membershipId);
      if (!target) return;
      setActiveMembershipId(target.id);
      writeStoredMembershipId(target.id);
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] === 'participant' });
    },
    [memberships, queryClient],
  );

  const refreshCurrentUser = useCallback(async () => {
    const me = await participantAuthApi.me();
    setUser(me.user);
    setSession(me.session);
    applyMemberships(me.memberships);
    setStatus('authenticated');
  }, [applyMemberships]);

  const activeMembership = useMemo(() => {
    if (!activeMembershipId) return null;
    return memberships.find((m) => m.id === activeMembershipId) ?? null;
  }, [activeMembershipId, memberships]);

  const activeConference = useMemo(
    () => activeMembership?.conference ?? null,
    [activeMembership],
  );

  const value = useMemo<ParticipantSessionValue>(
    () => ({
      status,
      authError,
      clearAuthError,
      user,
      session,
      memberships,
      activeMembership,
      activeConference,
      login,
      logout,
      logoutAll,
      selectConference,
      refreshCurrentUser,
    }),
    [
      status,
      user,
      session,
      memberships,
      activeMembership,
      activeConference,
      login,
      logout,
      logoutAll,
      selectConference,
      refreshCurrentUser,
    ],
  );

  return (
    <ParticipantSessionContext.Provider value={value}>
      {children}
    </ParticipantSessionContext.Provider>
  );
}

export function useParticipantSession(): ParticipantSessionValue {
  const ctx = useContext(ParticipantSessionContext);
  if (!ctx) {
    throw new Error('useParticipantSession must be used inside ParticipantSessionProvider.');
  }
  return ctx;
}

export function isStaffPortalEligible(membership: ParticipantMembership): boolean {
  if (membership.status !== 'ACTIVE') return false;
  if (membership.membershipType === 'STAFF' || membership.membershipType === 'ADMINISTRATOR') {
    return true;
  }
  return membership.roles.some(
    (r) =>
      r.code === 'ADMINISTRATOR' ||
      r.code === 'ORGANIZER' ||
      r.code === 'STAFF' ||
      r.code.startsWith('STAFF_'),
  );
}
