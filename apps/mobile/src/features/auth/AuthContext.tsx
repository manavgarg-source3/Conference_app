import React, { createContext, useContext, useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { secureStorage } from '../../services/secure-storage.service';
import { authApi } from '../../api/auth.api';
import { setOnLogoutCallback } from '../../services/api-client.service';
import { queryClient } from '../../services/query-client.service';
import { cachePersistenceService } from '../../services/cache-persistence.service';
import { NotificationService } from '../notifications/notification.service';
import { NotificationNavigationService } from '../notifications/notification-navigation.service';
import { toUserFriendlyError } from '../../utils/error-messages';
import type { User, LoginCredentials } from '../../types/auth';
import type { ConferenceMembership } from '../../types/conference';
import type { EffectivePermissionsResponse, StaffProfileSummary } from '../../types/permissions';

declare const process: { env?: { NODE_ENV?: string } };

export const OFFLINE_USER_PROFILE_KEY = 'CONFERENCE_APP_USER_PROFILE';

export type UserInterfaceMode = 'admin' | 'participant';

export const STAFF_ELIGIBLE_OPERATIONAL_PERMISSIONS = [
  'staff.read',
  'staff.create',
  'staff.update',
  'staff.status.manage',
  'staff.delete',
  'staff.permissions.manage',
  'staff.manage_roles',
  'staff.manage_permissions',
  'speaker.read',
  'speaker.create',
  'speaker.update',
  'speaker.status.manage',
  'speaker.manage',
  'programme.read',
  'programme.track.manage',
  'programme.venue.manage',
  'programme.session.create',
  'programme.session.update',
  'programme.session.publish',
  'programme.speaker.assign',
  'programme.manage',
  'participant.read',
  'participant.create',
  'participant.update',
  'participant.revoke',
  'participant.export',
  'attendance.read',
  'attendance.manage',
  'attendance.scan',
  'attendance.event.read',
  'attendance.event.checkin',
  'attendance.event.checkout',
  'attendance.session.read',
  'attendance.session.mark',
  'attendance.correct',
  'attendance.report.read',
  'announcement.admin.read',
  'announcement.create',
  'announcement.update',
  'announcement.publish',
  'announcement.schedule',
  'announcement.archive',
  'announcement.target.admin',
  'announcement.analytics.read',
  'announcement.manage',
  'notification.campaign.read',
  'notification.campaign.create',
  'notification.campaign.send',
  'notification.campaign.schedule',
  'notification.campaign.cancel',
  'notification.template.manage',
  'notification.campaign.manage',
  'notification.analytics.read',
  'certificate.read',
  'certificate.issue',
  'helpdesk.manage',
  'survey.manage',
  'survey.analytics',
] as const;

/**
 * Evaluate whether a conference membership is eligible for Staff/Admin mode.
 * Relies on backend-authoritative `isStaff`, `staffProfile.isActive`, and
 * operational permissions — never on cosmetic attributes like `designation`
 * or `showOnMobileApp`.
 */
export function isMembershipStaffEligible(
  membership: ConferenceMembership | null | undefined,
  effectivePermissions?: EffectivePermissionsResponse | null
): boolean {
  if (!membership || membership.status !== 'ACTIVE') {
    return false;
  }

  if (
    effectivePermissions &&
    effectivePermissions.conferenceEditionId === membership.conferenceEditionId
  ) {
    if (!effectivePermissions.isStaff) {
      return false;
    }
    if (effectivePermissions.staffProfile && !effectivePermissions.staffProfile.isActive) {
      return false;
    }
    return true;
  }

  if (membership.staffProfile && !membership.staffProfile.isActive) {
    return false;
  }

  if (typeof membership.isStaff === 'boolean') {
    return membership.isStaff;
  }

  const normalizedType = membership.membershipType?.toUpperCase?.() ?? '';
  if (
    normalizedType === 'ADMINISTRATOR' ||
    normalizedType === 'STAFF' ||
    Boolean(membership.staffProfile)
  ) {
    return true;
  }

  const permissionCodes = membership.permissionCodes ?? [];
  return STAFF_ELIGIBLE_OPERATIONAL_PERMISSIONS.some((perm) => permissionCodes.includes(perm));
}

export interface AuthContextType {
  user: User | null;
  memberships: ConferenceMembership[];
  selectedMembership: ConferenceMembership | null;
  isAuthenticated: boolean;
  isInitializing?: boolean;
  isLoading: boolean;
  authError?: string | null;
  clearAuthError?: () => void;
  isStaff?: boolean;
  isStaffActive?: boolean;
  isStaffOrAdmin?: boolean;
  staffProfile?: StaffProfileSummary | null;
  effectivePermissions?: EffectivePermissionsResponse | null;
  permissionsLoading?: boolean;
  permissionsError?: string | null;
  permissionsVersion?: number;
  interfaceMode?: UserInterfaceMode;
  setInterfaceMode?: (mode: UserInterfaceMode) => void;
  hasPermission?: (permissionCode: string) => boolean;
  hasAnyPermission?: (permissionCodes: readonly string[]) => boolean;
  hasAllPermissions?: (permissionCodes: readonly string[]) => boolean;
  refreshPermissions?: () => Promise<void>;
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => Promise<void>;
  selectConference: (membershipId: string) => void;
  refreshCurrentUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const activeQueryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [memberships, setMemberships] = useState<ConferenceMembership[]>([]);
  const [selectedMembershipId, setSelectedMembershipId] = useState<string | null>(null);
  const [interfaceMode, setInterfaceMode] = useState<UserInterfaceMode>('participant');
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [effectivePermissions, setEffectivePermissions] =
    useState<EffectivePermissionsResponse | null>(null);
  const [permissionsLoading, setPermissionsLoading] = useState<boolean>(false);
  const [permissionsError, setPermissionsError] = useState<string | null>(null);

  const permissionRequestSeqRef = useRef(0);
  const activeEditionIdRef = useRef<string | null>(null);
  const effectivePermissionsRef = useRef<EffectivePermissionsResponse | null>(null);

  const selectedMembership = useMemo(() => {
    if (!selectedMembershipId) return null;
    return memberships.find((m) => m.id === selectedMembershipId) || null;
  }, [selectedMembershipId, memberships]);

  const activeConferenceEditionId = selectedMembership?.conferenceEditionId ?? null;
  activeEditionIdRef.current = activeConferenceEditionId;

  const clearPermissionState = useCallback(() => {
    permissionRequestSeqRef.current += 1;
    effectivePermissionsRef.current = null;
    setEffectivePermissions(null);
    setPermissionsError(null);
    setPermissionsLoading(false);
  }, []);

  const fetchEffectivePermissionsForEdition = useCallback(
    async (conferenceEditionId: string) => {
      const requestSeq = ++permissionRequestSeqRef.current;
      setPermissionsLoading(true);
      setPermissionsError(null);

      try {
        const result = await authApi.getEffectivePermissions(conferenceEditionId);
        // Drop stale response if user logged out or switched conference edition mid-flight
        if (
          requestSeq !== permissionRequestSeqRef.current ||
          activeEditionIdRef.current !== conferenceEditionId
        ) {
          return;
        }
        const previous = effectivePermissionsRef.current;
        const nextCodes = new Set(result.permissionCodes ?? []);
        const permissionWasRevoked =
          previous?.conferenceEditionId === conferenceEditionId &&
          (previous.permissionCodes ?? []).some((code) => !nextCodes.has(code));
        const staffAccessWasDeactivated =
          previous?.conferenceEditionId === conferenceEditionId &&
          previous.isStaff &&
          (!result.isStaff || result.staffProfile?.isActive === false);
        if (permissionWasRevoked || staffAccessWasDeactivated) {
          const isStaffQuery = (query: { queryKey: readonly unknown[] }) => {
            const rootKey = query.queryKey[0];
            return (
              (typeof rootKey === 'string' && rootKey.startsWith('staff-')) ||
              (rootKey === 'admin' && query.queryKey[1] === 'attendance')
            );
          };
          void activeQueryClient.cancelQueries({ predicate: isStaffQuery });
          activeQueryClient.removeQueries({ predicate: isStaffQuery });
        }
        effectivePermissionsRef.current = result;
        setEffectivePermissions(result);
        setPermissionsError(null);
      } catch (err: unknown) {
        if (
          requestSeq !== permissionRequestSeqRef.current ||
          activeEditionIdRef.current !== conferenceEditionId
        ) {
          return;
        }
        const message =
          (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data
            ?.message ||
          (err as { message?: string })?.message ||
          'Failed to verify conference permissions.';
        // Fail closed on permission verification errors without destroying the user's session
        setEffectivePermissions(null);
        effectivePermissionsRef.current = null;
        setPermissionsError(message);
      } finally {
        if (
          requestSeq === permissionRequestSeqRef.current &&
          activeEditionIdRef.current === conferenceEditionId
        ) {
          setPermissionsLoading(false);
        }
      }
    },
    []
  );

  const refreshPermissions = useCallback(async () => {
    if (!user || !selectedMembership || selectedMembership.status !== 'ACTIVE') {
      clearPermissionState();
      return;
    }
    await fetchEffectivePermissionsForEdition(selectedMembership.conferenceEditionId);
  }, [user, selectedMembership, clearPermissionState, fetchEffectivePermissionsForEdition]);

  // Synchronously reset permission state and fetch authoritative permissions when edition changes
  useEffect(() => {
    if (!user || !selectedMembership || selectedMembership.status !== 'ACTIVE') {
      clearPermissionState();
      return;
    }

    effectivePermissionsRef.current = null;
    setEffectivePermissions(null);
    setPermissionsError(null);
    void fetchEffectivePermissionsForEdition(selectedMembership.conferenceEditionId);
  }, [user?.id, selectedMembership?.id, selectedMembership?.conferenceEditionId, selectedMembership?.status, clearPermissionState, fetchEffectivePermissionsForEdition]);

  const matchingEffectivePermissions = useMemo(() => {
    if (
      !effectivePermissions ||
      !selectedMembership ||
      effectivePermissions.conferenceEditionId !== selectedMembership.conferenceEditionId
    ) {
      return null;
    }
    return effectivePermissions;
  }, [effectivePermissions, selectedMembership]);

  const staffProfile = useMemo<StaffProfileSummary | null>(() => {
    return matchingEffectivePermissions?.staffProfile ?? selectedMembership?.staffProfile ?? null;
  }, [matchingEffectivePermissions, selectedMembership]);

  const isStaff = useMemo(() => {
    return isMembershipStaffEligible(selectedMembership, matchingEffectivePermissions);
  }, [selectedMembership, matchingEffectivePermissions]);

  const isStaffActive = useMemo(() => {
    if (!selectedMembership || selectedMembership.status !== 'ACTIVE') {
      return false;
    }
    if (!isStaff) {
      return false;
    }
    if (permissionsError) {
      return false;
    }
    if (staffProfile && !staffProfile.isActive) {
      return false;
    }
    return true;
  }, [selectedMembership, isStaff, permissionsError, staffProfile]);

  const isStaffOrAdmin = isStaffActive;

  const permissionsVersion = useMemo(() => {
    return (
      matchingEffectivePermissions?.permissionsVersion ??
      selectedMembership?.permissionsVersion ??
      0
    );
  }, [matchingEffectivePermissions, selectedMembership]);

  const permissionsSet = useMemo(() => {
    if (!selectedMembership || selectedMembership.status !== 'ACTIVE') {
      return new Set<string>();
    }
    if (!isStaffActive || permissionsError) {
      return new Set<string>();
    }
    if (matchingEffectivePermissions) {
      return new Set<string>(matchingEffectivePermissions.permissionCodes ?? []);
    }
    if (permissionsLoading) {
      return new Set<string>();
    }
    return new Set<string>(selectedMembership.permissionCodes ?? []);
  }, [
    selectedMembership,
    isStaffActive,
    permissionsLoading,
    permissionsError,
    matchingEffectivePermissions,
  ]);

  const hasPermission = useCallback(
    (permissionCode: string) => {
      if (!permissionCode) return false;
      return permissionsSet.has(permissionCode);
    },
    [permissionsSet]
  );

  const hasAnyPermission = useCallback(
    (permissionCodes: readonly string[]) => {
      if (!permissionCodes || permissionCodes.length === 0) return false;
      return permissionCodes.some((code) => permissionsSet.has(code));
    },
    [permissionsSet]
  );

  const hasAllPermissions = useCallback(
    (permissionCodes: readonly string[]) => {
      if (!permissionCodes || permissionCodes.length === 0) return false;
      return permissionCodes.every((code) => permissionsSet.has(code));
    },
    [permissionsSet]
  );

  // Automatically default interface mode to admin only if user is active staff for this conference
  useEffect(() => {
    if (isStaffActive) {
      setInterfaceMode('admin');
    } else {
      setInterfaceMode('participant');
    }
  }, [selectedMembershipId, isStaffActive]);

  // Keep NotificationNavigationService aligned with active membership edition scope and permissions
  useEffect(() => {
    NotificationNavigationService.setNavigationAccessEvaluator({
      hasActiveConferenceMembership: (conferenceEditionId?: string) => {
        if (!user) return false;
        if (!conferenceEditionId) return Boolean(selectedMembership?.status === 'ACTIVE');
        return memberships.some(
          (m) => m.conferenceEditionId === conferenceEditionId && m.status === 'ACTIVE'
        );
      },
      canAccessStaffRoute: (conferenceEditionId: string, requiredPermissions: readonly string[]) => {
        if (!user || !selectedMembership) return false;
        if (selectedMembership.conferenceEditionId !== conferenceEditionId) {
          return false;
        }
        if (!isStaffActive || permissionsLoading || Boolean(permissionsError)) {
          return false;
        }
        if (requiredPermissions.length === 0) {
          return true;
        }
        return requiredPermissions.some((code) => permissionsSet.has(code));
      },
    });
    return () => {
      NotificationNavigationService.setNavigationAccessEvaluator(null);
    };
  }, [user, memberships, selectedMembership, isStaffActive, permissionsLoading, permissionsError, permissionsSet]);

  const loadCurrentUser = async () => {
    try {
      const data = await authApi.getCurrentUser();
      setUser(data.user);
      setMemberships(data.memberships);

      // Cache user profile for offline session availability
      try {
        await AsyncStorage.setItem(OFFLINE_USER_PROFILE_KEY, JSON.stringify(data));
      } catch {
        // Storage write failure caught gracefully
      }

      // Auto-select first active conference membership if only one exists and none selected
      if (data.memberships.length === 1 && data.memberships[0]) {
        setSelectedMembershipId(data.memberships[0].id);
      } else {
        setSelectedMembershipId((prev) =>
          prev && data.memberships.some((m) => m.id === prev) ? prev : null
        );
      }
    } catch (error: unknown) {
      // Only treat explicit 401 authentication rejection as session expiry; 403 is permission denial, not logout
      const err = error as { response?: { status?: number } };
      const status = err?.response?.status;
      const isAuthFailure = status === 401;

      if (isAuthFailure) {
        // Invalid or expired token - purge session, permissions, and cached queries
        await secureStorage.clearTokens();
        await AsyncStorage.removeItem(OFFLINE_USER_PROFILE_KEY);
        await cachePersistenceService.clearAllCache(queryClient);
        clearPermissionState();
        setUser(null);
        setMemberships([]);
        setSelectedMembershipId(null);
      } else {
        // 403 or network error - preserve session if offline cache exists; otherwise clean state
        try {
          const cachedProfile = await AsyncStorage.getItem(OFFLINE_USER_PROFILE_KEY);
          if (cachedProfile) {
            const parsed = JSON.parse(cachedProfile);
            if (parsed?.user && Array.isArray(parsed?.memberships)) {
              setUser(parsed.user);
              setMemberships(parsed.memberships);
              if (parsed.memberships.length === 1 && parsed.memberships[0]) {
                setSelectedMembershipId(parsed.memberships[0].id);
              }
              return;
            }
          }
        } catch {
          // Corrupted cache - proceed to clean state
        }
        if (status !== 403) {
          clearPermissionState();
          setUser(null);
          setMemberships([]);
          setSelectedMembershipId(null);
        }
      }
    }
  };

  useEffect(() => {
    const initializeAuth = async () => {
      setIsInitializing(true);
      try {
        const { accessToken } = await secureStorage.getTokens();
        if (accessToken) {
          await loadCurrentUser();
        }
      } finally {
        setIsInitializing(false);
      }
    };

    setOnLogoutCallback(async () => {
      if (process.env?.NODE_ENV !== 'test') {
        await NotificationService.cleanupOnLogout().catch(() => {});
      }
      clearPermissionState();
      await AsyncStorage.removeItem(OFFLINE_USER_PROFILE_KEY);
      await cachePersistenceService.clearAllCache(queryClient);
      setUser(null);
      setMemberships([]);
      setSelectedMembershipId(null);
    });

    initializeAuth();
  }, [clearPermissionState]);

  // Automatically initialize push notifications and register device token when user is authenticated
  useEffect(() => {
    if (user?.id && process.env?.NODE_ENV !== 'test') {
      NotificationService.initialize(user.id).catch((err) => {
        console.warn('[FCM] Auto-registration failed:', err);
      });
    }
  }, [user?.id]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const login = async (credentials: LoginCredentials) => {
    setIsLoading(true);
    setAuthError(null);
    try {
      // Clear any leftover cache and permissions from prior accounts to enforce multi-tenant isolation
      clearPermissionState();
      setSelectedMembershipId(null);
      await AsyncStorage.removeItem(OFFLINE_USER_PROFILE_KEY);
      await cachePersistenceService.clearAllCache(queryClient);

      const result = await authApi.login(credentials);
      await secureStorage.saveTokens(result.accessToken, result.refreshToken);
      await loadCurrentUser();
    } catch (err: unknown) {
      const friendlyMessage = toUserFriendlyError(err, { context: 'login' });
      setAuthError(friendlyMessage);
      throw new Error(friendlyMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      if (process.env?.NODE_ENV !== 'test') {
        await NotificationService.cleanupOnLogout().catch(() => {});
      }
      await authApi.logout();
    } finally {
      clearPermissionState();
      await secureStorage.clearTokens();
      await AsyncStorage.removeItem(OFFLINE_USER_PROFILE_KEY);
      await cachePersistenceService.clearAllCache(queryClient);
      setUser(null);
      setMemberships([]);
      setSelectedMembershipId(null);
      setInterfaceMode('participant');
      setIsLoading(false);
    }
  };

  const selectConference = useCallback(
    (membershipId: string) => {
      clearPermissionState();
      setSelectedMembershipId(membershipId);
    },
    [clearPermissionState]
  );

  const refreshCurrentUser = async () => {
    await loadCurrentUser();
    if (activeEditionIdRef.current) {
      await fetchEffectivePermissionsForEdition(activeEditionIdRef.current);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        memberships,
        selectedMembership,
        isAuthenticated: Boolean(user),
        isInitializing,
        isLoading,
        authError,
        clearAuthError,
        isStaff,
        isStaffActive,
        isStaffOrAdmin,
        staffProfile,
        effectivePermissions: matchingEffectivePermissions,
        permissionsLoading,
        permissionsError,
        permissionsVersion,
        interfaceMode,
        setInterfaceMode,
        hasPermission,
        hasAnyPermission,
        hasAllPermissions,
        refreshPermissions,
        login,
        logout,
        selectConference,
        refreshCurrentUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
