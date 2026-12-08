import { notificationApi } from '../../src/api/notification.api';
import { apiClient } from '../../src/services/api-client.service';

jest.mock('../../src/services/api-client.service', () => ({
  apiClient: {
    post: jest.fn(),
    get: jest.fn(),
    delete: jest.fn(),
  },
}));

describe('notificationApi', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('uses the backend read-all route and passes edition scope in the request body', async () => {
    jest.mocked(apiClient.post).mockResolvedValue({
      data: { success: true, updatedCount: 3 },
    } as never);

    await expect(notificationApi.markAllAsRead('edition-123')).resolves.toEqual({ count: 3 });
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v1/me/notifications/read-all',
      { conferenceEditionId: 'edition-123' }
    );
  });

  it('adapts backend notification records into the mobile read-state shape', async () => {
    jest.mocked(apiClient.get).mockResolvedValue({
      data: {
        success: true,
        items: [
          {
            id: 'notification-1',
            conferenceEditionId: 'edition-123',
            type: 'ANNOUNCEMENT',
            title: 'Welcome',
            body: 'Welcome to the event',
            data: null,
            priority: 'NORMAL',
            readAt: null,
            createdAt: '2026-11-23T12:00:00.000Z',
          },
        ],
        total: 1,
        unreadCount: 1,
      },
    } as never);

    await expect(notificationApi.getNotifications()).resolves.toMatchObject({
      total: 1,
      unreadCount: 1,
      notifications: [{ id: 'notification-1', isRead: false }],
    });
  });
});
