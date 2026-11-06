import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { VolunteerTable } from './volunteer-table';
import type { VolunteerProfile } from '../api/volunteer-types';

const mockVolunteers: VolunteerProfile[] = [
  {
    id: 'vol-1',
    membershipId: 'mem-1',
    conferenceEditionId: 'ed-1',
    status: 'ACTIVE',
    skills: ['Registration', 'Customer Service'],
    languages: ['English'],
    preferredDutyAreas: ['Desk'],
    createdAt: '2026-11-06T10:00:00Z',
    updatedAt: '2026-11-06T10:00:00Z',
    membership: {
      id: 'mem-1',
      registrationId: 'REG-101',
      user: { id: 'u-1', name: 'Alice Smith', email: 'alice@example.com' },
    },
    teamMemberships: [
      {
        id: 'tm-1',
        role: 'LEAD',
        isActive: true,
        joinedAt: '2026-11-06T10:00:00Z',
        team: { id: 't-1', name: 'Registration Team', code: 'REG' },
      },
    ],
    _count: { shiftAssignments: 2 },
  },
];

describe('VolunteerTable', () => {
  it('renders volunteer rows with name, registration, skills, and teams', () => {
    render(<VolunteerTable volunteers={mockVolunteers} />);
    expect(screen.getByText('Alice Smith')).toBeInTheDocument();
    expect(screen.getByText('alice@example.com')).toBeInTheDocument();
    expect(screen.getByText('REG-101')).toBeInTheDocument();
    expect(screen.getByText('ACTIVE')).toBeInTheDocument();
    expect(screen.getAllByText('Registration').length).toBeGreaterThan(0);
    expect(screen.getByText('Registration Team')).toBeInTheDocument();
    expect(screen.getByText('2 active')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View Profile' })).toHaveAttribute(
      'href',
      '/dashboard/volunteers/vol-1',
    );
  });

  it('renders loading state when loading is true', () => {
    render(<VolunteerTable volunteers={[]} loading />);
    expect(screen.getByText('Loading volunteers directory...')).toBeInTheDocument();
  });

  it('renders empty state when no volunteers are found', () => {
    render(<VolunteerTable volunteers={[]} />);
    expect(screen.getByText('No volunteers found')).toBeInTheDocument();
  });
});

