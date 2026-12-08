'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ExternalLink, Search, X } from 'lucide-react';
import type { Room, Venue } from '../api/programme-types';

interface SharedRoomSelectorProps {
  venues: Venue[];
  value: string;
  onChange: (roomId: string) => void;
  disabled?: boolean;
}

function isRoomHierarchyActive(venue: Venue, room: Room): boolean {
  if (!venue.isActive || !room.isActive) return false;
  if (room.building && !room.building.isActive) return false;
  if (room.floor && !room.floor.isActive) return false;
  return true;
}

export function formatRoomHierarchyLabel(venue: Venue, room: Room): string {
  const parts = [
    `${room.name} (${room.roomCode})`,
    room.floor ? room.floor.name || `Floor ${room.floor.floorNumber}` : null,
    room.building ? room.building.name : null,
    venue.name,
  ].filter(Boolean);
  return parts.join(' — ');
}

export function SharedRoomSelector({
  venues,
  value,
  onChange,
  disabled = false,
}: SharedRoomSelectorProps) {
  const [selectedVenueId, setSelectedVenueId] = useState<string>('');
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>('');
  const [roomSearch, setRoomSearch] = useState('');

  const activeEntries = useMemo(() => {
    const entries: Array<{ venue: Venue; room: Room; label: string }> = [];
    for (const venue of venues) {
      for (const room of venue.rooms) {
        if (isRoomHierarchyActive(venue, room)) {
          entries.push({ venue, room, label: formatRoomHierarchyLabel(venue, room) });
        }
      }
    }
    return entries;
  }, [venues]);

  const currentAssignment = useMemo(() => {
    if (!value) return null;
    for (const venue of venues) {
      const room = venue.rooms.find((r) => r.id === value);
      if (room) {
        return {
          venue,
          room,
          isActive: isRoomHierarchyActive(venue, room),
          label: formatRoomHierarchyLabel(venue, room),
        };
      }
    }
    return null;
  }, [venues, value]);

  const activeVenues = useMemo(
    () =>
      venues.filter(
        (v) => v.isActive && v.rooms.some((r) => isRoomHierarchyActive(v, r)),
      ),
    [venues],
  );

  const buildingsForSelectedVenue = useMemo(() => {
    if (!selectedVenueId) return [];
    const map = new Map<string, { id: string; name: string }>();
    for (const { venue, room } of activeEntries) {
      if (venue.id === selectedVenueId && room.building) {
        map.set(room.building.id, { id: room.building.id, name: room.building.name });
      }
    }
    return Array.from(map.values());
  }, [activeEntries, selectedVenueId]);

  const filteredRooms = useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    return activeEntries.filter(({ venue, room, label }) => {
      if (selectedVenueId && venue.id !== selectedVenueId) return false;
      if (selectedBuildingId && room.building?.id !== selectedBuildingId) return false;
      if (q && !label.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [activeEntries, selectedVenueId, selectedBuildingId, roomSearch]);

  return (
    <div className="space-y-2" data-testid="shared-room-selector">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-medium text-zinc-700">
          Venue &amp; Room
        </label>
        <Link
          href="/dashboard/venues"
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0b192c] hover:underline"
        >
          Manage Venues
          <ExternalLink className="h-3 w-3" />
        </Link>
      </div>

      {currentAssignment && !currentAssignment.isActive && (
        <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
          <div>
            <p className="font-medium">Currently assigned room is inactive</p>
            <p className="text-[11px] mt-0.5">
              {currentAssignment.label}. This historical assignment is preserved, or you can reassign an active room below.
            </p>
          </div>
        </div>
      )}

      {/* Optional Venue & Building narrowing */}
      {activeVenues.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select
            value={selectedVenueId}
            disabled={disabled}
            onChange={(e) => {
              setSelectedVenueId(e.target.value);
              setSelectedBuildingId('');
            }}
            aria-label="Filter by venue"
            className="w-full px-2.5 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-md text-zinc-700"
          >
            <option value="">All Active Venues ({activeVenues.length})</option>
            {activeVenues.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>

          <div className="relative">
            {buildingsForSelectedVenue.length > 0 ? (
              <select
                value={selectedBuildingId}
                disabled={disabled}
                onChange={(e) => setSelectedBuildingId(e.target.value)}
                aria-label="Filter by building"
                className="w-full px-2.5 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-md text-zinc-700"
              >
                <option value="">All Buildings</option>
                {buildingsForSelectedVenue.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={roomSearch}
                  disabled={disabled}
                  onChange={(e) => setRoomSearch(e.target.value)}
                  placeholder="Search room or code..."
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-md text-zinc-700"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Room Select */}
      <div className="flex items-center gap-2">
        <select
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          aria-label="Select room"
          className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
        >
          <option value="">Unassigned</option>
          {currentAssignment && !currentAssignment.isActive && (
            <option value={currentAssignment.room.id}>
              [Inactive] {currentAssignment.label}
            </option>
          )}
          {filteredRooms.map(({ room, label }) => (
            <option key={room.id} value={room.id}>
              {label}
              {room.capacity ? ` · Cap ${room.capacity}` : ''}
            </option>
          ))}
        </select>
        {value && !disabled && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="p-2 text-zinc-400 hover:text-zinc-700 border border-zinc-200 rounded-md"
            title="Clear room selection"
            aria-label="Clear room selection"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <p className="text-xs text-zinc-500">
        {activeEntries.length === 0 ? (
          <>
            No active rooms are available.{' '}
            <Link href="/dashboard/venues" className="text-[#0b192c] font-medium underline">
              Create a venue and room in Venues &amp; Locations
            </Link>
            .
          </>
        ) : (
          'Only active rooms under active venues and buildings can be newly assigned.'
        )}
      </p>
    </div>
  );
}
