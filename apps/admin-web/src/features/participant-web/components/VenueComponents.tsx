'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Accessibility,
  ArrowRight,
  Building2,
  Bus,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  MapPin,
  ParkingCircle,
  Phone,
  Users,
} from 'lucide-react';
import {
  ParticipantBadge,
  type ParticipantBadgeVariant,
} from './ParticipantPrimitives';
import type {
  RoomItem,
  TransportRequestItem,
  TransportRouteItem,
  VenueHierarchyItem,
} from '../api/participant-venues';
import {
  buildSafeExternalMapUrl,
  formatMinuteOfDay,
  sanitizeExternalHttpUrl,
} from '../utils/safe-links';
import {
  formatConferenceDate,
  formatSessionTime,
} from '../utils/schedule-time';

export function formatVenueFullAddress(venue: VenueHierarchyItem): string {
  const parts: string[] = [];
  if (venue.address?.trim()) {
    parts.push(venue.address.trim());
  }
  const baseLower = parts.join(', ').toLowerCase();
  for (const extra of [venue.city, venue.state, venue.country, venue.postalCode]) {
    const trimmed = extra?.trim();
    if (trimmed && !baseLower.includes(trimmed.toLowerCase())) {
      parts.push(trimmed);
    }
  }
  return parts.join(', ');
}

