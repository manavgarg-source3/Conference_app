import { participantRequest } from './participant-client';

export type ParticipantNotificationType =
  | 'ANNOUNCEMENT'
  | 'SCHEDULE_UPDATE'
  | 'SESSION_REMINDER'
  | 'TRANSPORT_ALERT'
  | 'SUPPORT_TICKET'
  | 'GENERAL'
  | 'SURVEY_INVITE'
  | 'REGISTRATION'
  | 'CERTIFICATE'
  | 'VENUE'
  | 'EMERGENCY';

export type ParticipantNotificationPriority = 'NORMAL' | 'HIGH' | 'URGENT';

export interface ParticipantNotificationItem {
  id: string;
  conferenceEditionId: string | null;
  type: ParticipantNotificationType;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  priority: ParticipantNotificationPriority;
  readAt: string | null;
  createdAt: string;
}

export interface ParticipantNotificationListResponse {
  items: ParticipantNotificationItem[];
  total: number;
  unreadCount: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ParticipantNotificationQueryParams {
  page?: number;
  limit?: number;
  type?: ParticipantNotificationType;
  unreadOnly?: boolean;
  conferenceEditionId?: string;
}

export interface ParticipantDeviceTokenSummary {
  id: string;
  platform: 'ANDROID' | 'IOS' | 'WEB';
  deviceId: string | null;
  deviceName: string | null;
  appVersion: string | null;
  isActive: boolean;
  lastSeenAt: string;
  maskedToken: string;
}

export interface RegisterWebPushDeviceInput {
  token: string;
  deviceId: string;
  deviceName?: string;
  appVersion?: string;
}

export const participantNotificationsApi = {
  async getNotifications(
    params?: ParticipantNotificationQueryParams,
    signal?: AbortSignal,
  ): Promise<ParticipantNotificationListResponse> {
    const search = new URLSearchParams();
    if (params?.page) search.set('page', String(params.page));
    if (params?.limit) search.set('limit', String(params.limit));
    if (params?.type) search.set('type', params.type);
    if (params?.unreadOnly !== undefined) search.set('unreadOnly', String(params.unreadOnly));
    if (params?.conferenceEditionId) {
      search.set('conferenceEditionId', params.conferenceEditionId);
    }

    const qs = search.toString();
    const suffix = qs ? `?${qs}` : '';

    const res = await participantRequest<
      { success: true } & ParticipantNotificationListResponse
    >(`/me/notifications${suffix}`, {
      method: 'GET',
      unwrapEnvelope: false,
      signal,
    });

    return {
      items: res.items ?? [],
      total: typeof res.total === 'number' ? res.total : 0,
      unreadCount: typeof res.unreadCount === 'number' ? res.unreadCount : 0,
      page: typeof res.page === 'number' ? res.page : 1,
      limit: typeof res.limit === 'number' ? res.limit : 20,
      totalPages: typeof res.totalPages === 'number' ? res.totalPages : 1,
    };
  },

  async markAsRead(notificationId: string): Promise<ParticipantNotificationItem> {
    const res = await participantRequest<{
      success: true;
      notification: ParticipantNotificationItem;
    }>(`/me/notifications/${encodeURIComponent(notificationId)}/read`, {
      method: 'POST',
      unwrapEnvelope: false,
    });
    return res.notification;
  },

  async markAllAsRead(
    conferenceEditionId?: string,
  ): Promise<{ updatedCount: number }> {
    const qs = conferenceEditionId
      ? `?conferenceEditionId=${encodeURIComponent(conferenceEditionId)}`
      : '';
    const res = await participantRequest<{
      success: true;
      updatedCount?: number;
      count?: number;
    }>(`/me/notifications/read-all${qs}`, {
      method: 'POST',
      body: JSON.stringify(conferenceEditionId ? { conferenceEditionId } : {}),
      unwrapEnvelope: false,
    });

    const updatedCount =
      typeof res.updatedCount === 'number'
        ? res.updatedCount
        : typeof res.count === 'number'
          ? res.count
          : 0;
    return { updatedCount };
  },

  async registerWebPushDevice(
    input: RegisterWebPushDeviceInput,
  ): Promise<ParticipantDeviceTokenSummary> {
    const res = await participantRequest<{
      success: true;
      device: ParticipantDeviceTokenSummary;
    }>('/me/devices/register', {
      method: 'POST',
      body: JSON.stringify({
        token: input.token,
        platform: 'WEB',
        deviceId: input.deviceId,
        ...(input.deviceName ? { deviceName: input.deviceName } : {}),
        ...(input.appVersion ? { appVersion: input.appVersion } : {}),
      }),
      unwrapEnvelope: false,
    });
    return res.device;
  },

  async listRegisteredDevices(
    signal?: AbortSignal,
  ): Promise<ParticipantDeviceTokenSummary[]> {
    const res = await participantRequest<{
      success: true;
      devices: ParticipantDeviceTokenSummary[];
    }>('/me/devices', {
      method: 'GET',
      unwrapEnvelope: false,
      signal,
    });
    return res.devices ?? [];
  },

  async unregisterDevice(deviceId: string): Promise<number> {
    const res = await participantRequest<{
      success: true;
      count?: number;
    }>(`/me/devices/${encodeURIComponent(deviceId)}`, {
      method: 'DELETE',
      unwrapEnvelope: false,
    });
    return typeof res.count === 'number' ? res.count : 0;
  },
};
