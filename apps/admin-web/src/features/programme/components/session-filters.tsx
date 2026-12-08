'use client';

import type { ProgrammeTrack, PublishJobStatus, Room, SessionFilters, SessionStatus, SessionType, Venue } from '../api/programme-types';

interface SessionFiltersProps {
  filters: SessionFilters;
  onChange: (updated: Partial<SessionFilters>) => void;
  tracks?: ProgrammeTrack[];
  venues?: Venue[];
  rooms?: Room[];
  onReset: () => void;
}

export function SessionFiltersBar({
  filters,
  onChange,
  tracks = [],
  venues = [],
  rooms = [],
  onReset,
}: SessionFiltersProps) {
  const hasActiveFilters = Boolean(
    filters.q || filters.status || filters.sessionType || filters.trackId || filters.venueId || filters.roomId || filters.sessionDate || filters.publishJobStatus,
  );
  const visibleRooms = filters.venueId
    ? rooms.filter((room) => room.venueId === filters.venueId)
    : rooms;

  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="session-filters-bar">
      {/* Status filter */}
      <select
        value={filters.status || ''}
        onChange={(e) => onChange({ status: (e.target.value as SessionStatus) || undefined, page: 1 })}
        className="min-h-9 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10"
        aria-label="Filter by session status"
      >
        <option value="">All Statuses</option>
        <option value="DRAFT">Draft</option>
        <option value="SCHEDULED">Scheduled</option>
        <option value="PUBLISHED">Published</option>
        <option value="CANCELLED">Cancelled</option>
        <option value="COMPLETED">Completed</option>
      </select>

      {/* Publish job filter */}
      <select
        value={filters.publishJobStatus || ''}
        onChange={(e) => onChange({ publishJobStatus: (e.target.value as PublishJobStatus) || undefined, page: 1 })}
        className="min-h-9 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10"
        aria-label="Filter by publish schedule"
      >
        <option value="">All Publish States</option>
        <option value="PENDING">Queued Auto-Publish</option>
        <option value="FAILED">Failed Auto-Publish</option>
      </select>

      {/* Session type filter */}
      <select
        value={filters.sessionType || ''}
        onChange={(e) => onChange({ sessionType: (e.target.value as SessionType) || undefined, page: 1 })}
        className="min-h-9 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10"
        aria-label="Filter by session type"
      >
        <option value="">All Types</option>
        <option value="KEYNOTE">Keynote</option>
        <option value="WORKSHOP">Workshop</option>
        <option value="PANEL">Panel</option>
        <option value="PRESENTATION">Presentation</option>
        <option value="DISCUSSION">Discussion</option>
        <option value="BREAK">Break</option>
        <option value="OTHER">Other</option>
      </select>

      {/* Track filter */}
      {tracks.length > 0 && (
        <select
          value={filters.trackId || ''}
          onChange={(e) => onChange({ trackId: e.target.value || undefined, page: 1 })}
          className="min-h-9 max-w-[180px] truncate rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10"
          aria-label="Filter by track"
        >
          <option value="">All Tracks</option>
          {tracks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      )}

      {/* Venue filter */}
      {venues.length > 0 && (
        <select
          value={filters.venueId || ''}
          onChange={(e) => {
            const nextVenueId = e.target.value || undefined;
            const roomStillMatches =
              !nextVenueId ||
              !filters.roomId ||
              rooms.some((r) => r.id === filters.roomId && r.venueId === nextVenueId);
            onChange({
              venueId: nextVenueId,
              roomId: roomStillMatches ? filters.roomId : undefined,
              page: 1,
            });
          }}
          className="min-h-9 max-w-[180px] truncate rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10"
          aria-label="Filter by venue"
        >
          <option value="">All Venues</option>
          {venues.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      )}

      {/* Room filter */}
      {visibleRooms.length > 0 && (
        <select
          value={filters.roomId || ''}
          onChange={(e) => onChange({ roomId: e.target.value || undefined, page: 1 })}
          className="min-h-9 max-w-[180px] truncate rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10"
          aria-label="Filter by room"
        >
          <option value="">All Rooms</option>
          {visibleRooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} ({r.roomCode})
            </option>
          ))}
        </select>
      )}

      {/* Date filter */}
      <input
        type="date"
        value={filters.sessionDate || ''}
        onChange={(e) => onChange({ sessionDate: e.target.value || undefined, page: 1 })}
        className="min-h-9 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10"
        aria-label="Filter by session date"
      />

      {hasActiveFilters && (
        <button
          type="button"
          onClick={onReset}
          className="rounded-md px-2.5 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
        >
          Reset Filters
        </button>
      )}
    </div>
  );
}

