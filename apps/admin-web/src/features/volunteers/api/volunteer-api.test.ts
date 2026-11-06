import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '@/lib/api/client';
import { volunteerApi } from './volunteer-api';

vi.mock('@/lib/api/client', () => ({
  apiRequest: vi.fn(),
}));

describe('volunteerApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls dashboard endpoint with authorization headers', async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({ totalVolunteers: 5 });
    const result = await volunteerApi.dashboard('test-token', 'edition-123');
    expect(apiRequest).toHaveBeenCalledWith('/admin/conferences/edition-123/volunteers/dashboard', {
      headers: { Authorization: 'Bearer test-token' },
    });
    expect(result).toEqual({ totalVolunteers: 5 });
  });

  it('calls listVolunteers with query parameters', async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({ items: [], pagination: { total: 0 } });
    await volunteerApi.listVolunteers('test-token', 'edition-123', { q: 'Alice', status: 'ACTIVE' });
    expect(apiRequest).toHaveBeenCalledWith('/admin/conferences/edition-123/volunteers/directory?q=Alice&status=ACTIVE', {
      headers: { Authorization: 'Bearer test-token' },
    });
  });

  it('calls createVolunteerProfile with POST method and payload', async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({ id: 'vol-1' });
    const payload = { membershipId: 'mem-1', skills: ['First Aid'] };
    const result = await volunteerApi.createVolunteerProfile('test-token', 'edition-123', payload);
    expect(apiRequest).toHaveBeenCalledWith('/admin/conferences/edition-123/volunteers/profiles', {
      method: 'POST',
      headers: { Authorization: 'Bearer test-token' },
      body: JSON.stringify(payload),
    });
    expect(result).toEqual({ id: 'vol-1' });
  });

  it('calls createTeam and createDuty endpoints', async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({ id: 'team-1' });
    await volunteerApi.createTeam('test-token', 'edition-123', { name: 'Reg Team', code: 'REG' });
    expect(apiRequest).toHaveBeenCalledWith('/admin/conferences/edition-123/volunteers/teams', expect.objectContaining({
      method: 'POST',
    }));

    vi.mocked(apiRequest).mockResolvedValueOnce({ id: 'duty-1' });
    await volunteerApi.createDuty('test-token', 'edition-123', { name: 'QR Scan', code: 'QR' });
    expect(apiRequest).toHaveBeenCalledWith('/admin/conferences/edition-123/volunteers/duties', expect.objectContaining({
      method: 'POST',
    }));
  });

  it('calls self-service and respondToAssignment endpoints', async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({ isVolunteer: true });
    await volunteerApi.getSelfVolunteerData('test-token', 'edition-123');
    expect(apiRequest).toHaveBeenCalledWith('/conferences/edition-123/me/volunteer', {
      headers: { Authorization: 'Bearer test-token' },
    });

    vi.mocked(apiRequest).mockResolvedValueOnce({ status: 'CONFIRMED' });
    await volunteerApi.respondToAssignment('test-token', 'edition-123', 'assign-1', { status: 'CONFIRMED' });
    expect(apiRequest).toHaveBeenCalledWith('/conferences/edition-123/me/volunteer/assignments/assign-1/respond', {
      method: 'POST',
      headers: { Authorization: 'Bearer test-token' },
      body: JSON.stringify({ status: 'CONFIRMED' }),
    });
  });

  it('calls check-in and check-out endpoints', async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({ status: 'PRESENT' });
    await volunteerApi.checkInVolunteer('test-token', 'edition-123', 'shift-1', 'assign-1', { checkInMethod: 'MANUAL' });
    expect(apiRequest).toHaveBeenCalledWith('/admin/conferences/edition-123/volunteers/shifts/shift-1/assignments/assign-1/check-in', {
      method: 'POST',
      headers: { Authorization: 'Bearer test-token' },
      body: JSON.stringify({ checkInMethod: 'MANUAL' }),
    });

    vi.mocked(apiRequest).mockResolvedValueOnce({ status: 'PRESENT', checkOutTime: '2026-11-06T12:00:00Z' });
    await volunteerApi.checkOutVolunteer('test-token', 'edition-123', 'shift-1', 'assign-1');
    expect(apiRequest).toHaveBeenCalledWith('/admin/conferences/edition-123/volunteers/shifts/shift-1/assignments/assign-1/check-out', {
      method: 'POST',
      headers: { Authorization: 'Bearer test-token' },
    });
  });
});

