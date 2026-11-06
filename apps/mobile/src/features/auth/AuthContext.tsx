import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { secureStorage } from '../../services/secure-storage.service';
import { authApi } from '../../api/auth.api';
import { setOnLogoutCallback } from '../../services/api-client.service';
import type { User, LoginCredentials } from '../../types/auth';
import type { ConferenceMembership } from '../../types/conference';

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

      // Auto-select first active conference membership if only one exists and none selected
      if (data.memberships.length === 1 && data.memberships[0]) {
        setSelectedMembershipId(data.memberships[0].id);
      }
    } catch {
      await secureStorage.clearTokens();
      setUser(null);
      setMemberships([]);
      setSelectedMembershipId(null);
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

    setOnLogoutCallback(() => {
      setUser(null);
      setMemberships([]);
      setSelectedMembershipId(null);
    });

    initializeAuth();
  }, []);

  const login = async (credentials: LoginCredentials) => {
    setIsLoading(true);
    try {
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

