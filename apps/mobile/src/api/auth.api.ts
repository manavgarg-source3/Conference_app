import { apiClient } from '../services/api-client.service';
import type {
  LoginCredentials,
  LoginResponseData,
  CurrentUserResponseData,
  ConferenceEditionSummary,
} from '../types/auth';
import type { EffectivePermissionsResponse } from '../types/permissions';

export const authApi = {
  async login(credentials: LoginCredentials): Promise<LoginResponseData> {
    const response = await apiClient.post<{ success: boolean; data: LoginResponseData }>(
      '/auth/login',
      credentials
    );
    return response.data.data;
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Ignore network errors on logout to allow offline/expired cleanup
    }
  },

  async getCurrentUser(): Promise<CurrentUserResponseData> {
    const response = await apiClient.get<{ success: boolean; data: CurrentUserResponseData }>(
      '/auth/me'
    );
    return response.data.data;
  },

  async getAvailableConferenceEditions(): Promise<ConferenceEditionSummary[]> {
    const response = await apiClient.get<{
      success: boolean;
      data: { conferenceEditions: ConferenceEditionSummary[] };
    }>('/auth/conference-editions');
    return response.data.data.conferenceEditions;
  },

  async getEffectivePermissions(conferenceEditionId: string): Promise<EffectivePermissionsResponse> {
    const response = await apiClient.get<{
      success: boolean;
      data: EffectivePermissionsResponse;
    }>(`/auth/permissions?conferenceEditionId=${encodeURIComponent(conferenceEditionId)}`);
    return response.data.data;
  },
};

