'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bookmark,
  Calendar,
  ChevronRight,
  Clock,
  MapPin,
  Users,
} from 'lucide-react';
import type {
  ParticipantScheduleConflict,
  ParticipantSessionItem,
  ParticipantTrackItem,
} from '../api/participant-schedule';
import {
  buildDayTabLabels,
  formatDurationLabel,
  formatSessionTimeRange,
  getSessionTimingState,
} from '../utils/schedule-time';
import { ParticipantBadge } from './ParticipantPrimitives';
import { getParticipantInitials } from './DashboardCards';

export const COMMON_SESSION_TYPES: Array<{ value: string | null; label: string }> = [
  { value: null, label: 'All Types' },
  { value: 'KEYNOTE', label: 'Keynote' },
  { value: 'PANEL', label: 'Panel' },
  { value: 'WORKSHOP', label: 'Workshop' },
  { value: 'BREAKOUT', label: 'Breakout' },
  { value: 'PAPER_PRESENTATION', label: 'Paper' },
];

export function formatSessionTypeLabel(sessionType: string | null | undefined): string {
  if (!sessionType) return 'Session';
  return sessionType
    .toLowerCase()
    .split('_')
    .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

export function formatSpeakerRoleLabel(role: string | null | undefined): string {
  if (!role) return 'Speaker';
  return role
    .toLowerCase()
    .split('_')
    .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : ''))
    .join(' ');
}

export function SpeakerAvatar({
  name,
  photoUrl,
  size = 'md',
}: {
  name: string;
  photoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8 text-[11px]'
      : size === 'lg'
        ? 'h-14 w-14 text-base'
        : 'h-11 w-11 text-xs';

  const normalizedUrl = photoUrl?.trim();
  const canShowImage = Boolean(normalizedUrl) && !imgFailed;

  if (canShowImage) {
    return (
      <img
        src={normalizedUrl}
        alt={name}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} shrink-0 rounded-full border object-cover`}
        style={{ borderColor: 'var(--p-border)', backgroundColor: 'var(--p-surface-subtle)' }}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full font-bold tracking-tight`}
      style={{ backgroundColor: 'var(--p-primary-light)', color: 'var(--p-primary)' }}
      aria-hidden="true"
    >
      {getParticipantInitials(name)}
    </div>
  );
}

