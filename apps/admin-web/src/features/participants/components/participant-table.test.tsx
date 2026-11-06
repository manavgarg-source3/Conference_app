import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ParticipantTable } from './participant-table';
import type { ParticipantDirectoryRecord } from '../api/participant-types';

const sampleParticipants: ParticipantDirectoryRecord[] = [
  {
    participantId: 'user-1',
    membershipId: 'mem-1',
    registrationId: 'REG-2027-001',
    name: 'Dr. Jane Smith',
    email: 'jane.smith@university.org',
    affiliation: 'Global Institute',
    designation: 'Senior Scientist',
    department: 'AI Lab',
    country: 'United Kingdom',
    participantCategory: 'RESEARCHER',
    membershipStatus: 'ACTIVE',
    accountStatus: 'ACTIVE',
    activationStatus: 'ACTIVATED',
    createdAt: '2026-02-15T10:30:00.000Z',
  },
  {
    participantId: 'user-2',
    membershipId: 'mem-2',
    registrationId: 'REG-2027-002',
    name: 'Bob Jones',
    email: 'bob.jones@student.edu',
    affiliation: null,
    designation: null,
    department: null,
    country: null,
    participantCategory: 'STUDENT',
    membershipStatus: 'PENDING',
    accountStatus: 'PENDING',
    activationStatus: 'PENDING',
    createdAt: '2026-02-20T14:15:00.000Z',
  },
];

describe('ParticipantTable', () => {
  it('renders loading indicator when isLoading is true', () => {
    render(
      <ParticipantTable
        participants={[]}
        isLoading={true}
        isError={false}
        hasFilters={false}
      />,
    );

    expect(screen.getByText('Loading participants…')).toBeInTheDocument();
  });

  it('renders error state with retry button when isError is true', () => {
    const handleRetry = vi.fn();

    render(
      <ParticipantTable
        participants={[]}
        isLoading={false}
        isError={true}
        errorMessage="Custom connection failure"
        hasFilters={false}
        onRetry={handleRetry}
      />,
    );

    expect(screen.getByText('Failed to load participants')).toBeInTheDocument();
    expect(screen.getByText('Custom connection failure')).toBeInTheDocument();

    const retryBtn = screen.getByRole('button', { name: 'Try Again' });
    fireEvent.click(retryBtn);
    expect(handleRetry).toHaveBeenCalledTimes(1);
  });

  it('renders clean empty state when there are no participants and no filters', () => {
    render(
      <ParticipantTable
        participants={[]}
        isLoading={false}
        isError={false}
        hasFilters={false}
      />,
    );

    expect(screen.getByText('No participants registered')).toBeInTheDocument();
  });

  it('renders filtered empty state with clear filters button when filters are active', () => {
    const handleClear = vi.fn();

    render(
      <ParticipantTable
        participants={[]}
        isLoading={false}
        isError={false}
        hasFilters={true}
        onClearFilters={handleClear}
      />,
    );

    expect(screen.getByText('No matching participants found')).toBeInTheDocument();
    const clearBtn = screen.getByRole('button', { name: 'Clear filters' });
    fireEvent.click(clearBtn);
    expect(handleClear).toHaveBeenCalledTimes(1);
  });

  it('renders participant rows with status badges and detail links', () => {
    render(
      <ParticipantTable
        participants={sampleParticipants}
        isLoading={false}
        isError={false}
        hasFilters={false}
      />,
    );

    expect(screen.getByText('Dr. Jane Smith')).toBeInTheDocument();
    expect(screen.getByText('jane.smith@university.org')).toBeInTheDocument();
    expect(screen.getByText('REG-2027-001')).toBeInTheDocument();
    expect(screen.getByText('RESEARCHER')).toBeInTheDocument();

    expect(screen.getByText('Bob Jones')).toBeInTheDocument();
    expect(screen.getByText('REG-2027-002')).toBeInTheDocument();
    expect(screen.getByText('STUDENT')).toBeInTheDocument();

    const viewLinks = screen.getAllByRole('link', { name: /View details for/i });
    expect(viewLinks).toHaveLength(2);
    expect(viewLinks[0]).toHaveAttribute('href', '/dashboard/participants/mem-1');
    expect(viewLinks[1]).toHaveAttribute('href', '/dashboard/participants/mem-2');
  });

  it('triggers onSortChange when column header is clicked', () => {
    const handleSortChange = vi.fn();

    render(
      <ParticipantTable
        participants={sampleParticipants}
        isLoading={false}
        isError={false}
        hasFilters={false}
        sortBy="createdAt"
        sortOrder="desc"
        onSortChange={handleSortChange}
      />,
    );

    const nameHeader = screen.getByRole('columnheader', { name: /Participant/i });
    fireEvent.click(nameHeader);

    expect(handleSortChange).toHaveBeenCalledWith('name');
  });
});

