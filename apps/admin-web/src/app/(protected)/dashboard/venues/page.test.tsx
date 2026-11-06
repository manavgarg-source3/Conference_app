import { render, screen, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import VenueManagementPage from './page';
import { useSession } from '@/components/providers/session-provider';

const mocks = vi.hoisted(() => ({ hasPermission: vi.fn(), invalidateQueries: vi.fn(), queryMode: 'normal' }));
vi.mock('@/components/providers/session-provider', () => ({ useSession: vi.fn() }));
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
  useMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
    if (mocks.queryMode === 'loading') return { data: undefined, isLoading: true, isError: false };
    if (mocks.queryMode === 'error') return { data: undefined, isLoading: false, isError: true };
    const key = queryKey[2];
    if (key === 'venues') return { data: { items: [{ id: 'v1', name: 'Central Hall', venueCode: 'CH', category: 'CONFERENCE_CENTER', isActive: true, address: 'New Delhi', city: 'Delhi', country: 'India', _count: { buildings: 1, rooms: 2 } }], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } }, isLoading: false, isError: false };
    if (key === 'buildings') return { data: { items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } }, isLoading: false, isError: false };
    if (key === 'rooms' || key === 'facilities') return { data: { items: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } }, isLoading: false, isError: false };
    return { data: undefined, isLoading: false, isError: false };
  },
}));

function setup(allowed: string[] = ['venue.read', 'venue.manage', 'building.read', 'room.read', 'facility.read']) {
  mocks.hasPermission.mockImplementation((permission: string) => allowed.includes(permission));
  vi.mocked(useSession).mockReturnValue({ activeConference: { id: 'edition-1', editionCode: 'TEST-2027', name: 'Test Conference' }, accessToken: 'token', hasPermission: mocks.hasPermission } as unknown as ReturnType<typeof useSession>);
  return render(<VenueManagementPage />);
}

describe('VenueManagementPage', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.queryMode = 'normal'; });
  it('shows the location directory, summary and detail action', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'Venues & locations' })).toBeInTheDocument();
    expect(screen.getByText('Central Hall')).toBeInTheDocument();
    expect(screen.getByText('New Delhi, Delhi, India')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Venue' })).toBeInTheDocument();
  });
  it('filters navigation and hides mutations when manage permission is absent', () => {
    setup(['venue.read']);
    expect(screen.getByRole('navigation', { name: 'Location sections' })).toHaveTextContent('Venues');
    expect(screen.queryByRole('button', { name: 'Add Venue' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Buildings' })).not.toBeInTheDocument();
  });
  it('opens the venue details panel', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    expect(screen.getByRole('heading', { name: 'Venue details' })).toBeInTheDocument();
  });
  it('provides separate building, room and facility directories and management forms', () => {
    setup(['venue.read', 'venue.manage', 'building.read', 'building.manage', 'room.read', 'room.manage', 'facility.read', 'facility.manage']);
    fireEvent.click(screen.getByRole('button', { name: 'Buildings' }));
    expect(screen.getByRole('heading', { name: 'Building directory' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add Building' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Building code');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rooms' }));
    expect(screen.getByRole('heading', { name: 'Room directory' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Facilities' }));
    expect(screen.getByRole('heading', { name: 'Facility directory' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add Facility' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Facility type');
  });
  it('shows loading and API error states', () => {
    mocks.queryMode = 'loading';
    const view = setup();
    expect(screen.getByText('Loading venue directory...')).toBeInTheDocument();
    view.unmount();
    mocks.queryMode = 'error';
    setup();
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load venue records');
  });
});
