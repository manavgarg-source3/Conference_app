import { apiClient } from '../services/api-client.service';
import type {
  ScheduleResponse,
  TrackItem,
  BookmarkRecord,
} from '../types/schedule';

export interface ScheduleQueryParams {
  trackId?: string;
  sessionType?: string;
  date?: string;
  groupBy?: 'date' | 'track' | 'room';
}

export const scheduleApi = {
  /**
   * Fetch conference programme schedule grouped by date (or track/room)
   */
  async getSchedule(
    conferenceEditionId: string,
    params?: ScheduleQueryParams
  ): Promise<ScheduleResponse> {
    const response = await apiClient.get<{
      success: boolean;
      data: ScheduleResponse;
    }>(`/conferences/${conferenceEditionId}/programme/schedule`, {
      params,
    });
    return response.data.data;
  },

  /**
   * Fetch all tracks configured for the conference
   */
  async getTracks(conferenceEditionId: string): Promise<TrackItem[]> {
    const response = await apiClient.get<{
      success: boolean;
      data: { tracks: TrackItem[] };
    }>(`/conferences/${conferenceEditionId}/programme/tracks`);
    return response.data.data.tracks;
  },

  /**
   * Fetch participant's bookmarked session IDs for this conference edition
   */
  async getBookmarks(conferenceEditionId: string): Promise<BookmarkRecord[]> {
    const response = await apiClient.get<{
      success: boolean;
      data: { bookmarks: BookmarkRecord[] };
    }>(`/conferences/${conferenceEditionId}/programme/bookmarks`);
    return response.data.data.bookmarks;
  },

  /**
   * Add a session bookmark (idempotent on backend)
   */
  async addBookmark(
    conferenceEditionId: string,
    sessionId: string
  ): Promise<{ sessionId: string; bookmarkedAt: string; action: 'created' | 'already_exists' }> {
    const response = await apiClient.post<{
      success: boolean;
      data: { sessionId: string; bookmarkedAt: string; action: 'created' | 'already_exists' };
    }>(`/conferences/${conferenceEditionId}/programme/bookmarks`, {
      sessionId,
    });
    return response.data.data;
  },

  /**
   * Remove a session bookmark (idempotent on backend)
   */
  async removeBookmark(
    conferenceEditionId: string,
    sessionId: string
  ): Promise<{ sessionId: string; action: 'deleted' | 'not_found' }> {
    const response = await apiClient.delete<{
      success: boolean;
      data: { sessionId: string; action: 'deleted' | 'not_found' };
    }>(`/conferences/${conferenceEditionId}/programme/bookmarks/${sessionId}`);
    return response.data.data;
  },
};
