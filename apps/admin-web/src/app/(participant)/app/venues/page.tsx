'use client';

import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bus,
  MapPin,
  Plane,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import {
  ShuttleRouteCard,
  TransportRequestCard,
  VenueCard,
  VenuesListSkeleton,
} from '@/features/participant-web/components/VenueComponents';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import {
  useCancelTransportRequest,
  useParticipantVenuesAndTransport,
} from '@/features/participant-web/hooks/useParticipantVenues';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';

type VenueTab = 'venues' | 'routes' | 'transfers';

export default function ParticipantVenuesPage() {
  const { user, activeConference, activeMembership } = useParticipantSession();
  const editionId = activeConference?.id;
  const timeZone = activeConference?.timezone || 'UTC';
  const canViewTransfers =
    !activeMembership?.permissionCodes?.length ||
    activeMembership.permissionCodes.includes('transport.request.create');

  const [activeTab, setActiveTab] = useState<VenueTab>('venues');
  const [searchQuery, setSearchQuery] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);

  const {
    venuesQuery,
    routesQuery,
    myRequestsQuery,
    venues,
    routes,
    myRequests,
    transfersRestricted,
  } = useParticipantVenuesAndTransport(editionId, user?.id, canViewTransfers);

  const cancelMutation = useCancelTransportRequest(editionId, user?.id);

  const filteredVenues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return venues;
    return venues.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.venueCode.toLowerCase().includes(q) ||
        (v.address?.toLowerCase().includes(q) ?? false) ||
        (v.city?.toLowerCase().includes(q) ?? false) ||
        v.buildings.some(
          (b) =>
            b.name.toLowerCase().includes(q) ||
            b.buildingCode.toLowerCase().includes(q) ||
            b.rooms.some(
              (r) =>
                r.name.toLowerCase().includes(q) ||
                r.roomCode.toLowerCase().includes(q),
            ),
        ) ||
        v.rooms.some(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            r.roomCode.toLowerCase().includes(q),
        ),
    );
  }, [venues, searchQuery]);

  const filteredRoutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return routes;
    return routes.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.routeCode.toLowerCase().includes(q) ||
        r.originLocation.name.toLowerCase().includes(q) ||
        r.destinationLocation.name.toLowerCase().includes(q) ||
        r.stops.some((s) => s.location.name.toLowerCase().includes(q)),
    );
  }, [routes, searchQuery]);

  const handleRefresh = () => {
    venuesQuery.refetch();
    routesQuery.refetch();
    if (canViewTransfers) myRequestsQuery.refetch();
  };

  const handleCancelRequest = async (requestId: string) => {
    setCancelError(null);
    try {
      await cancelMutation.mutateAsync(requestId);
    } catch (err) {
      setCancelError(
        err instanceof ParticipantApiError
          ? err.message
          : 'Could not cancel transfer request.',
      );
    }
  };

  const activeQuery =
    activeTab === 'venues'
      ? venuesQuery
      : activeTab === 'routes'
        ? routesQuery
        : myRequestsQuery;

  return (
    <ParticipantAppShell activeTab="menu">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1
              className="text-xl font-bold tracking-tight sm:text-2xl"
              style={{ color: 'var(--p-text-primary)' }}
            >
              Venues &amp; Transport
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--p-text-secondary)' }}>
              {activeConference?.name ?? 'Navigation, halls, shuttle routes & transfers'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={activeQuery.isFetching}
            className="p-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-3 text-xs font-semibold"
            aria-label="Refresh venues and transport"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${activeQuery.isFetching ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>

        {/* Section Tabs */}
        <div
          role="tablist"
          aria-label="Venues and transport sections"
          className="grid grid-cols-3 gap-1.5 rounded-xl border p-1"
          style={{
            backgroundColor: 'var(--p-surface-subtle)',
            borderColor: 'var(--p-border)',
          }}
        >
          {(
            [
              { id: 'venues' as const, label: 'Venues & Halls' },
              { id: 'routes' as const, label: 'Shuttle Routes' },
              { id: 'transfers' as const, label: 'My Transfers' },
            ]
          ).map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className="min-h-[38px] rounded-lg px-2 text-xs font-semibold transition-colors"
                style={
                  selected
                    ? {
                        backgroundColor: 'var(--p-surface)',
                        color: 'var(--p-primary)',
                        boxShadow: 'var(--p-shadow-sm)',
                      }
                    : {
                        color: 'var(--p-text-secondary)',
                      }
                }
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search for Venues / Shuttle Routes */}
        {activeTab !== 'transfers' ? (
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3 h-4 w-4"
              style={{ color: 'var(--p-text-muted)' }}
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'venues'
                  ? 'Search buildings, rooms, halls, or addresses...'
                  : 'Search shuttle routes or stops...'
              }
              aria-label={
                activeTab === 'venues' ? 'Search venues and halls' : 'Search shuttle routes'
              }
              className="p-input pl-9 pr-10 text-sm"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 rounded p-1"
                style={{ color: 'var(--p-text-muted)' }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Active Tab Body */}
        {activeTab === 'venues' ? (
          venuesQuery.isLoading ? (
            <VenuesListSkeleton />
          ) : venuesQuery.isError ? (
            <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
              <div
                className="flex h-11 w-11 items-center justify-center rounded-full"
                style={{
                  backgroundColor: 'var(--p-error-light)',
                  color: 'var(--p-error-text)',
                }}
              >
                <AlertCircle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-1 max-w-md">
                <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                  Could not load venues
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                  {venuesQuery.error instanceof ParticipantApiError
                    ? venuesQuery.error.message
                    : 'Please check your connection and try again.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => venuesQuery.refetch()}
                className="p-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-semibold"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          ) : filteredVenues.length === 0 ? (
            <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-full"
                style={{
                  backgroundColor: 'var(--p-primary-light)',
                  color: 'var(--p-primary)',
                }}
              >
                <MapPin className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="space-y-1 max-w-md">
                <h2 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
                  No Venues Found
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                  {searchQuery.trim()
                    ? `No campus venues or rooms match "${searchQuery.trim()}".`
                    : 'Campus venues and hall details for this conference edition will appear here.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredVenues.map((venue) => (
                <VenueCard key={venue.id} venue={venue} />
              ))}
            </div>
          )
        ) : activeTab === 'routes' ? (
          routesQuery.isLoading ? (
            <VenuesListSkeleton />
          ) : routesQuery.isError ? (
            <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
              <div
                className="flex h-11 w-11 items-center justify-center rounded-full"
                style={{
                  backgroundColor: 'var(--p-error-light)',
                  color: 'var(--p-error-text)',
                }}
              >
                <AlertCircle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-1 max-w-md">
                <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                  Could not load shuttle routes
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                  {routesQuery.error instanceof ParticipantApiError
                    ? routesQuery.error.message
                    : 'Please check your connection and try again.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => routesQuery.refetch()}
                className="p-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-semibold"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          ) : filteredRoutes.length === 0 ? (
            <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-full"
                style={{
                  backgroundColor: 'var(--p-primary-light)',
                  color: 'var(--p-primary)',
                }}
              >
                <Bus className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="space-y-1 max-w-md">
                <h2 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
                  No Shuttle Routes Found
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                  {searchQuery.trim()
                    ? `No shuttle routes match "${searchQuery.trim()}".`
                    : 'Scheduled shuttle routes and stops for this conference edition will appear here.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredRoutes.map((route) => (
                <ShuttleRouteCard key={route.id} route={route} />
              ))}
            </div>
          )
        ) : (
          <div className="space-y-3">
            {cancelError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--p-error-light)',
                  borderColor: 'var(--p-error)',
                  color: 'var(--p-error-text)',
                }}
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{cancelError}</span>
              </div>
            ) : null}

            {myRequestsQuery.isLoading ? (
              <VenuesListSkeleton />
            ) : myRequestsQuery.isError ? (
              <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: 'var(--p-error-light)',
                    color: 'var(--p-error-text)',
                  }}
                >
                  <AlertCircle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="space-y-1 max-w-md">
                  <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                    Could not load transfer requests
                  </h2>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                    {myRequestsQuery.error instanceof ParticipantApiError
                      ? myRequestsQuery.error.message
                      : 'Please check your connection and try again.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => myRequestsQuery.refetch()}
                  className="p-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-semibold"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              </div>
            ) : myRequests.length === 0 ? (
              <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: 'var(--p-primary-light)',
                    color: 'var(--p-primary)',
                  }}
                >
                  <Plane className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="space-y-1 max-w-md">
                  <h2 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
                    {transfersRestricted ? 'Transfers Not Enabled' : 'No Transfer Requests'}
                  </h2>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                    {transfersRestricted
                      ? 'Personal airport or station transfer bookings are not enabled for your membership role.'
                      : 'You do not have any pending airport or railway transfer bookings for this conference edition.'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {myRequests.map((req) => (
                  <TransportRequestCard
                    key={req.id}
                    request={req}
                    timeZone={timeZone}
                    onCancel={handleCancelRequest}
                    isCancelling={cancelMutation.isPending}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </ParticipantAppShell>
  );
}
