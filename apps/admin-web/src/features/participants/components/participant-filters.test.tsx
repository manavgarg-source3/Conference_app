import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ParticipantFilters } from './participant-filters';

describe('ParticipantFilters', () => {
  it('updates membership status filter when selection changes', () => {
    const handleChange = vi.fn();
    const handleReset = vi.fn();

    render(
      <ParticipantFilters
        filters={{}}
        onChange={handleChange}
        onReset={handleReset}
      />,
    );

    const membershipSelect = screen.getByLabelText('Filter by membership status');
    fireEvent.change(membershipSelect, { target: { value: 'SUSPENDED' } });

    expect(handleChange).toHaveBeenCalledWith({ membershipStatus: 'SUSPENDED' });
  });

  it('displays active filter pills and removes individual filter on pill click', () => {
    const handleChange = vi.fn();
    const handleReset = vi.fn();

    render(
      <ParticipantFilters
        filters={{
          membershipStatus: 'ACTIVE',
          accountStatus: 'LOCKED',
          activationStatus: 'ACTIVATED',
          category: 'RESEARCHER',
        }}
        onChange={handleChange}
        onReset={handleReset}
      />,
    );

    expect(screen.getByText(/Membership: ACTIVE/)).toBeInTheDocument();
    expect(screen.getByText(/Account: LOCKED/)).toBeInTheDocument();
    expect(screen.getByText(/Activation: ACTIVATED/)).toBeInTheDocument();
    expect(screen.getByText(/Category: RESEARCHER/)).toBeInTheDocument();

    const removeMembershipBtn = screen.getByRole('button', { name: 'Remove membership status filter' });
    fireEvent.click(removeMembershipBtn);

    expect(handleChange).toHaveBeenCalledWith({ membershipStatus: undefined });
  });

  it('triggers onReset when Clear all button is clicked', () => {
    const handleChange = vi.fn();
    const handleReset = vi.fn();

    render(
      <ParticipantFilters
        filters={{ membershipStatus: 'ACTIVE' }}
        onChange={handleChange}
        onReset={handleReset}
      />,
    );

    const clearAllBtn = screen.getByRole('button', { name: /Clear all/i });
    fireEvent.click(clearAllBtn);

    expect(handleReset).toHaveBeenCalledTimes(1);
  });
});

