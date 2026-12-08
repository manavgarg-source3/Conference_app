import { adminAnnouncementsApi } from '../../src/api/admin-announcements.api';
import { apiClient } from '../../src/services/api-client.service';
import type { AdminAnnouncementInput } from '../../src/types/announcement';

jest.mock('../../src/services/api-client.service', () => ({
  apiClient: { get: jest.fn(), post: jest.fn(), patch: jest.fn() },
}));

describe('adminAnnouncementsApi', () => {
  beforeEach(() => jest.clearAllMocks());

  it('uses edition-scoped listing with supported server filters and pagination', async () => {
    jest.mocked(apiClient.get).mockResolvedValue({ data: { data: { announcements: [], pagination: { page: 2, limit: 20, total: 0, totalPages: 0 }, metrics: { total: 0, draft: 0, scheduled: 0, published: 0, archived: 0, unreadRecipients: 0 } } } } as never);
    await adminAnnouncementsApi.list('edition/1', { page: 2, limit: 20, q: '  safety  ', status: 'PUBLISHED' });
    expect(apiClient.get).toHaveBeenCalledWith('/admin/conferences/edition%2F1/announcements', {
      params: { page: 2, limit: 20, q: 'safety', status: 'PUBLISHED' },
    });
  });

  it('preserves the backend create, schedule, lifecycle, and analytics contracts', async () => {
    jest.mocked(apiClient.post).mockResolvedValue({ data: { data: { id: 'notice-1' } } } as never);
    jest.mocked(apiClient.patch).mockResolvedValue({ data: { data: { id: 'notice-1' } } } as never);
    jest.mocked(apiClient.get).mockResolvedValue({ data: { data: { totalRecipients: 4, readCount: 3, unreadCount: 1, readPercentage: 75 } } } as never);
    const body: AdminAnnouncementInput = { title: 'Safety update', body: 'Use the east entrance.', priority: 'IMPORTANT', audiences: ['PARTICIPANTS'], trackIds: [] };

    await adminAnnouncementsApi.create('edition-1', body);
    expect(apiClient.post).toHaveBeenCalledWith('/admin/conferences/edition-1/announcements', body);
    await adminAnnouncementsApi.update('edition-1', 'notice-1', body);
    expect(apiClient.patch).toHaveBeenCalledWith('/admin/conferences/edition-1/announcements/notice-1', body);
    await adminAnnouncementsApi.schedule('edition-1', 'notice-1', '2027-01-02T10:00:00+05:30');
    expect(apiClient.post).toHaveBeenCalledWith('/admin/conferences/edition-1/announcements/notice-1/schedule', { scheduledAt: '2027-01-02T10:00:00+05:30' });
    await adminAnnouncementsApi.cancel('edition-1', 'notice-1');
    expect(apiClient.post).toHaveBeenCalledWith('/admin/conferences/edition-1/announcements/notice-1/cancel', {});
    await adminAnnouncementsApi.archive('edition-1', 'notice-1');
    expect(apiClient.post).toHaveBeenCalledWith('/admin/conferences/edition-1/announcements/notice-1/archive', {});
    await expect(adminAnnouncementsApi.analytics('edition-1', 'notice-1')).resolves.toMatchObject({ readPercentage: 75 });
  });
});
