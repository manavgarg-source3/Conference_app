import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import HelpdeskDashboardPage from './page';
import { useSession } from '@/components/providers/session-provider';
import { useHelpdeskMetrics, useHelpdeskTickets } from '@/features/helpdesk/hooks/use-helpdesk-admin';

vi.mock('@/components/providers/session-provider', () => ({
  useSession: vi.fn(),
}));

vi.mock('@/features/helpdesk/hooks/use-helpdesk-admin', () => ({
  useHelpdeskMetrics: vi.fn(),
  useHelpdeskTickets: vi.fn(),
}));

describe('HelpdeskDashboardPage', () => {
  const mockActiveConference = {
    id: 'conf-edition-1',
    name: 'Innovation Conclave 2027',
    editionCode: 'IIIC-2027',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders access restricted when user lacks helpdesk permission', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference: mockActiveConference,
      hasPermission: () => false,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useHelpdeskMetrics).mockReturnValue({
      data: undefined,
      isLoading: false,
    } as unknown as ReturnType<typeof useHelpdeskMetrics>);

    vi.mocked(useHelpdeskTickets).mockReturnValue({
      data: undefined,
      isLoading: false,
    } as unknown as ReturnType<typeof useHelpdeskTickets>);

    render(<HelpdeskDashboardPage />);

    expect(screen.getByTestId('helpdesk-unauthorized')).toBeInTheDocument();
    expect(screen.getByText('Access restricted')).toBeInTheDocument();
  });

  it('renders prompt when no active conference is selected', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference: null,
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useHelpdeskMetrics).mockReturnValue({
      data: undefined,
      isLoading: false,
    } as unknown as ReturnType<typeof useHelpdeskMetrics>);

    vi.mocked(useHelpdeskTickets).mockReturnValue({
      data: undefined,
      isLoading: false,
    } as unknown as ReturnType<typeof useHelpdeskTickets>);

    render(<HelpdeskDashboardPage />);

    expect(screen.getByText('No active conference selected')).toBeInTheDocument();
  });

  it('renders metrics cards and ticket table when authorized', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference: mockActiveConference,
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useHelpdeskMetrics).mockReturnValue({
      data: {
        totalTickets: 10,
        openTickets: 4,
        awaitingSupportTickets: 3,
        awaitingParticipantTickets: 1,
        resolvedTickets: 2,
        highPriorityTickets: 1,
      },
      isLoading: false,
    } as unknown as ReturnType<typeof useHelpdeskMetrics>);

    vi.mocked(useHelpdeskTickets).mockReturnValue({
      data: {
        tickets: [
          {
            id: 'tick-1',
            ticketNumber: 'TICK-000001',
            subject: 'Badge collection question',
            category: 'REGISTRATION',
            priority: 'NORMAL',
            status: 'OPEN',
            participant: {
              id: 'part-1',
              name: 'Dr. Jane Smith',
              email: 'jane@example.com',
              registrationNumber: 'REG-001',
            },
            assignedTo: null,
            totalMessages: 2,
            createdAt: '2027-01-01T10:00:00.000Z',
            updatedAt: '2027-01-01T11:00:00.000Z',
          },
        ],
        pagination: {
          total: 1,
          page: 1,
          limit: 20,
          totalPages: 1,
        },
      },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useHelpdeskTickets>);

    render(<HelpdeskDashboardPage />);

    expect(screen.getByText('Helpdesk & Support')).toBeInTheDocument();
    expect(screen.getByText('Open Tickets')).toBeInTheDocument();
    expect(screen.getByText('TICK-000001')).toBeInTheDocument();
    expect(screen.getByText('Badge collection question')).toBeInTheDocument();
    expect(screen.getByText('Dr. Jane Smith')).toBeInTheDocument();
  });
});
