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
    phone: '+44 20 7946 0958',
    affiliation: 'Global Institute',
    designation: 'Senior Scientist',
    department: 'AI Lab',
    country: 'United Kingdom',
    city: 'London',
    gender: 'Female',
    participantCategory: 'RESEARCHER',
    categoryId: null,
    categoryColor: null,
    registrationType: 'PARTICIPANT',
    membershipStatus: 'ACTIVE',
    accountStatus: 'ACTIVE',
    activationStatus: 'ACTIVATED',
    invitationStatus: 'ACCEPTED',
    createdAt: '2026-02-15T10:30:00.000Z',
  },
  {
    participantId: 'user-2',
    membershipId: 'mem-2',
    registrationId: 'REG-2027-002',
    name: 'Bob Jones',
    email: 'bob.jones@student.edu',
    phone: null,
    affiliation: null,
    designation: null,
    department: null,
    country: null,
    city: null,
    gender: null,
    participantCategory: 'STUDENT',
    categoryId: null,
    categoryColor: null,
    registrationType: 'PARTICIPANT',
    membershipStatus: 'PENDING',
    accountStatus: 'PENDING',
    activationStatus: 'PENDING',
    invitationStatus: 'SENT',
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

    expect(screen.getByLabelText('Loading participants')).toBeInTheDocument();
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

    expect(screen.getByText('No participants registered yet')).toBeInTheDocument();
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
    const clearBtn = screen.getByRole('button', { name: 'Clear Filters' });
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

    const viewLink1 = screen.getByRole('link', { name: 'View Dr. Jane Smith' });
    const viewLink2 = screen.getByRole('link', { name: 'View Bob Jones' });
    expect(viewLink1).toHaveAttribute('href', '/dashboard/participants/mem-1');
    expect(viewLink2).toHaveAttribute('href', '/dashboard/participants/mem-2');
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

    const nameHeader = screen.getByRole('button', { name: /Participant/i });
    fireEvent.click(nameHeader);

    expect(handleSortChange).toHaveBeenCalledWith('name');
  });
});

