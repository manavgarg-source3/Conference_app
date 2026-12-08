import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { HelpdeskDashboardScreen } from '../../src/screens/helpdesk/HelpdeskDashboardScreen';
import * as HelpdeskHookModule from '../../src/features/helpdesk/hooks/useHelpdesk';
import { TicketCard } from '../../src/features/helpdesk/components/TicketCard';
import type { TicketListResponse } from '../../src/types/helpdesk';

jest.mock('../../src/components/OfflineBanner', () => ({
  OfflineBanner: () => null,
}));

jest.mock('../../src/features/auth/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u-1', name: 'John Doe', email: 'john@example.com' },
  }),
}));

const mockTicketsResponse: TicketListResponse = {
  tickets: [
    {
      id: 'ticket-1',
      ticketNumber: 'TICK-ABC-1234',
      subject: 'Wi-Fi not connecting in Hall 2',
      description: 'Network password was rejected on my phone.',
      category: 'TECHNICAL_PROBLEM',
      priority: 'HIGH',
      status: 'OPEN',
      createdAt: '2026-11-23T08:00:00.000Z',
      updatedAt: '2026-11-23T08:00:00.000Z',
      messageCount: 1,
      attachmentCount: 0,
      latestResponse: null,
    },
    {
      id: 'ticket-2',
      ticketNumber: 'TICK-DEF-5678',
      subject: 'Certificate download link error',
      description: 'The certificate page shows 404.',
      category: 'CERTIFICATE',
      priority: 'NORMAL',
      status: 'RESOLVED',
      createdAt: '2026-11-22T10:00:00.000Z',
      updatedAt: '2026-11-22T14:00:00.000Z',
      resolvedAt: '2026-11-22T14:00:00.000Z',
      messageCount: 3,
      attachmentCount: 1,
      latestResponse: {
        message: 'Your certificate link has been re-generated.',
        createdAt: '2026-11-22T14:00:00.000Z',
        isSupport: true,
        senderName: 'Support Agent',
      },
    },
  ],
  pagination: {
    page: 1,
    limit: 20,
    total: 2,
    totalPages: 1,
  },
};

describe('HelpdeskDashboardScreen', () => {
  const mockNavigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as any;

  const mockRoute = {
    params: {
      conferenceEditionId: 'ed-1',
    },
  } as any;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(HelpdeskHookModule, 'useHelpdeskOfflineSync').mockReturnValue({ sync: jest.fn() });
  });

  it('renders support header, new ticket CTA, and ticket cards', () => {
    jest.spyOn(HelpdeskHookModule, 'useHelpdeskTickets').mockReturnValue({
      data: mockTicketsResponse,
      isLoading: false,
      isRefetching: false,
      refetch: jest.fn(),
      error: null,
    } as any);

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <HelpdeskDashboardScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer.root;
    expect(root.findByProps({ title: 'Help & Support' })).toBeDefined();
    expect(root.findByProps({ title: '+ New Support Ticket' })).toBeDefined();

    const cards = root.findAllByType(TicketCard);
    expect(cards).toHaveLength(2);
    expect(cards[0].props.ticket.ticketNumber).toBe('TICK-ABC-1234');
    expect(cards[1].props.ticket.ticketNumber).toBe('TICK-DEF-5678');
  });

  it('navigates to CreateTicket screen when CTA is pressed', () => {
    jest.spyOn(HelpdeskHookModule, 'useHelpdeskTickets').mockReturnValue({
      data: mockTicketsResponse,
      isLoading: false,
      isRefetching: false,
      refetch: jest.fn(),
      error: null,
    } as any);

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <HelpdeskDashboardScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer.root;
    const ctaButton = root.findByProps({ title: '+ New Support Ticket' });

    ReactTestRenderer.act(() => {
      ctaButton.props.onPress();
    });

    expect(mockNavigation.navigate).toHaveBeenCalledWith('CreateTicket', {
      conferenceEditionId: 'ed-1',
    });
  });

  it('displays empty state when no support tickets exist', () => {
    jest.spyOn(HelpdeskHookModule, 'useHelpdeskTickets').mockReturnValue({
      data: { tickets: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } },
      isLoading: false,
      isRefetching: false,
      refetch: jest.fn(),
      error: null,
    } as any);

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <HelpdeskDashboardScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer.root;
    expect(root.findByProps({ children: 'No Support Tickets' })).toBeDefined();
    expect(root.findByProps({ title: 'Create Your First Ticket' })).toBeDefined();
  });
});