function RoomDirectoryRow({ room }: { room: RoomItem }) {
  const safeFloorPlanUrl = sanitizeExternalHttpUrl(room.floor?.floorPlanUrl);
  const safeMapUrl = buildSafeExternalMapUrl(room.latitude, room.longitude);

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2 border-t py-2.5 first:border-t-0 first:pt-0 last:pb-0"
      style={{ borderColor: 'var(--p-border)' }}
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-semibold" style={{ color: 'var(--p-text-primary)' }}>
            {room.name}
          </span>
          <span
            className="rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold"
            style={{
              backgroundColor: 'var(--p-surface-subtle)',
              color: 'var(--p-primary)',
            }}
          >
            {room.roomCode}
          </span>
        </div>

        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
          style={{ color: 'var(--p-text-secondary)' }}
        >
          {room.floorNumber != null ? (
            <span>
              Floor {room.floorNumber}
              {room.floor?.name ? ` (${room.floor.name})` : ''}
            </span>
          ) : room.floor?.name ? (
            <span>{room.floor.name}</span>
          ) : null}
          {room.capacity != null ? (
            <span className="inline-flex items-center gap-1">
              <Users className="h-3 w-3" aria-hidden="true" />
              <span>Capacity: {room.capacity}</span>
            </span>
          ) : null}
          {room._count?.sessions ? (
            <span>
              {room._count.sessions} {room._count.sessions === 1 ? 'session' : 'sessions'}
            </span>
          ) : null}
          {room.isAccessible ? (
            <span
              className="inline-flex items-center gap-1 font-semibold"
              style={{ color: 'var(--p-success-text)' }}
            >
              <Accessibility className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Accessible</span>
            </span>
          ) : null}
        </div>

        {room.facilities.length > 0 ? (
          <div className="flex flex-wrap gap-1 pt-0.5">
            {room.facilities.map((facility) => (
              <span
                key={facility.id}
                className="rounded-md px-2 py-0.5 text-[11px]"
                style={{
                  backgroundColor: 'var(--p-surface-subtle)',
                  color: 'var(--p-text-secondary)',
                }}
              >
                {facility.name}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {safeFloorPlanUrl ? (
          <a
            href={safeFloorPlanUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-btn-secondary inline-flex min-h-[32px] items-center gap-1 px-2.5 text-[11px] font-semibold"
          >
            <span>Floor Plan</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        ) : null}
        {safeMapUrl ? (
          <a
            href={safeMapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-btn-secondary inline-flex min-h-[32px] items-center gap-1 px-2.5 text-[11px] font-semibold"
          >
            <MapPin className="h-3 w-3" aria-hidden="true" />
            <span>Map</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        ) : null}
      </div>
    </div>
  );
}

export function VenueCard({ venue }: { venue: VenueHierarchyItem }) {
  const [expandedBuildingId, setExpandedBuildingId] = useState<string | null>(
    venue.buildings[0]?.id ?? null,
  );
  const fullAddress = formatVenueFullAddress(venue);
  const safeMapUrl = buildSafeExternalMapUrl(venue.latitude, venue.longitude);

  return (
    <article className="p-card space-y-4 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <ParticipantBadge label={venue.venueCode} variant="primary" />
            {venue.category ? (
              <ParticipantBadge label={venue.category.replaceAll('_', ' ')} variant="neutral" />
            ) : null}
          </div>
          <h2 className="text-base font-bold sm:text-lg" style={{ color: 'var(--p-text-primary)' }}>
            {venue.name}
          </h2>
          {fullAddress ? (
            <p className="flex items-start gap-1.5 text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{fullAddress}</span>
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {safeMapUrl ? (
            <a
              href={safeMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-btn-secondary inline-flex min-h-[36px] items-center gap-1.5 px-3 text-xs font-semibold"
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Open Map</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          ) : null}
          <Link
            href={`/app/venues/${encodeURIComponent(venue.id)}`}
            className="p-btn-primary inline-flex min-h-[36px] items-center gap-1 px-3 text-xs font-semibold"
          >
            <span>Details</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {venue.description ? (
        <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
          {venue.description}
        </p>
      ) : null}

      {/* Contact, Parking, Accessibility metadata when present */}
      {venue.contactName || venue.contactPhone || venue.accessibilityInfo || venue.parkingInfo ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {venue.contactName || venue.contactPhone ? (
            <div
              className="flex items-start gap-2 rounded-xl border p-2.5 text-xs"
              style={{
                backgroundColor: 'var(--p-surface-subtle)',
                borderColor: 'var(--p-border)',
              }}
            >
              <Phone
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                style={{ color: 'var(--p-primary)' }}
                aria-hidden="true"
              />
              <div>
                <p className="font-bold" style={{ color: 'var(--p-text-primary)' }}>
                  Venue Contact
                </p>
                <p style={{ color: 'var(--p-text-secondary)' }}>
                  {[venue.contactName, venue.contactPhone].filter(Boolean).join(' · ')}
                </p>
              </div>
            </div>
          ) : null}

          {venue.parkingInfo ? (
            <div
              className="flex items-start gap-2 rounded-xl border p-2.5 text-xs"
              style={{
                backgroundColor: 'var(--p-surface-subtle)',
                borderColor: 'var(--p-border)',
              }}
            >
              <ParkingCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                style={{ color: 'var(--p-primary)' }}
                aria-hidden="true"
              />
              <div>
                <p className="font-bold" style={{ color: 'var(--p-text-primary)' }}>
                  Parking
                </p>
                <p style={{ color: 'var(--p-text-secondary)' }}>{venue.parkingInfo}</p>
              </div>
            </div>
          ) : null}

          {venue.accessibilityInfo ? (
            <div
              className="flex items-start gap-2 rounded-xl border p-2.5 text-xs sm:col-span-2"
              style={{
                backgroundColor: 'var(--p-surface-subtle)',
                borderColor: 'var(--p-border)',
              }}
            >
              <Accessibility
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                style={{ color: 'var(--p-success-text)' }}
                aria-hidden="true"
              />
              <div>
                <p className="font-bold" style={{ color: 'var(--p-text-primary)' }}>
                  Accessibility
                </p>
                <p style={{ color: 'var(--p-text-secondary)' }}>{venue.accessibilityInfo}</p>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Venue Facilities */}
      {venue.facilities.length > 0 ? (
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
      ) : null}

      {/* Buildings & Halls */}
      <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--p-border)' }}>
        <h3
          className="text-xs font-bold uppercase tracking-wider"
          style={{ color: 'var(--p-text-muted)' }}
        >
          Buildings &amp; Halls ({venue.buildings.length})
        </h3>

        {venue.buildings.length === 0 && venue.rooms.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
            No buildings or halls registered for this venue yet.
          </p>
        ) : (
          <div className="space-y-2">
            {venue.buildings.map((building) => {
              const isExpanded = expandedBuildingId === building.id;
              return (
                <div
                  key={building.id}
                  className="overflow-hidden rounded-xl border"
                  style={{ borderColor: 'var(--p-border)' }}
                >
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedBuildingId((prev) => (prev === building.id ? null : building.id))
                    }
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
                    style={{ backgroundColor: 'var(--p-surface-subtle)' }}
                  >
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <Building2
                        className="h-4 w-4 shrink-0"
                        style={{ color: 'var(--p-primary)' }}
                        aria-hidden="true"
                      />
                      <span
                        className="truncate text-sm font-bold"
                        style={{ color: 'var(--p-text-primary)' }}
                      >
                        {building.name}
                      </span>
                      <ParticipantBadge label={building.buildingCode} variant="neutral" />
                      <span className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                        {building.rooms.length} {building.rooms.length === 1 ? 'room' : 'rooms'}
                      </span>
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                  </button>

                  {isExpanded ? (
                    <div className="space-y-2.5 p-3.5" style={{ backgroundColor: 'var(--p-surface)' }}>
                      {building.rooms.length === 0 ? (
                        <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                          No specific halls or rooms assigned to this building.
                        </p>
                      ) : (
                        building.rooms.map((room) => <RoomDirectoryRow key={room.id} room={room} />)
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}

            {venue.rooms.length > 0 ? (
              <div
                className="rounded-xl border p-3.5"
                style={{
                  borderColor: 'var(--p-border)',
                  backgroundColor: 'var(--p-surface)',
                }}
              >
                <p
                  className="mb-2 text-xs font-bold uppercase tracking-wider"
                  style={{ color: 'var(--p-text-muted)' }}
                >
                  Additional Venue Rooms
                </p>
                {venue.rooms.map((room) => (
                  <RoomDirectoryRow key={room.id} room={room} />
                ))}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </article>
  );
}

export function ShuttleRouteCard({ route }: { route: TransportRouteItem }) {
  const firstStopWithCoords = route.stops.find((s) =>
    Boolean(buildSafeExternalMapUrl(s.latitude ?? s.location.latitude, s.longitude ?? s.location.longitude)),
  );
  const routeMapUrl = firstStopWithCoords
    ? buildSafeExternalMapUrl(
        firstStopWithCoords.latitude ?? firstStopWithCoords.location.latitude,
        firstStopWithCoords.longitude ?? firstStopWithCoords.location.longitude,
      )
    : null;

  return (
    <article className="p-card space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Bus className="h-4 w-4 shrink-0" style={{ color: 'var(--p-primary)' }} aria-hidden="true" />
            <h2 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
              {route.name}
            </h2>
            <ParticipantBadge label={route.routeCode} variant="primary" />
          </div>
          {route.description ? (
            <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
              {route.description}
            </p>
          ) : null}
        </div>

        {routeMapUrl ? (
          <a
            href={routeMapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-btn-secondary inline-flex min-h-[34px] items-center gap-1 px-2.5 text-xs font-semibold"
          >
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Open Map</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        ) : null}
      </div>

      {/* Origin -> Destination Summary */}
      <div
        className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl border p-3"
        style={{
          backgroundColor: 'var(--p-surface-subtle)',
          borderColor: 'var(--p-border)',
        }}
      >
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--p-text-muted)' }}>
            From
          </p>
          <p className="truncate text-xs font-semibold" style={{ color: 'var(--p-text-primary)' }}>
            {route.originLocation.name}
          </p>
        </div>
        <ArrowRight className="h-4 w-4 shrink-0" style={{ color: 'var(--p-primary)' }} aria-hidden="true" />
        <div className="min-w-0 text-right">
          <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--p-text-muted)' }}>
            To
          </p>
          <p className="truncate text-xs font-semibold" style={{ color: 'var(--p-text-primary)' }}>
            {route.destinationLocation.name}
          </p>
        </div>
      </div>

      {/* Stops Timeline */}
      <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--p-border)' }}>
        <h3
          className="text-xs font-bold uppercase tracking-wider"
          style={{ color: 'var(--p-text-muted)' }}
        >
          Route Stops &amp; Schedule ({route.stops.length})
        </h3>
        <ol className="space-y-2.5">
          {route.stops.map((stop) => {
            const stopTime =
              stop.departureMinuteOfDay !== null
                ? formatMinuteOfDay(stop.departureMinuteOfDay)
                : stop.arrivalMinuteOfDay !== null
                  ? formatMinuteOfDay(stop.arrivalMinuteOfDay)
                  : null;
            const stopMapUrl = buildSafeExternalMapUrl(
              stop.latitude ?? stop.location.latitude,
              stop.longitude ?? stop.location.longitude,
            );

            return (
              <li
                key={stop.id}
                className="flex items-start justify-between gap-3 rounded-xl border px-3 py-2.5"
                style={{ borderColor: 'var(--p-border)' }}
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-bold" style={{ color: 'var(--p-text-primary)' }}>
                    {stop.sequence}. {stop.location.name}
                  </p>
                  {stop.location.address ? (
                    <p className="text-[11px]" style={{ color: 'var(--p-text-secondary)' }}>
                      {stop.location.address}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px]">
                    {stop.allowPickup ? (
                      <span style={{ color: 'var(--p-success-text)' }}>Pickup available</span>
                    ) : null}
                    {stop.allowDropoff ? (
                      <span style={{ color: 'var(--p-primary)' }}>Drop-off available</span>
                    ) : null}
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1">
                  {stopTime ? (
                    <span
                      className="rounded-md px-2 py-0.5 text-xs font-semibold"
                      style={{
                        backgroundColor: 'var(--p-primary-light)',
                        color: 'var(--p-primary)',
                      }}
                    >
                      {stopTime}
                    </span>
                  ) : null}
                  {stopMapUrl ? (
                    <a
                      href={stopMapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold hover:underline"
                      style={{ color: 'var(--p-primary)' }}
                    >
                      <span>Map</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </article>
  );
}

export function TransportRequestCard({
  request,
  timeZone,
  onCancel,
  isCancelling,
}: {
  request: TransportRequestItem;
  timeZone: string;
  onCancel?: (id: string) => void;
  isCancelling?: boolean;
}) {
  const isCancellable = request.status === 'REQUESTED' || request.status === 'APPROVED';
  let badgeVariant: ParticipantBadgeVariant = 'warning';
  if (request.status === 'CONFIRMED' || request.status === 'ALLOCATED' || request.status === 'COMPLETED') {
    badgeVariant = 'success';
  } else if (request.status === 'APPROVED') {
    badgeVariant = 'primary';
  } else if (request.status === 'CANCELLED' || request.status === 'REJECTED') {
    badgeVariant = 'error';
  }

  const pickupDate = formatConferenceDate(request.requestedPickupAt, timeZone);
  const pickupTime = formatSessionTime(request.requestedPickupAt, timeZone);
  const allocation = request.allocations?.[0];

  return (
    <article className="p-card space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
            {request.direction.replaceAll('_', ' ')}
          </p>
          <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
            {pickupDate} &middot; {pickupTime} ({timeZone})
          </p>
        </div>
        <ParticipantBadge label={request.status} variant={badgeVariant} />
      </div>

      <dl
        className="space-y-1.5 border-t pt-2.5 text-xs"
        style={{ borderColor: 'var(--p-border)' }}
      >
        {request.pickupLocation ? (
          <div className="flex justify-between gap-2">
            <dt style={{ color: 'var(--p-text-secondary)' }}>From</dt>
            <dd className="text-right font-semibold" style={{ color: 'var(--p-text-primary)' }}>
              {request.pickupLocation.name}
            </dd>
          </div>
        ) : null}
        {request.dropLocation ? (
          <div className="flex justify-between gap-2">
            <dt style={{ color: 'var(--p-text-secondary)' }}>To</dt>
            <dd className="text-right font-semibold" style={{ color: 'var(--p-text-primary)' }}>
              {request.dropLocation.name}
            </dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-2">
          <dt style={{ color: 'var(--p-text-secondary)' }}>Passengers</dt>
          <dd className="text-right font-medium" style={{ color: 'var(--p-text-primary)' }}>
            {request.passengerCount} passenger{request.passengerCount > 1 ? 's' : ''}
            {request.baggageCount ? `, ${request.baggageCount} bags` : ''}
          </dd>
        </div>
      </dl>

      {allocation?.trip ? (
        <div
          className="rounded-xl border p-3 text-xs"
          style={{
            backgroundColor: 'var(--p-surface-subtle)',
            borderColor: 'var(--p-border)',
          }}
        >
          <p className="font-bold" style={{ color: 'var(--p-primary)' }}>
            Assigned Vehicle &amp; Driver
          </p>
          {allocation.trip.vehicle ? (
            <p className="mt-1" style={{ color: 'var(--p-text-primary)' }}>
              Vehicle: {allocation.trip.vehicle.registrationNumber} (
              {allocation.trip.vehicle.vehicleType})
            </p>
          ) : null}
          {allocation.trip.driver ? (
            <p className="mt-0.5" style={{ color: 'var(--p-text-secondary)' }}>
              Driver: {allocation.trip.driver.name} ({allocation.trip.driver.phoneNumber})
            </p>
          ) : null}
        </div>
      ) : null}

      {isCancellable && onCancel ? (
        <div className="flex justify-end pt-1">
          <button
            type="button"
            disabled={isCancelling}
            onClick={() => onCancel(request.id)}
            className="p-btn-secondary min-h-[38px] px-3.5 text-xs font-semibold disabled:opacity-60"
            style={{ color: 'var(--p-error-text)' }}
          >
            {isCancelling ? 'Cancelling...' : 'Cancel Request'}
          </button>
        </div>
      ) : null}
    </article>
  );
}

export function VenuesListSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading venues and transport">
      {[0, 1].map((i) => (
        <div key={i} className="p-card animate-pulse space-y-3 p-5">
          <div className="flex gap-2">
            <div className="h-5 w-20 rounded bg-[var(--p-border)]" />
            <div className="h-5 w-24 rounded bg-[var(--p-border)]" />
          </div>
          <div className="h-5 w-2/3 rounded bg-[var(--p-border)]" />
          <div className="h-16 w-full rounded bg-[var(--p-border)]" />
        </div>
      ))}
    </div>
  );
}
