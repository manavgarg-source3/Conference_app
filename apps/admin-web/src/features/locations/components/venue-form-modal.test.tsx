import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { VenueFormModal } from './venue-form-modal';

vi.mock('./admin-map-picker', () => ({
  AdminMapPicker: ({ onChange, onReset }: any) => (
    <div data-testid="mock-map-picker">
      <button
        type="button"
        onClick={() =>
          onChange({
            latitude: 28.6139,
            longitude: 77.209,
            zoom: 17,
            addressDetails: {
              displayName: 'Bharat Mandapam, New Delhi, India',
              streetAddress: 'Pragati Maidan',
              city: 'New Delhi',
              country: 'India',
            },
          })
        }
      >
        Pick Mock Pin
      </button>
      <button type="button" onClick={() => onReset?.()}>
        Reset Mock Pin
      </button>
    </div>
  ),
}));

describe('VenueFormModal', () => {
  it('auto-suggests venue code, updates coordinates via map picker, and submits verified venue', () => {
    const onSubmit = vi.fn();
    render(
      <VenueFormModal
        isSubmitting={false}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByText('Map location not pinned yet')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('e.g. Bharat Mandapam Convention Center'), {
      target: { value: 'Main Convention Hall' },
    });
    expect(screen.getByPlaceholderText('e.g. MAIN-CONV')).toHaveValue('MAIN-CONVENTION-HALL');

    fireEvent.click(screen.getByRole('button', { name: 'Pick Mock Pin' }));
    expect(screen.getByText(/Coordinates verified \(28\.61390, 77\.20900\)/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Create Venue' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Main Convention Hall',
        venueCode: 'MAIN-CONVENTION-HALL',
        latitude: 28.6139,
        longitude: 77.209,
        city: 'New Delhi',
        country: 'India',
      }),
    );
  });

  it('allows resetting coordinates and toggling optional details', () => {
    render(
      <VenueFormModal
        isSubmitting={false}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pick Mock Pin' }));
    expect(screen.getByText(/Coordinates verified/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reset Mock Pin' }));
    expect(screen.getByText('Map location not pinned yet')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Optional Details/ }));
    expect(screen.getByText('Accessibility information')).toBeInTheDocument();
  });
});
