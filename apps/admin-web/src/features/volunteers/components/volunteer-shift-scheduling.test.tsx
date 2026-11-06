import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { VolunteerShiftScheduling } from './volunteer-shift-scheduling';
import type { VolunteerDuty, VolunteerProfile, VolunteerShift } from '../api/volunteer-types';

const mockDuties: VolunteerDuty[] = [
  {
    id: 'duty-1',
    name: 'Registration Desk Operator',
    code: 'REG-DESK',
    description: 'Assist with badging',
    priority: 'HIGH',
    requiredVolunteerCount: 2,
    requiredSkills: ['Registration'],
    isActive: true,
    _count: { shifts: 1 },
  },
];

const mockVolunteers: VolunteerProfile[] = [
  {
    id: 'vol-1',
    membershipId: 'mem-1',
    conferenceEditionId: 'ed-1',
    status: 'ACTIVE',
    skills: ['Registration'],
    languages: ['English'],
    preferredDutyAreas: ['Desk'],
    createdAt: '2026-11-06T10:00:00Z',
    updatedAt: '2026-11-06T10:00:00Z',
    membership: {
      id: 'mem-1',
      registrationId: 'REG-101',
      user: { id: 'u-1', name: 'Alice Smith', email: 'alice@example.com' },
    },
    teamMemberships: [],
    _count: { shiftAssignments: 0 },
  },
];

const mockShifts: VolunteerShift[] = [
  {
    id: 'shift-1',
    dutyId: 'duty-1',
    startTime: '2026-11-06T09:00:00Z',
    endTime: '2026-11-06T13:00:00Z',
    timezone: 'UTC',
    requiredVolunteerCount: 1,
    status: 'SCHEDULED',
    locationDetails: 'Main Lobby',
    duty: mockDuties[0],
    assignments: [
      {
        id: 'asg-1',
        shiftId: 'shift-1',
        volunteerProfileId: 'vol-2',
        status: 'CONFIRMED',
        assignedAt: '2026-11-06T10:00:00Z',
        isCapacityOverride: false,
        volunteer: {
          id: 'vol-2',
          status: 'ACTIVE',
          membership: {
            id: 'mem-2',
            registrationId: 'REG-102',
            user: { id: 'u-2', name: 'Bob Jones', email: 'bob@example.com' },
          },
        },
      },
    ],
  },
];

describe('VolunteerShiftScheduling', () => {
  it('renders shifts and assigned volunteers', () => {
    render(
      <VolunteerShiftScheduling
        shifts={mockShifts}
        duties={mockDuties}
        volunteers={mockVolunteers}
        timezone="UTC"
        canManage={true}
        onCreateShift={vi.fn()}
        onAssignVolunteer={vi.fn()}
        onCancelAssignment={vi.fn()}
      />,
    );

    expect(screen.getByText('Registration Desk Operator')).toBeInTheDocument();
    expect(screen.getByText(/Main Lobby/)).toBeInTheDocument();
    expect(screen.getByText('Bob Jones')).toBeInTheDocument();
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument();
  });

  it('allows scheduling a new shift', async () => {
    const handleCreateShift = vi.fn().mockResolvedValue(undefined);
    render(
      <VolunteerShiftScheduling
        shifts={mockShifts}
        duties={mockDuties}
        volunteers={mockVolunteers}
        timezone="UTC"
        canManage={true}
        onCreateShift={handleCreateShift}
        onAssignVolunteer={vi.fn()}
        onCancelAssignment={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByText('Schedule Shift'));
    expect(screen.getByText('Schedule Volunteer Shift')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Duty/i), { target: { value: 'duty-1' } });
    fireEvent.change(screen.getByLabelText(/Start Date & Time/i), { target: { value: '2026-11-06T09:00' } });
    fireEvent.change(screen.getByLabelText(/End Date & Time/i), { target: { value: '2026-11-06T13:00' } });
    fireEvent.change(screen.getByLabelText(/Volunteers Needed/i), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText(/Location & Instructions/i), { target: { value: 'Registration Hall A' } });

    fireEvent.click(screen.getAllByRole('button', { name: 'Schedule Shift' })[1]);

    expect(handleCreateShift).toHaveBeenCalledWith({
      dutyId: 'duty-1',
      startTime: expect.any(String),
      endTime: expect.any(String),
      timezone: 'UTC',
      requiredVolunteerCount: 3,
      locationDetails: 'Registration Hall A',
    });
  });

  it('allows assigning a volunteer to a shift with capacity override option', async () => {
    const handleAssignVolunteer = vi.fn().mockResolvedValue(undefined);
    render(
      <VolunteerShiftScheduling
        shifts={mockShifts}
        duties={mockDuties}
        volunteers={mockVolunteers}
        timezone="UTC"
        canManage={true}
        onCreateShift={vi.fn()}
        onAssignVolunteer={handleAssignVolunteer}
        onCancelAssignment={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Assign' }));
    expect(screen.getByText('Assign Volunteer to Shift')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Select Volunteer/i), { target: { value: 'vol-1' } });
    fireEvent.click(screen.getByLabelText(/capacity override/i));

    fireEvent.click(screen.getByRole('button', { name: 'Confirm Assignment' }));

    expect(handleAssignVolunteer).toHaveBeenCalledWith('shift-1', 'vol-1', true);
  });

  it('allows canceling an assignment', async () => {
    const handleCancelAssignment = vi.fn().mockResolvedValue(undefined);
    render(
      <VolunteerShiftScheduling
        shifts={mockShifts}
        duties={mockDuties}
        volunteers={mockVolunteers}
        timezone="UTC"
        canManage={true}
        onCreateShift={vi.fn()}
        onAssignVolunteer={vi.fn()}
        onCancelAssignment={handleCancelAssignment}
      />,
    );

    fireEvent.click(screen.getByTitle('Cancel assignment'));
    expect(handleCancelAssignment).toHaveBeenCalledWith('shift-1', 'asg-1');
  });
});
