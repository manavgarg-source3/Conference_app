import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '@/lib/api/client';
import { helpdeskAdminApi } from './helpdesk-api';

vi.mock('@/lib/api/client', () => ({ apiRequest: vi.fn() }));

describe('helpdeskAdminApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches metrics with authorization header', async () => {
    vi.mocked(apiRequest).mockResolvedValue({
      metrics: {
        totalTickets: 12,
        openTickets: 5,
        awaitingSupportTickets: 3,
        awaitingParticipantTickets: 2,
        resolvedTickets: 2,
        closedTickets: 0,
        highPriorityTickets: 1,
      },
    });

    const result = await helpdeskAdminApi.getMetrics('token-123', 'conf-1');
    expect(apiRequest).toHaveBeenCalledWith(
      '/admin/conferences/conf-1/helpdesk/metrics',
      expect.objectContaining({
        headers: { Authorization: 'Bearer token-123' },
      })
    );
    expect(result.totalTickets).toBe(12);
  });

  it('serializes list query parameters correctly', async () => {
    vi.mocked(apiRequest).mockResolvedValue({
      tickets: [],
      pagination: { total: 0, page: 1, limit: 10, totalPages: 0 },
    });

    await helpdeskAdminApi.listTickets('token-123', 'conf-1', {
      page: 2,
      limit: 10,
      search: 'login',
      status: 'OPEN',
      priority: 'HIGH',
    });

    expect(apiRequest).toHaveBeenCalledWith(
      '/admin/conferences/conf-1/helpdesk/tickets?page=2&limit=10&search=login&status=OPEN&priority=HIGH',
      expect.objectContaining({
        headers: { Authorization: 'Bearer token-123' },
      })
    );
  });

  it('fetches single ticket detail', async () => {
    vi.mocked(apiRequest).mockResolvedValue({
      ticket: { id: 'tick-1', subject: 'Issue' },
    });

    const result = await helpdeskAdminApi.getTicket('token-123', 'conf-1', 'tick-1');
    expect(apiRequest).toHaveBeenCalledWith(
      '/admin/conferences/conf-1/helpdesk/tickets/tick-1',
      expect.objectContaining({
        headers: { Authorization: 'Bearer token-123' },
      })
    );
    expect(result.id).toBe('tick-1');
  });

  it('updates ticket status and priority', async () => {
    vi.mocked(apiRequest).mockResolvedValue({
      ticket: { id: 'tick-1', status: 'IN_PROGRESS' },
    });

    await helpdeskAdminApi.updateTicket('token-123', 'conf-1', 'tick-1', {
      status: 'IN_PROGRESS',
      priority: 'URGENT',
    });

    expect(apiRequest).toHaveBeenCalledWith(
      '/admin/conferences/conf-1/helpdesk/tickets/tick-1',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ status: 'IN_PROGRESS', priority: 'URGENT' }),
      })
    );
  });

  it('assigns ticket to staff member', async () => {
    vi.mocked(apiRequest).mockResolvedValue({
      ticket: { id: 'tick-1', assignedToMembershipId: 'mem-staff-1' },
    });

    await helpdeskAdminApi.assignTicket('token-123', 'conf-1', 'tick-1', 'mem-staff-1');

    expect(apiRequest).toHaveBeenCalledWith(
      '/admin/conferences/conf-1/helpdesk/tickets/tick-1/assign',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ assignedToMembershipId: 'mem-staff-1' }),
      })
    );
  });

  it('posts public reply to participant', async () => {
    vi.mocked(apiRequest).mockResolvedValue({
      message: { id: 'msg-1', content: 'We are investigating.' },
    });

    await helpdeskAdminApi.replyToParticipant('token-123', 'conf-1', 'tick-1', 'We are investigating.');

    expect(apiRequest).toHaveBeenCalledWith(
      '/admin/conferences/conf-1/helpdesk/tickets/tick-1/messages',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ message: 'We are investigating.' }),
      })
    );
  });

  it('posts internal staff note', async () => {
    vi.mocked(apiRequest).mockResolvedValue({
      note: { id: 'msg-2', content: 'Checked DB; needs tier 2.', isInternal: true },
    });

    await helpdeskAdminApi.addInternalNote('token-123', 'conf-1', 'tick-1', 'Checked DB; needs tier 2.');

    expect(apiRequest).toHaveBeenCalledWith(
      '/admin/conferences/conf-1/helpdesk/tickets/tick-1/notes',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ message: 'Checked DB; needs tier 2.' }),
      })
    );
  });

  it('lists eligible staff members', async () => {
    vi.mocked(apiRequest).mockResolvedValue({
      staff: [{ membershipId: 'mem-1', userId: 'usr-1', name: 'Support Agent', email: 'agent@example.com', roles: ['SUPPORT'] }],
    });

    const result = await helpdeskAdminApi.listStaff('token-123', 'conf-1');

    expect(apiRequest).toHaveBeenCalledWith(
      '/admin/conferences/conf-1/helpdesk/staff',
      expect.objectContaining({
        headers: { Authorization: 'Bearer token-123' },
      })
    );
    expect(result).toHaveLength(1);
  });
});
