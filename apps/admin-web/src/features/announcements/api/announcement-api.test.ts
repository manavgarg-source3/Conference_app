import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '@/lib/api/client';
import { announcementApi } from './announcement-api';

vi.mock('@/lib/api/client', () => ({ apiRequest: vi.fn() }));

describe('announcementApi', () => {
  beforeEach(() => vi.clearAllMocks());

  it('encodes the conference scope and serializes directory filters', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ announcements: [] });
    await announcementApi.list('token', 'edition/id', { page: 2, limit: 10, q: 'budget', status: 'PUBLISHED' });
    expect(apiRequest).toHaveBeenCalledWith('/admin/conferences/edition%2Fid/announcements?page=2&limit=10&q=budget&status=PUBLISHED', expect.objectContaining({ headers: { Authorization: 'Bearer token' } }));
  });

  it('uses separate lifecycle actions and sends scheduled publication time', async () => {
    vi.mocked(apiRequest).mockResolvedValue({});
    await announcementApi.action('token', 'ed-1', 'a-1', 'schedule', { scheduledAt: '2027-01-02T00:00:00.000Z' });
    expect(apiRequest).toHaveBeenCalledWith('/admin/conferences/ed-1/announcements/a-1/schedule', expect.objectContaining({ method: 'POST', body: JSON.stringify({ scheduledAt: '2027-01-02T00:00:00.000Z' }) }));
  });

  it('uses an atomic endpoint when creating and immediately publishing', async () => {
    vi.mocked(apiRequest).mockResolvedValue({ id: 'announcement-1', status: 'PUBLISHED' });
    await announcementApi.createAndPublish('token', 'ed-1', {
      title: 'A notice', body: 'Notice body', priority: 'NORMAL', audiences: ['ALL_MEMBERS'], trackIds: [],
    });
    expect(apiRequest).toHaveBeenCalledWith('/admin/conferences/ed-1/announcements/publish', expect.objectContaining({ method: 'POST' }));
  });
});
