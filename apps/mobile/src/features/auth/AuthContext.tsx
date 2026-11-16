import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { secureStorage } from '../../services/secure-storage.service';
import { authApi } from '../../api/auth.api';
import { setOnLogoutCallback } from '../../services/api-client.service';
import { queryClient } from '../../services/query-client.service';
import { cachePersistenceService } from '../../services/cache-persistence.service';
import type { User, LoginCredentials } from '../../types/auth';
import type { ConferenceMembership } from '../../types/conference';

export const OFFLINE_USER_PROFILE_KEY = 'CONFERENCE_APP_USER_PROFILE';

interface AuthContextType {
  user: User | null;
  memberships: ConferenceMembership[];
  selectedMembership: ConferenceMembership | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => Promise<void>;
  selectConference: (membershipId: string) => void;
  refreshCurrentUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [memberships, setMemberships] = useState<ConferenceMembership[]>([]);
  const [selectedMembershipId, setSelectedMembershipId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const selectedMembership = useMemo(() => {
    if (!selectedMembershipId) return null;
    return memberships.find((m) => m.id === selectedMembershipId) || null;
  }, [selectedMembershipId, memberships]);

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
      }
    } catch (error: unknown) {
      // Check if failure is due to explicit authentication rejection (401 or 403)
      const err = error as { response?: { status?: number } };
      const status = err?.response?.status;
      const isAuthFailure = status === 401 || status === 403;

      if (isAuthFailure) {
        // Invalid or expired token - purge session and cached queries
        await secureStorage.clearTokens();
        await AsyncStorage.removeItem(OFFLINE_USER_PROFILE_KEY);
        await cachePersistenceService.clearAllCache(queryClient);
        setUser(null);
        setMemberships([]);
        setSelectedMembershipId(null);
      } else {
        // Network error / offline - attempt to load cached offline user profile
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
        setUser(null);
        setMemberships([]);
        setSelectedMembershipId(null);
      }
    }
  };

  useEffect(() => {
    const initializeAuth = async () => {
      setIsLoading(true);
      try {
        const { accessToken } = await secureStorage.getTokens();
        if (accessToken) {
          await loadCurrentUser();
        }
      } finally {
        setIsLoading(false);
      }
    };

    setOnLogoutCallback(async () => {
      await AsyncStorage.removeItem(OFFLINE_USER_PROFILE_KEY);
      await cachePersistenceService.clearAllCache(queryClient);
      setUser(null);
      setMemberships([]);
      setSelectedMembershipId(null);
    });

    initializeAuth();
  }, []);

  const login = async (credentials: LoginCredentials) => {
    setIsLoading(true);
    try {
      // Clear any leftover cache from prior accounts to enforce complete multi-tenant isolation
      await AsyncStorage.removeItem(OFFLINE_USER_PROFILE_KEY);
      await cachePersistenceService.clearAllCache(queryClient);

      const result = await authApi.login(credentials);
      await secureStorage.saveTokens(result.accessToken, result.refreshToken);
      await loadCurrentUser();
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await authApi.logout();
    } finally {
      await secureStorage.clearTokens();
      await AsyncStorage.removeItem(OFFLINE_USER_PROFILE_KEY);
      await cachePersistenceService.clearAllCache(queryClient);
      setUser(null);
      setMemberships([]);
      setSelectedMembershipId(null);
      setIsLoading(false);
    }
  };

  const selectConference = (membershipId: string) => {
    setSelectedMembershipId(membershipId);
  };

  const refreshCurrentUser = async () => {
    await loadCurrentUser();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        memberships,
        selectedMembership,
        isAuthenticated: Boolean(user),
        isLoading,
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
