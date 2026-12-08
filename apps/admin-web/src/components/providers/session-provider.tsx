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
import {
  authApi,
  type ConferenceEditionInfo,
  type CurrentUserResult,
  type MembershipInfo,
  type RoleInfo,
  type SessionInfo,
  type UserInfo,
} from '@/lib/api/auth';
import type { LoginFormValues } from '@/lib/auth/validation';

export type SessionStatus = 'unknown' | 'authenticated' | 'unauthenticated';

export type SessionContextValue = {
  status: SessionStatus;
  accessToken: string | null;
  user: UserInfo | null;
  session: SessionInfo | null;
  memberships: MembershipInfo[];
  activeConference: ConferenceEditionInfo | null;
  activeRoles: RoleInfo[];
  permissions: Set<string>;
  hasPermission: (permission: string) => boolean;
  setActiveConference: (conferenceEditionId: string) => void;
  login: (input: LoginFormValues) => Promise<boolean>;
  refreshSession: () => Promise<boolean>;
  logout: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

// Module-level in-flight promise to deduplicate concurrent refresh attempts
// across any component mounting or concurrent triggers.
let inFlightRefreshPromise: Promise<string | null> | null = null;

export function SessionProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [status, setStatus] = useState<SessionStatus>('unknown');
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserInfo | null>(null);
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [memberships, setMemberships] = useState<MembershipInfo[]>([]);
  const [activeConferenceId, setActiveConferenceId] = useState<string | null>(null);

  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshSessionRef = useRef<(() => Promise<boolean>) | null>(null);

  const clearRefreshTimer = useCallback(() => {
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
  }, []);

  const scheduleTokenRefresh = useCallback((expiresInSeconds: number) => {
    clearRefreshTimer();
    // Schedule refresh 30 seconds before expiration, minimum 5 seconds
    const delayMs = Math.max(5000, (expiresInSeconds - 30) * 1000);
    refreshTimerRef.current = setTimeout(() => {
      void refreshSessionRef.current?.();
    }, delayMs);
  }, [clearRefreshTimer]);

  const activeMembership = useMemo(() => {
    if (!memberships.length) return null;
    if (activeConferenceId) {
      const match = memberships.find((m) => m.conference.id === activeConferenceId);
      if (match) return match;
    }
    return memberships[0];
  }, [memberships, activeConferenceId]);

  const activeConference = useMemo(() => {
    return activeMembership ? activeMembership.conference : null;
  }, [activeMembership]);

  const activeRoles = useMemo(() => {
    return activeMembership ? activeMembership.roles : [];
  }, [activeMembership]);

  const permissions = useMemo(() => {
    return new Set(activeMembership?.permissionCodes ?? []);
  }, [activeMembership]);

  const hasPermission = useCallback((permission: string) => {
    return permissions.has(permission);
  }, [permissions]);

  const applyCurrentUser = useCallback((data: CurrentUserResult) => {
    setUser(data.user);
    setSession(data.session);
    setMemberships(data.memberships);
    if (data.memberships.length > 0 && !activeConferenceId) {
      setActiveConferenceId(data.memberships[0].conference.id);
    }
  }, [activeConferenceId]);

  const setActiveConference = useCallback((conferenceEditionId: string) => {
    const exists = memberships.some((m) => m.conference.id === conferenceEditionId);
    if (exists) {
      setActiveConferenceId(conferenceEditionId);
      if (accessToken) {
        // Re-evaluate authoritative server permissions on edition switch
        void authApi
          .me(accessToken)
          .then((fresh) => {
            setUser(fresh.user);
            setSession(fresh.session);
            setMemberships(fresh.memberships);
          })
          .catch(() => {
            // Retain existing membership snapshot if transient network failure occurs
          });
      }
    }
  }, [memberships, accessToken]);

  const refreshSession = useCallback(async (): Promise<boolean> => {
    if (inFlightRefreshPromise) {
      const token = await inFlightRefreshPromise;
      return token !== null;
    }

    inFlightRefreshPromise = (async () => {
      try {
        const refreshResult = await authApi.refresh();
        const newToken = refreshResult.accessToken;
        setAccessToken(newToken);
        scheduleTokenRefresh(refreshResult.expiresIn);

        // Fetch current user details with newly acquired access token
        try {
          const meResult = await authApi.me(newToken);
          applyCurrentUser(meResult);
          setStatus('authenticated');
        } catch {
          // If me fails, session is not fully usable
          setAccessToken(null);
          setUser(null);
          setSession(null);
          setMemberships([]);
          setStatus('unauthenticated');
          return null;
        }

        return newToken;
      } catch {
        setAccessToken(null);
        setUser(null);
        setSession(null);
        setMemberships([]);
        setStatus('unauthenticated');
        clearRefreshTimer();
        return null;
      } finally {
        inFlightRefreshPromise = null;
      }
    })();

    const result = await inFlightRefreshPromise;
    return result !== null;
  }, [applyCurrentUser, clearRefreshTimer, scheduleTokenRefresh]);

  useEffect(() => {
    refreshSessionRef.current = refreshSession;
  }, [refreshSession]);

  const login = useCallback(async (input: LoginFormValues): Promise<boolean> => {
    clearRefreshTimer();
    const loginResult = await authApi.login(input);
    const token = loginResult.accessToken;
    setAccessToken(token);
    scheduleTokenRefresh(loginResult.expiresIn);

    try {
      const meResult = await authApi.me(token);
      applyCurrentUser(meResult);
      setStatus('authenticated');
      return true;
    } catch {
      // Do not mark the session usable without the membership and permission
      // data needed to render the correct conference workspace.
      setAccessToken(null);
      setUser(null);
      setSession(null);
      setMemberships([]);
      setActiveConferenceId(null);
      setStatus('unauthenticated');
      clearRefreshTimer();
      try {
        await authApi.logout(token);
      } catch {
        // Best-effort server revocation; local credentials have already been cleared.
      }
      return false;
    }
  }, [applyCurrentUser, clearRefreshTimer, scheduleTokenRefresh]);

  const logout = useCallback(async () => {
    clearRefreshTimer();
    const token = accessToken;
    setAccessToken(null);
    setUser(null);
    setSession(null);
    setMemberships([]);
    setActiveConferenceId(null);
    setStatus('unauthenticated');

    if (token) {
      try {
        await authApi.logout(token);
      } catch {
        // Backend revocation attempt was made; local in-memory session is already cleared
      }
    }
  }, [accessToken, clearRefreshTimer]);

  useEffect(() => {
    return () => {
      clearRefreshTimer();
    };
  }, [clearRefreshTimer]);

  const value = useMemo<SessionContextValue>(() => ({
    status,
    accessToken,
    user,
    session,
    memberships,
    activeConference,
    activeRoles,
    permissions,
    hasPermission,
    setActiveConference,
    login,
    refreshSession,
    logout,
  }), [
    status,
    accessToken,
    user,
    session,
    memberships,
    activeConference,
    activeRoles,
    permissions,
    hasPermission,
    setActiveConference,
    login,
    refreshSession,
    logout,
  ]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) {
    throw new Error('useSession must be used inside SessionProvider');
  }
  return value;
}
