import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '@/lib/api/client';
import { notificationApi } from './notification-api';

vi.mock('@/lib/api/client', () => ({ apiRequest: vi.fn() }));

describe('notificationApi', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches overview stats with authorization header', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ totalCampaigns: 5 });
    await notificationApi.overview('token-123', 'edition-1');
    expect(apiRequest).toHaveBeenCalledWith(
      '/admin/conferences/edition-1/notifications/overview',
      expect.objectContaining({ headers: { Authorization: 'Bearer token-123' } })
    );
  });

  it('encodes campaign filters and pagination in query params', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ items: [], total: 0 });
    await notificationApi.listCampaigns('token-123', 'edition-1', {
      page: 2,
      limit: 15,
      status: 'SENT',
      category: 'GENERAL',
      search: 'Welcome',
    });
    expect(apiRequest).toHaveBeenCalledWith(
      '/admin/conferences/edition-1/notifications/campaigns?page=2&limit=15&status=SENT&category=GENERAL&search=Welcome',
      expect.objectContaining({ headers: { Authorization: 'Bearer token-123' } })
    );
  });

  it('sends immediate broadcast with POST /send', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ id: 'camp-1', status: 'SENT' });
    await notificationApi.sendCampaign('token-123', 'edition-1', 'camp-1');
    expect(apiRequest).toHaveBeenCalledWith(
      '/admin/conferences/edition-1/notifications/campaigns/camp-1/send',
      expect.objectContaining({
        method: 'POST',
        headers: { Authorization: 'Bearer token-123' },
      })
    );
  });

  it('calls audience preview endpoint with criteria payload', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ estimatedEligible: 42 });
    await notificationApi.previewAudience(
      'token-123',
      'edition-1',
      { targetType: 'ROLES', roles: ['SPEAKER'] },
      10
    );
    expect(apiRequest).toHaveBeenCalledWith(
      '/admin/conferences/edition-1/notifications/audience/preview',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          targetCriteria: { targetType: 'ROLES', roles: ['SPEAKER'] },
          sampleLimit: 10,
        }),
      })
    );
  });

  it('triggers test send to admin device', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ success: true, activeDevicesReached: 1 });
    await notificationApi.testSend('token-123', 'edition-1', {
      title: 'Test Notification',
      body: 'Testing preview',
      category: 'GENERAL',
    });
    expect(apiRequest).toHaveBeenCalledWith(
      '/admin/conferences/edition-1/notifications/test-send',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          title: 'Test Notification',
          body: 'Testing preview',
          category: 'GENERAL',
        }),
      })
    );
  });

  it('fetches programme session reminder settings and metrics', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ enabled: true, offsetMinutes: 5 });
    await notificationApi.getSessionReminderSettings('token-123', 'edition-1', 30);
    expect(apiRequest).toHaveBeenCalledWith(
      '/admin/conferences/edition-1/notifications/settings/session-reminders?periodDays=30',
      expect.objectContaining({ headers: { Authorization: 'Bearer token-123' } })
    );
  });

  it('updates programme session reminder enabled state with optional reason', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ previousValue: true, newValue: false });
    await notificationApi.updateSessionReminderSettings('token-123', 'edition-1', {
      enabled: false,
      reason: 'Maintenance pause',
    });
    expect(apiRequest).toHaveBeenCalledWith(
      '/admin/conferences/edition-1/notifications/settings/session-reminders',
      expect.objectContaining({
        method: 'PUT',
        headers: { Authorization: 'Bearer token-123' },
        body: JSON.stringify({ enabled: false, reason: 'Maintenance pause' }),
      })
    );
  });
});
