import { apiClient } from '../services/api-client.service';
import type {
  MyProfileResponse,
  UpdateProfilePayload,
  ActiveSession,
} from '../types/profile';

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  requestId?: string;
}

export const profileApi = {
  /**
   * Get authenticated participant profile and memberships
   */
  async getProfile(conferenceEditionId?: string): Promise<MyProfileResponse> {
    const res = await apiClient.get<ApiResponse<MyProfileResponse>>('/api/v1/me/profile', {
      params: conferenceEditionId ? { conferenceEditionId } : undefined,
    });
    return res.data.data;
  },

  /**
   * Update participant-editable fields
   */
  async updateProfile(payload: UpdateProfilePayload): Promise<MyProfileResponse> {
    const res = await apiClient.patch<ApiResponse<MyProfileResponse>>('/api/v1/me/profile', payload);
    return res.data.data;
  },

  /**
   * Upload or replace profile photo
   */
  async uploadPhoto(params: {
    photoBase64?: string;
    mimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
    photoUrl?: string;
  }): Promise<{ avatarUrl: string }> {
    const res = await apiClient.put<ApiResponse<{ avatarUrl: string }>>('/api/v1/me/photo', params);
    return res.data.data;
  },

  /**
   * Remove profile photo
   */
  async removePhoto(): Promise<void> {
    await apiClient.delete('/api/v1/me/photo');
  },

  /**
   * Change password securely
   */
  async changePassword(currentPassword: string, newPassword: string): Promise<{ message: string }> {
    const res = await apiClient.post<ApiResponse<{ message: string }>>('/api/v1/me/change-password', {
      currentPassword,
      newPassword,
    });
    return { message: res.data.message || 'Password changed successfully' };
  },

  /**
   * Get active user sessions
   */
  async getActiveSessions(): Promise<ActiveSession[]> {
    const res = await apiClient.get<ApiResponse<{ sessions: ActiveSession[] }>>('/api/v1/auth/sessions');
    return res.data.data.sessions;
  },

  /**
   * Revoke specific session
   */
  async revokeSession(sessionId: string): Promise<void> {
    await apiClient.delete(`/api/v1/auth/sessions/${sessionId}`);
  },

  /**
   * Revoke all sessions across all devices
   */
  async logoutAll(): Promise<void> {
    await apiClient.post('/api/v1/auth/logout-all');
  },
};
