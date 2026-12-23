'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  Accessibility,
  AlertCircle,
  ArrowLeft,
  Building2,
  ExternalLink,
  MapPin,
  ParkingCircle,
  Phone,
  RefreshCw,
} from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import { ParticipantBadge } from '@/features/participant-web/components/ParticipantPrimitives';
import { formatVenueFullAddress } from '@/features/participant-web/components/VenueComponents';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import { useParticipantVenuesAndTransport } from '@/features/participant-web/hooks/useParticipantVenues';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';
import {
  buildSafeExternalMapUrl,
  isValidGeoCoordinate,
  sanitizeExternalHttpUrl,
} from '@/features/participant-web/utils/safe-links';

export default function ParticipantVenueDetailPage() {
  const params = useParams<{ venueId: string }>();
  const venueId = typeof params?.venueId === 'string' ? params.venueId : '';
  const { user, activeConference } = useParticipantSession();
  const editionId = activeConference?.id;

  const { venuesQuery, venues } = useParticipantVenuesAndTransport(editionId, user?.id, false);
  const venue = useMemo(
    () => venues.find((item) => item.id === venueId) ?? null,
    [venues, venueId],
  );

  const hasCoords = venue ? isValidGeoCoordinate(venue.latitude, venue.longitude) : false;
  const externalMapUrl = venue
    ? buildSafeExternalMapUrl(venue.latitude, venue.longitude)
    : null;
  const fullAddress = venue ? formatVenueFullAddress(venue) : '';

  return (
    <ParticipantAppShell activeTab="menu">
      <div className="mx-auto max-w-3xl space-y-4">
        <Link
          href="/app/venues"
          className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold hover:underline"
          style={{ color: 'var(--p-primary)' }}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Venues &amp; Transport</span>
        </Link>

        {venuesQuery.isLoading ? (
          <div className="p-card animate-pulse space-y-3 p-5">
            <div className="h-5 w-1/3 rounded bg-[var(--p-border)]" />
            <div className="h-6 w-2/3 rounded bg-[var(--p-border)]" />
            <div className="h-20 w-full rounded bg-[var(--p-border)]" />
          </div>
        ) : venuesQuery.isError ? (
          <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <AlertCircle className="h-6 w-6" style={{ color: 'var(--p-error-text)' }} aria-hidden="true" />
            <h1 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
              Could not load venue
            </h1>
            <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
              {venuesQuery.error instanceof ParticipantApiError
                ? venuesQuery.error.message
                : 'Please check your connection and try again.'}
            </p>
            <button
              type="button"
              onClick={() => venuesQuery.refetch()}
              className="p-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : !venue ? (
          <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <MapPin className="h-6 w-6" style={{ color: 'var(--p-text-muted)' }} aria-hidden="true" />
            <h1 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
              Venue Unavailable
            </h1>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
              This venue does not exist or is no longer active for the selected conference edition.
            </p>
            <Link
              href="/app/venues"
              className="p-btn-primary inline-flex min-h-[40px] items-center px-4 text-xs font-semibold"
            >
              Return to Venues
            </Link>
          </div>
        ) : (
          <>
            <section className="p-card space-y-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-1.5">
                <ParticipantBadge label={venue.venueCode} variant="primary" />
                {venue.category ? (
                  <ParticipantBadge label={venue.category.replaceAll('_', ' ')} variant="neutral" />
                ) : null}
                <ParticipantBadge
                  label={venue.isActive === false ? 'Inactive' : 'Active'}
                  variant={venue.isActive === false ? 'warning' : 'success'}
                />
              </div>

              <h1
                className="text-xl font-bold tracking-tight sm:text-2xl"
                style={{ color: 'var(--p-text-primary)' }}
              >
                {venue.name}
              </h1>

              <p className="text-sm" style={{ color: 'var(--p-text-secondary)' }}>
                {fullAddress || 'Address not published by organizers'}
              </p>

              {venue.description ? (
                <p className="whitespace-pre-line text-sm leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                  {venue.description}
                </p>
              ) : null}
            </section>

            {/* Map Coordinates & External Navigation */}
            <section className="p-card space-y-3 p-4 sm:p-5">
              <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                Location &amp; Directions
              </h2>

              {hasCoords && externalMapUrl ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium" style={{ color: 'var(--p-text-secondary)' }}>
                      Verified Coordinates
                    </p>
                    <p className="font-mono text-xs font-semibold" style={{ color: 'var(--p-text-primary)' }}>
                      {Number(venue.latitude).toFixed(5)}, {Number(venue.longitude).toFixed(5)}
                    </p>
                  </div>
                  <a
                    href={externalMapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-btn-primary inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-semibold"
                  >
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                    <span>Open in OpenStreetMap</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              ) : (
                <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                  Map coordinates have not been published for this venue yet.
                </p>
              )}
            </section>

            {/* Contact, Parking, Accessibility */}
            {(venue.contactName || venue.contactPhone || venue.accessibilityInfo || venue.parkingInfo) ? (
              <section className="p-card space-y-3 p-4 sm:p-5">
                <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                  Venue Information
                </h2>
                <div className="space-y-3 text-xs">
                  {venue.contactName || venue.contactPhone ? (
                    <div className="flex items-start gap-2.5">
                      <Phone className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--p-primary)' }} aria-hidden="true" />
                      <div>
                        <p className="font-bold" style={{ color: 'var(--p-text-primary)' }}>Contact</p>
                        <p style={{ color: 'var(--p-text-secondary)' }}>
                          {[venue.contactName, venue.contactPhone].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {venue.accessibilityInfo ? (
                    <div className="flex items-start gap-2.5">
                      <Accessibility className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--p-success-text)' }} aria-hidden="true" />
                      <div>
                        <p className="font-bold" style={{ color: 'var(--p-text-primary)' }}>Accessibility</p>
                        <p style={{ color: 'var(--p-text-secondary)' }}>{venue.accessibilityInfo}</p>
                      </div>
                    </div>
                  ) : null}

                  {venue.parkingInfo ? (
                    <div className="flex items-start gap-2.5">
                      <ParkingCircle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--p-primary)' }} aria-hidden="true" />
                      <div>
                        <p className="font-bold" style={{ color: 'var(--p-text-primary)' }}>Parking</p>
                        <p style={{ color: 'var(--p-text-secondary)' }}>{venue.parkingInfo}</p>
                      </div>
                    </div>
                  ) : null}
                </div>
              </section>
            ) : null}

            {/* Buildings & Rooms */}
            <section className="p-card space-y-3 p-4 sm:p-5">
              <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                Buildings &amp; Rooms ({venue.buildings.length})
              </h2>
              {venue.buildings.length === 0 ? (
                <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                  No buildings registered for this venue.
                </p>
              ) : (
                <div className="space-y-3">
                  {venue.buildings.map((building) => (
                    <div
                      key={building.id}
                      className="rounded-xl border p-3.5"
                      style={{ borderColor: 'var(--p-border)' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Building2 className="h-4 w-4" style={{ color: 'var(--p-primary)' }} aria-hidden="true" />
                          <span className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                            {building.name}
                          </span>
                        </div>
                        <span className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                          {building.buildingCode} &middot; {building.rooms.length}{' '}
                          {building.rooms.length === 1 ? 'room' : 'rooms'}
                        </span>
                      </div>

                      {building.rooms.length > 0 ? (
                        <ul className="mt-3 space-y-2 border-t pt-2.5" style={{ borderColor: 'var(--p-border)' }}>
                          {building.rooms.map((room) => {
                            const floorPlanUrl = sanitizeExternalHttpUrl(room.floor?.floorPlanUrl);
                            const roomMetaParts = [
                              room.floorNumber != null ? `Floor ${room.floorNumber}` : null,
                              room.capacity != null ? `Capacity ${room.capacity}` : null,
                              room.isAccessible ? 'Accessible' : null,
                            ].filter(Boolean);
                            return (
                              <li key={room.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div>
                                  <p className="font-semibold" style={{ color: 'var(--p-text-primary)' }}>
                                    {room.name} ({room.roomCode})
                                  </p>
                                  {roomMetaParts.length > 0 ? (
                                    <p style={{ color: 'var(--p-text-secondary)' }}>
                                      {roomMetaParts.join(' · ')}
                                    </p>
                                  ) : null}
                                </div>
                                {floorPlanUrl ? (
                                  <a
                                    href={floorPlanUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-semibold hover:underline"
                                    style={{ color: 'var(--p-primary)' }}
                                  >
                                    <span>Floor Plan</span>
                                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                  </a>
                                ) : null}
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {venue.facilities.length > 0 ? (
              <section className="p-card space-y-2.5 p-4 sm:p-5">
                <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                  Facilities ({venue.facilities.length})
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {venue.facilities.map((facility) => (
                    <span
                      key={facility.id}
                      className="rounded-lg border px-2.5 py-1 text-xs font-medium"
                      style={{
                        backgroundColor: 'var(--p-surface-subtle)',
                        borderColor: 'var(--p-border)',
                        color: 'var(--p-text-secondary)',
                      }}
                    >
                      {facility.name}
                    </span>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        )}
      </div>
    </ParticipantAppShell>
  );
}
