import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TicketDetailPage from './page';
import { useSession } from '@/components/providers/session-provider';
import {
  useHelpdeskTicket,
  useHelpdeskStaff,
  useHelpdeskMutations,
} from '@/features/helpdesk/hooks/use-helpdesk-admin';
import type { AdminTicketDetail } from '@/features/helpdesk/schemas/helpdesk-types';

vi.mock('@/components/providers/session-provider', () => ({
  useSession: vi.fn(),
}));

vi.mock('@/features/helpdesk/hooks/use-helpdesk-admin', () => ({
  useHelpdeskTicket: vi.fn(),
  useHelpdeskStaff: vi.fn(),
  useHelpdeskMutations: vi.fn(),
}));

describe('TicketDetailPage', () => {
  const mockActiveConference = {
    id: 'conf-1',
    name: 'Innovation Conclave 2027',
    editionCode: 'IIIC-2027',
  };

  const mockTicket: AdminTicketDetail = {
    id: 'tick-100',
    ticketNumber: 'TICK-000100',
    subject: 'Cannot download receipt',
    description: 'I paid yesterday but received no invoice PDF.',
    category: 'PAYMENT_INVOICE',
    priority: 'HIGH',
    status: 'IN_PROGRESS',
    participant: {
      membershipId: 'part-1',
      name: 'Alice Cooper',
      email: 'alice@example.com',
      registrationId: 'REG-555',
      membershipType: 'PARTICIPANT',
      phone: '+123456789',
    },
    assignedTo: {
      membershipId: 'mem-staff-1',
      name: 'Bob Staff',
      email: 'bob@example.com',
    },
    session: null,
    attachments: [],
    messages: [
      {
        id: 'msg-1',
        senderMembershipId: 'mem-part-1',
        senderName: 'Alice Cooper',
        senderEmail: 'alice@example.com',
        message: 'I paid yesterday but received no invoice PDF.',
        isInternal: false,
        isParticipant: true,
        createdAt: '2027-01-02T10:00:00.000Z',
        attachments: [],
      },
      {
        id: 'msg-2',
        senderMembershipId: 'mem-staff-1',
        senderName: 'Bob Staff',
        senderEmail: 'bob@example.com',
        message: 'Internal note: verified invoice generation service was degraded.',
        isInternal: true,
        isParticipant: false,
        createdAt: '2027-01-02T10:15:00.000Z',
        attachments: [],
      },
      {
        id: 'msg-3',
        senderMembershipId: 'mem-staff-1',
        senderName: 'Bob Staff',
        senderEmail: 'bob@example.com',
        message: 'Hi Alice, we have re-generated your receipt and sent it to your email.',
        isInternal: false,
        isParticipant: false,
        createdAt: '2027-01-02T10:30:00.000Z',
        attachments: [],
      },
    ],
    history: [],
    createdAt: '2027-01-02T10:00:00.000Z',
    updatedAt: '2027-01-02T10:30:00.000Z',
    closedAt: null,
    resolvedAt: null,
  };

  const mockStaff = [
    { membershipId: 'mem-staff-1', userId: 'usr-staff-1', name: 'Bob Staff', email: 'bob@example.com', roles: ['Support'] },
    { membershipId: 'mem-staff-2', userId: 'usr-staff-2', name: 'Carol Agent', email: 'carol@example.com', roles: ['Admin'] },
  ];

  const mockMutations = {
    updateTicket: { mutateAsync: vi.fn() },
    assignTicket: { mutateAsync: vi.fn() },
    replyToParticipant: { mutateAsync: vi.fn() },
    addInternalNote: { mutateAsync: vi.fn() },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useHelpdeskMutations).mockReturnValue(mockMutations as unknown as ReturnType<typeof useHelpdeskMutations>);
    vi.mocked(useHelpdeskStaff).mockReturnValue({ data: mockStaff, isLoading: false } as unknown as ReturnType<typeof useHelpdeskStaff>);
  });

  it('renders access restricted when user lacks permission', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference: mockActiveConference,
      hasPermission: () => false,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useHelpdeskTicket).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useHelpdeskTicket>);

    render(<TicketDetailPage params={{ ticketId: 'tick-100' }} />);

    expect(screen.getByTestId('helpdesk-unauthorized')).toBeInTheDocument();
  });

  it('renders error state when ticket is not found', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference: mockActiveConference,
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useHelpdeskTicket).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('Support ticket not found'),
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useHelpdeskTicket>);

    render(<TicketDetailPage params={{ ticketId: 'tick-100' }} />);

    expect(screen.getByText('Ticket Not Found')).toBeInTheDocument();
  });

  it('renders ticket details, messages, and internal staff note badge correctly', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference: mockActiveConference,
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useHelpdeskTicket).mockReturnValue({
      data: mockTicket,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useHelpdeskTicket>);

    render(<TicketDetailPage params={{ ticketId: 'tick-100' }} />);

    expect(screen.getByText('TICK-000100')).toBeInTheDocument();
    expect(screen.getByText('Cannot download receipt')).toBeInTheDocument();
    expect(screen.getAllByText('Alice Cooper').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('alice@example.com')).toBeInTheDocument();

    // Verify messages
    expect(screen.getByText('I paid yesterday but received no invoice PDF.')).toBeInTheDocument();
    expect(screen.getByText('Internal note: verified invoice generation service was degraded.')).toBeInTheDocument();
    expect(screen.getByText('🔒 INTERNAL STAFF NOTE')).toBeInTheDocument();
    expect(screen.getByText('Hi Alice, we have re-generated your receipt and sent it to your email.')).toBeInTheDocument();
  });

  it('submits a public reply to participant', async () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference: mockActiveConference,
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useHelpdeskTicket).mockReturnValue({
      data: mockTicket,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useHelpdeskTicket>);

    mockMutations.replyToParticipant.mutateAsync.mockResolvedValue({});

    render(<TicketDetailPage params={{ ticketId: 'tick-100' }} />);

    const textarea = screen.getByPlaceholderText('Type your response to the participant...');
    fireEvent.change(textarea, { target: { value: 'Everything is resolved now.' } });

    const replyButton = screen.getByRole('button', { name: 'Send Reply' });
    fireEvent.click(replyButton);

    await waitFor(() => {
      expect(mockMutations.replyToParticipant.mutateAsync).toHaveBeenCalledWith({
        id: 'tick-100',
        message: 'Everything is resolved now.',
      });
    });
  });

  it('submits an internal note', async () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference: mockActiveConference,
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useHelpdeskTicket).mockReturnValue({
      data: mockTicket,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useHelpdeskTicket>);

    mockMutations.addInternalNote.mutateAsync.mockResolvedValue({});

    render(<TicketDetailPage params={{ ticketId: 'tick-100' }} />);

    const noteTextarea = screen.getByPlaceholderText('Staff operational notes, internal diagnostics...');
    fireEvent.change(noteTextarea, { target: { value: 'Checked logs, user email was bounced.' } });

    const addNoteButton = screen.getByRole('button', { name: /Save Internal Note/i });
    fireEvent.click(addNoteButton);

    await waitFor(() => {
      expect(mockMutations.addInternalNote.mutateAsync).toHaveBeenCalledWith({
        id: 'tick-100',
        message: 'Checked logs, user email was bounced.',
      });
    });
  });
});
