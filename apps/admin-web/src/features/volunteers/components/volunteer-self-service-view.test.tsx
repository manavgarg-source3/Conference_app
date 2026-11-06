import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { VolunteerSelfServiceView } from './volunteer-self-service-view';
import type { SelfVolunteerData } from '../api/volunteer-types';

const mockSelfData: SelfVolunteerData = {
  isVolunteer: true,
  profile: {
    id: 'vol-1',
    status: 'ACTIVE',
    skills: ['Registration'],
    languages: ['English'],
    preferredDutyAreas: ['Desk'],
    availabilityNotes: 'Mornings only',
  },
  teams: [
    {
      id: 't-1',
      name: 'Registration Support',
      code: 'REG',
      role: 'MEMBER',
      joinedAt: '2026-11-06T10:00:00Z',
    },
  ],
  assignments: [
    {
      id: 'assign-1',
      status: 'ASSIGNED',
      assignedAt: '2026-11-06T10:00:00Z',
      shift: {
        id: 'shift-1',
        dutyName: 'Badge Distribution',
        priority: 'NORMAL',
        startTime: '2027-01-12T09:00:00Z',
        endTime: '2027-01-12T12:00:00Z',
        timezone: 'UTC',
        locationDetails: 'Main Entrance Desk',
        venueName: 'Convention Center',
        roomName: 'Foyer',
      },
      attendance: null,
    },
  ],
};

describe('VolunteerSelfServiceView', () => {
  it('renders volunteer profile, teams, and shift assignment details', () => {
    const onRespond = vi.fn();
    render(<VolunteerSelfServiceView data={mockSelfData} timezone="UTC" onRespond={onRespond} />);

    expect(screen.getByText('ACTIVE')).toBeInTheDocument();
    expect(screen.getByText('Registration Support')).toBeInTheDocument();
    expect(screen.getByText('Badge Distribution')).toBeInTheDocument();
    expect(screen.getByText(/Main Entrance Desk/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Confirm/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Decline/i })).toBeInTheDocument();
  });

  it('triggers onRespond when confirming a shift', () => {
    const onRespond = vi.fn().mockResolvedValue(undefined);
    render(<VolunteerSelfServiceView data={mockSelfData} timezone="UTC" onRespond={onRespond} />);

    fireEvent.click(screen.getByRole('button', { name: /Confirm/i }));
    expect(onRespond).toHaveBeenCalledWith('assign-1', 'CONFIRMED');
  });

  it('opens decline modal and submits reason', () => {
    const onRespond = vi.fn().mockResolvedValue(undefined);
    render(<VolunteerSelfServiceView data={mockSelfData} timezone="UTC" onRespond={onRespond} />);

    fireEvent.click(screen.getByRole('button', { name: /Decline/i }));
    expect(screen.getByText('Decline Volunteer Shift')).toBeInTheDocument();

    const textarea = screen.getByPlaceholderText(/Schedule conflict/i);
    fireEvent.change(textarea, { target: { value: 'Exam on this morning' } });

    fireEvent.click(screen.getByRole('button', { name: 'Decline Shift' }));
    expect(onRespond).toHaveBeenCalledWith('assign-1', 'DECLINED', 'Exam on this morning');
  });

  it('renders not registered message when user is not a volunteer', () => {
    const onRespond = vi.fn();
    render(
      <VolunteerSelfServiceView
        data={{ isVolunteer: false, profile: null, teams: [], assignments: [] }}
        timezone="UTC"
        onRespond={onRespond}
      />,
    );
    expect(screen.getByText('You are not registered as a volunteer')).toBeInTheDocument();
  });
});

