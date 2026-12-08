import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { TicketDetailScreen } from '../../src/screens/helpdesk/TicketDetailScreen';
import * as HelpdeskHookModule from '../../src/features/helpdesk/hooks/useHelpdesk';
import type { SupportTicketDetail } from '../../src/types/helpdesk';

jest.mock('../../src/features/auth/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u-1', name: 'John Doe', email: 'john@example.com' },
  }),
}));

const mockDetail: SupportTicketDetail = {
  id: 'ticket-1',
  ticketNumber: 'TICK-ABC-1234',
  subject: 'Wi-Fi not connecting in Hall 2',
  description: 'Network password was rejected on my phone.',
  category: 'TECHNICAL_PROBLEM',
  priority: 'HIGH',
  status: 'OPEN',
  createdAt: '2026-11-23T08:00:00.000Z',
  updatedAt: '2026-11-23T08:00:00.000Z',
  attachments: [],
  messages: [
    {
      id: 'msg-1',
      message: 'Network password was rejected on my phone.',
      createdAt: '2026-11-23T08:00:00.000Z',
      isSupport: false,
      senderName: 'John Doe',
      attachments: [],
    },
    {
      id: 'msg-2',
      message: 'Please try connecting to the IGNOU-Guest SSID with the access code provided.',
      createdAt: '2026-11-23T08:15:00.000Z',
      isSupport: true,
      senderName: 'Helpdesk Tech',
      attachments: [],
    },
  ],
};

describe('TicketDetailScreen', () => {
  const mockNavigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as any;

  const mockRoute = {
    params: {
      conferenceEditionId: 'ed-1',
      ticketId: 'ticket-1',
      ticketNumber: 'TICK-ABC-1234',
    },
  } as any;

  const mockReplyMutateAsync = jest.fn();
  const mockCloseMutateAsync = jest.fn();
  const mockReopenMutateAsync = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(HelpdeskHookModule, 'useTicketDetail').mockReturnValue({
      data: mockDetail,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    } as any);

    jest.spyOn(HelpdeskHookModule, 'useReplyTicket').mockReturnValue({
      mutateAsync: mockReplyMutateAsync,
      isPending: false,
    } as any);

    jest.spyOn(HelpdeskHookModule, 'useCloseTicket').mockReturnValue({
      mutateAsync: mockCloseMutateAsync,
      isPending: false,
    } as any);

    jest.spyOn(HelpdeskHookModule, 'useReopenTicket').mockReturnValue({
      mutateAsync: mockReopenMutateAsync,
      isPending: false,
    } as any);
  });

  it('renders ticket header, metadata badges, and conversation history', () => {
    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <TicketDetailScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const jsonStr = JSON.stringify(renderer!.toJSON());

    expect(jsonStr).toContain('TICK-ABC-1234');
    expect(jsonStr).toContain('Wi-Fi not connecting in Hall 2');
    expect(jsonStr).toContain('Please try connecting to the IGNOU-Guest SSID');
    expect(jsonStr).toContain('Helpdesk Tech (Support)');
    expect(jsonStr).toContain('Close Ticket');
  });

  it('sends a reply to the ticket', async () => {
    mockReplyMutateAsync.mockResolvedValueOnce({
      id: 'msg-3',
      message: 'Worked, thank you!',
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <TicketDetailScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;
    const replyInput = root.findByProps({ placeholder: 'Type your reply here...' });

    ReactTestRenderer.act(() => {
      replyInput.props.onChangeText('Worked, thank you!');
    });

    const sendBtn = root.findByProps({ accessibilityLabel: 'Send reply' });

    await ReactTestRenderer.act(async () => {
      await sendBtn.props.onPress();
    });

    expect(mockReplyMutateAsync).toHaveBeenCalledWith({
      message: 'Worked, thank you!',
    });
  });

  it('displays closed notice when ticket status is CLOSED', () => {
    jest.spyOn(HelpdeskHookModule, 'useTicketDetail').mockReturnValue({
      data: { ...mockDetail, status: 'CLOSED' },
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    } as any);

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <TicketDetailScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const jsonStr = JSON.stringify(renderer!.toJSON());

    expect(jsonStr).toContain('This ticket has been marked closed');
    expect(jsonStr).toContain('Reopen Ticket');
  });
});
