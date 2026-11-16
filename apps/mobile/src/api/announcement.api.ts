import { apiClient } from '../services/api-client.service';
import type {
  AnnouncementItem,
  AnnouncementListResponse,
  AnnouncementQueryParams,
  MarkReadResponse,
} from '../types/announcement';

export const announcementApi = {
  /**
   * Fetch member-accessible published announcements for a conference edition
   */
  async getAnnouncements(
    conferenceEditionId: string,
    params?: AnnouncementQueryParams
  ): Promise<AnnouncementListResponse> {
    const response = await apiClient.get<{
      success: boolean;
      data: AnnouncementListResponse;
    }>(`/conferences/${conferenceEditionId}/announcements`, {
      params,
    });
    return response.data.data;
  },

  /**
   * Fetch details for a single announcement
   */
  async getAnnouncementDetail(
    conferenceEditionId: string,
    announcementId: string
  ): Promise<AnnouncementItem> {
    const response = await apiClient.get<{
      success: boolean;
      data: AnnouncementItem;
    }>(`/conferences/${conferenceEditionId}/announcements/${announcementId}`);
    return response.data.data;
  },

  /**
   * Mark an announcement as read (idempotent on backend)
   */
  async markAnnouncementRead(
    conferenceEditionId: string,
    announcementId: string
  ): Promise<MarkReadResponse> {
    const response = await apiClient.post<{
      success: boolean;
      data: MarkReadResponse;
    }>(`/conferences/${conferenceEditionId}/announcements/${announcementId}/read`, {});
    return response.data.data;
  },

  /**
   * Fetch current unread announcement count for the authenticated participant
   */
  async getUnreadCount(conferenceEditionId: string): Promise<number> {
    const response = await apiClient.get<{
      success: boolean;
      data: number;
    }>(`/conferences/${conferenceEditionId}/announcements/unread-count`);
    return response.data.data;
  },
};