export function DaySelector({
  dates,
  activeDate,
  onSelectDate,
  timeZone,
}: {
  dates: string[];
  activeDate: string | null;
  onSelectDate: (isoDate: string) => void;
  timeZone?: string;
}) {
  const tabs = buildDayTabLabels(dates, timeZone);
  if (tabs.length === 0) return null;

  return (
    <div
      role="tablist"
      aria-label="Conference programme days"
      className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map((tab) => {
        const isActive = tab.isoDate === activeDate;
        return (
          <button
            key={tab.isoDate}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectDate(tab.isoDate)}
            className="flex min-h-[52px] min-w-[96px] shrink-0 flex-col items-start justify-center rounded-xl border px-3.5 py-2 text-left transition-colors"
            style={
              isActive
                ? {
                    backgroundColor: 'var(--p-primary)',
                    borderColor: 'var(--p-primary)',
                    color: 'var(--p-text-inverse)',
                  }
                : {
                    backgroundColor: 'var(--p-surface)',
                    borderColor: 'var(--p-border)',
                    color: 'var(--p-text-primary)',
                  }
            }
          >
            <span
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{
                color: isActive ? 'rgba(255,255,255,0.85)' : 'var(--p-text-muted)',
              }}
            >
              {tab.dayLabel}
            </span>
            <span className="text-[13px] font-semibold leading-tight">
              {tab.weekday}, {tab.dateLabel}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function TrackFilterBar({
  tracks,
  selectedTrackId,
  onSelectTrack,
  selectedSessionType,
  onSelectSessionType,
  showBookmarkedOnly,
  onToggleBookmarkedOnly,
  bookmarkCount,
  hasActiveFilters,
  onClearAll,
}: {
  tracks: ParticipantTrackItem[];
  selectedTrackId: string | null;
  onSelectTrack: (trackId: string | null) => void;
  selectedSessionType: string | null;
  onSelectSessionType: (sessionType: string | null) => void;
  showBookmarkedOnly: boolean;
  onToggleBookmarkedOnly: () => void;
  bookmarkCount: number;
  hasActiveFilters: boolean;
  onClearAll: () => void;
}) {
  return (
    <div className="space-y-2.5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <button
            type="button"
            aria-pressed={showBookmarkedOnly}
            aria-label={`My Schedule (${bookmarkCount})`}
            onClick={onToggleBookmarkedOnly}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors"
            style={
              showBookmarkedOnly
                ? {
                    backgroundColor: 'var(--p-primary)',
                    borderColor: 'var(--p-primary)',
                    color: 'var(--p-text-inverse)',
                  }
                : {
                    backgroundColor: 'var(--p-surface)',
                    borderColor: 'var(--p-border)',
                    color: 'var(--p-text-primary)',
                  }
            }
          >
            <Bookmark
              className="h-3.5 w-3.5"
              fill={showBookmarkedOnly ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            <span>My Schedule</span>
            <span
              className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
              style={
                showBookmarkedOnly
                  ? { backgroundColor: 'rgba(255,255,255,0.22)', color: '#ffffff' }
                  : { backgroundColor: 'var(--p-surface-subtle)', color: 'var(--p-text-secondary)' }
              }
            >
              {bookmarkCount}
            </span>
          </button>

          {COMMON_SESSION_TYPES.map((item) => {
            const isActive = selectedSessionType === item.value;
            return (
              <button
                key={item.label}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectSessionType(item.value)}
                className="min-h-[38px] rounded-full border px-3 py-1.5 text-xs font-medium transition-colors"
                style={
                  isActive
                    ? {
                        backgroundColor: 'var(--p-primary-light)',
                        borderColor: 'var(--p-primary)',
                        color: 'var(--p-primary)',
                        fontWeight: 600,
                      }
                    : {
                        backgroundColor: 'var(--p-surface)',
                        borderColor: 'var(--p-border)',
                        color: 'var(--p-text-secondary)',
                      }
                }
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {hasActiveFilters ? (
          <button
            type="button"
            onClick={onClearAll}
            className="min-h-[36px] shrink-0 rounded-lg px-2.5 text-xs font-semibold transition-colors hover:underline"
            style={{ color: 'var(--p-primary)' }}
          >
            Clear Filters
          </button>
        ) : null}
      </div>

      {tracks.length > 0 ? (
        <div
          className="flex items-center gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="group"
          aria-label="Filter by track"
        >
          <button
            type="button"
            aria-pressed={selectedTrackId === null}
            onClick={() => onSelectTrack(null)}
            className="min-h-[36px] shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors"
            style={
              selectedTrackId === null
                ? {
                    backgroundColor: 'var(--p-text-primary)',
                    borderColor: 'var(--p-text-primary)',
                    color: 'var(--p-text-inverse)',
                    fontWeight: 600,
                  }
                : {
                    backgroundColor: 'var(--p-surface)',
                    borderColor: 'var(--p-border)',
                    color: 'var(--p-text-secondary)',
                  }
            }
          >
            All Tracks
          </button>

          {tracks.map((track) => {
            const isActive = selectedTrackId === track.id;
            return (
              <button
                key={track.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectTrack(isActive ? null : track.id)}
                className="min-h-[36px] shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors"
                style={
                  isActive
                    ? {
                        backgroundColor: 'var(--p-text-primary)',
                        borderColor: 'var(--p-text-primary)',
                        color: 'var(--p-text-inverse)',
                        fontWeight: 600,
                      }
                    : {
                        backgroundColor: 'var(--p-surface)',
                        borderColor: 'var(--p-border)',
                        color: 'var(--p-text-secondary)',
                      }
                }
              >
                {track.name}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export function ConflictBanner({
  conflictCount,
  showBookmarkedOnly,
  onShowMySchedule,
}: {
  conflictCount: number;
  showBookmarkedOnly: boolean;
  onShowMySchedule: () => void;
}) {
  if (conflictCount <= 0) return null;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3"
      style={{
        backgroundColor: 'var(--p-warning-light)',
        borderColor: 'var(--p-warning)',
      }}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <AlertTriangle
          className="mt-0.5 h-4 w-4 shrink-0"
          style={{ color: 'var(--p-warning-text)' }}
          aria-hidden="true"
        />
        <div className="min-w-0">
          <p className="text-xs font-semibold" style={{ color: 'var(--p-warning-text)' }}>
            {conflictCount} bookmarked {conflictCount === 1 ? 'session overlaps' : 'sessions overlap'} in time
          </p>
          <p className="mt-0.5 text-xs" style={{ color: 'var(--p-text-secondary)' }}>
            Review your saved sessions to resolve timing conflicts.
          </p>
        </div>
      </div>

      {!showBookmarkedOnly ? (
        <button
          type="button"
          onClick={onShowMySchedule}
          className="min-h-[36px] shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--p-surface)',
            borderColor: 'var(--p-warning)',
            color: 'var(--p-warning-text)',
          }}
        >
          Review My Schedule
        </button>
      ) : null}
    </div>
  );
}

export function SessionCard({
  session,
  isBookmarked,
  isUpdatingBookmark = false,
  conflict,
  conferenceTimezone,
  onToggleBookmark,
}: {
  session: ParticipantSessionItem;
  isBookmarked: boolean;
  isUpdatingBookmark?: boolean;
  conflict?: ParticipantScheduleConflict;
  conferenceTimezone?: string;
  onToggleBookmark: (sessionId: string) => void;
}) {
  const tz = session.timezone || conferenceTimezone || 'UTC';
  const timeRange = formatSessionTimeRange(session.startTime, session.endTime, tz);
  const duration = formatDurationLabel(session.startTime, session.endTime);
  const isCancelled = session.status === 'CANCELLED';
  const timingState = getSessionTimingState(session.startTime, session.endTime);

  const venueLabel = session.room
    ? session.room.roomCode
      ? `${session.room.name} (${session.room.roomCode})`
      : session.room.name
    : 'Room TBA';

  const speakers = session.speakers ?? [];

  return (
    <article
      className="p-card flex min-w-0 max-w-full flex-col justify-between gap-3 overflow-hidden p-4 transition-shadow hover:shadow-md"
      style={
        isCancelled
          ? { opacity: 0.78 }
          : undefined
      }
    >
      <div className="space-y-2.5 min-w-0">
        {/* Top row: time, duration/status, bookmark button */}
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span
              className="inline-flex items-center gap-1 text-xs font-bold tracking-tight"
              style={{ color: isCancelled ? 'var(--p-error-text)' : 'var(--p-primary)' }}
            >
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{timeRange}</span>
            </span>
            {duration ? (
              <span
                className="rounded px-1.5 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--p-surface-subtle)',
                  color: 'var(--p-text-secondary)',
                }}
              >
                {duration}
              </span>
            ) : null}
            {isCancelled ? (
              <ParticipantBadge label="Cancelled" variant="error" />
            ) : timingState === 'in_progress' ? (
              <ParticipantBadge label="Happening Now" variant="success" />
            ) : null}
          </div>

          <button
            type="button"
            disabled={isCancelled || isUpdatingBookmark}
            onClick={() => onToggleBookmark(session.id)}
            aria-label={isBookmarked ? `Remove ${session.title} from My Schedule` : `Add ${session.title} to My Schedule`}
            aria-pressed={isBookmarked}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors disabled:opacity-45"
            style={
              isBookmarked
                ? {
                    backgroundColor: 'var(--p-primary-light)',
                    borderColor: 'var(--p-primary)',
                    color: 'var(--p-primary)',
                  }
                : {
                    backgroundColor: 'var(--p-surface)',
                    borderColor: 'var(--p-border)',
                    color: 'var(--p-text-secondary)',
                  }
            }
          >
            <Bookmark
              className="h-4 w-4"
              fill={isBookmarked ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Title & primary session link */}
        <Link
          href={`/app/schedule/${encodeURIComponent(session.id)}`}
          className="group block min-w-0 focus:outline-none"
        >
          <h3
            className={`text-[15px] font-bold leading-snug group-hover:underline ${
              isCancelled ? 'line-through' : ''
            }`}
            style={{ color: 'var(--p-text-primary)' }}
          >
            {session.title}
          </h3>
          {session.shortDescription ? (
            <p
              className="mt-1 line-clamp-2 text-xs leading-relaxed"
              style={{ color: 'var(--p-text-secondary)' }}
            >
              {session.shortDescription}
            </p>
          ) : null}
        </Link>

        {/* Track + Type metadata */}
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {session.track ? (
            <span
              className="inline-flex max-w-full truncate rounded-md px-2 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--p-primary-light)',
                color: 'var(--p-primary)',
              }}
            >
              {session.track.name}
            </span>
          ) : null}
          <span
            className="inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium"
            style={{
              borderColor: 'var(--p-border)',
              color: 'var(--p-text-secondary)',
            }}
          >
            {formatSessionTypeLabel(session.sessionType)}
          </span>
        </div>

        {/* Overlap warning */}
        {conflict ? (
          <div
            className="flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium"
            style={{
              backgroundColor: 'var(--p-warning-light)',
              color: 'var(--p-warning-text)',
            }}
          >
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="min-w-0">
              Overlaps with {conflict.conflictingTitles.join(', ')}
            </span>
          </div>
        ) : null}
      </div>

      {/* Footer: Venue + Speakers */}
      <div
        className="space-y-2 border-t pt-2.5 min-w-0"
        style={{ borderColor: 'var(--p-border)' }}
      >
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div
            className="flex items-center gap-1.5 text-xs min-w-0"
            style={{ color: 'var(--p-text-secondary)' }}
          >
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{venueLabel}</span>
          </div>

          <Link
            href={`/app/schedule/${encodeURIComponent(session.id)}`}
            className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold hover:underline"
            style={{ color: 'var(--p-primary)' }}
          >
            <span>Details</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {speakers.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <Users
              className="h-3.5 w-3.5 shrink-0"
              style={{ color: 'var(--p-text-muted)' }}
              aria-hidden="true"
            />
            {speakers.slice(0, 3).map((speaker, idx) => (
              <Link
                key={`${session.id}-${speaker.id}-${idx}`}
                href={`/app/people?speaker=${encodeURIComponent(speaker.id)}`}
                className="inline-flex max-w-full items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors hover:border-indigo-400"
                style={{
                  backgroundColor: 'var(--p-surface-subtle)',
                  borderColor: 'var(--p-border)',
                  color: 'var(--p-text-primary)',
                }}
              >
                <span className="truncate max-w-[150px]">{speaker.name}</span>
                {speaker.isModerator ? (
                  <span style={{ color: 'var(--p-primary)' }}>· Mod</span>
                ) : null}
              </Link>
            ))}
            {speakers.length > 3 ? (
              <span className="text-[11px] font-medium" style={{ color: 'var(--p-text-muted)' }}>
                +{speakers.length - 3} more
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

export function ScheduleSkeletonGrid() {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2" aria-label="Loading programme">
      {[1, 2, 3, 4].map((item) => (
        <div key={item} className="p-card animate-pulse space-y-3 p-4">
          <div className="flex items-center justify-between">
            <div className="h-4 w-32 rounded bg-[var(--p-border)]" />
            <div className="h-9 w-9 rounded-xl bg-[var(--p-border)]" />
          </div>
          <div className="h-5 w-4/5 rounded bg-[var(--p-border)]" />
          <div className="h-3.5 w-full rounded bg-[var(--p-border)]" />
          <div className="flex gap-2">
            <div className="h-5 w-20 rounded bg-[var(--p-border)]" />
            <div className="h-5 w-16 rounded bg-[var(--p-border)]" />
          </div>
          <div className="h-4 w-2/3 rounded bg-[var(--p-border)] pt-2" />
        </div>
      ))}
    </div>
  );
}
