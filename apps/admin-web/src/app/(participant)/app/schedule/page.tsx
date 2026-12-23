'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Bookmark,
  CalendarDays,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import {
  ConflictBanner,
  DaySelector,
  ScheduleSkeletonGrid,
  SessionCard,
  TrackFilterBar,
} from '@/features/participant-web/components/ScheduleComponents';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';
import {
  useParticipantBookmarks,
  useParticipantSchedule,
  useParticipantTracks,
} from '@/features/participant-web/hooks/useParticipantSchedule';
import type { ParticipantTrackItem } from '@/features/participant-web/api/participant-schedule';
import { detectScheduleConflicts } from '@/features/participant-web/utils/conflict-detector';
import { formatConferenceDate } from '@/features/participant-web/utils/schedule-time';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';

function SchedulePageContent() {
  const { user, activeConference } = useParticipantSession();
  const editionId = activeConference?.id;
  const conferenceTimezone = activeConference?.timezone || 'UTC';

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [selectedSessionType, setSelectedSessionType] = useState<string | null>(null);
  const [showBookmarkedOnly, setShowBookmarkedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const scheduleQuery = useParticipantSchedule(editionId);
  const tracksQuery = useParticipantTracks(editionId);
  const {
    bookmarkedIds,
    isBookmarked,
    isUpdating: isBookmarkUpdating,
    bookmarkError,
    clearBookmarkError,
    toggleBookmark,
  } = useParticipantBookmarks(editionId, user?.id);

  // Ensure active day defaults cleanly to the first available programme date for the edition
  useEffect(() => {
    const dates = scheduleQuery.dates;
    if (dates.length === 0) {
      if (selectedDate !== null) setSelectedDate(null);
      return;
    }
    if (!selectedDate || !dates.includes(selectedDate)) {
      setSelectedDate(dates[0]);
    }
  }, [scheduleQuery.dates, selectedDate]);

  // Reset filters when conference edition changes
  useEffect(() => {
    setSelectedTrackId(null);
    setSelectedSessionType(null);
    setShowBookmarkedOnly(false);
    setSearchQuery('');
  }, [editionId]);

  const availableTracks = useMemo<ParticipantTrackItem[]>(() => {
    const map = new Map<string, ParticipantTrackItem>();
    for (const track of tracksQuery.data ?? []) {
      map.set(track.id, track);
    }
    for (const session of scheduleQuery.allSessions) {
      if (session.track && !map.has(session.track.id)) {
        map.set(session.track.id, {
          id: session.track.id,
          name: session.track.name,
        });
      }
    }
    return Array.from(map.values());
  }, [tracksQuery.data, scheduleQuery.allSessions]);

  const conflicts = useMemo(
    () => detectScheduleConflicts(scheduleQuery.allSessions, bookmarkedIds),
    [scheduleQuery.allSessions, bookmarkedIds],
  );

  const hasActiveFilters = Boolean(
    selectedTrackId || selectedSessionType || showBookmarkedOnly || searchQuery.trim(),
  );

  const handleClearFilters = () => {
    setSelectedTrackId(null);
    setSelectedSessionType(null);
    setShowBookmarkedOnly(false);
    setSearchQuery('');
  };

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = scheduleQuery.allSessions.filter((session) => {
      if (selectedDate && session.sessionDate !== selectedDate) return false;
      if (selectedTrackId && session.track?.id !== selectedTrackId) return false;
      if (selectedSessionType && session.sessionType !== selectedSessionType) return false;
      if (showBookmarkedOnly && !bookmarkedIds.has(session.id)) return false;

      if (q) {
        const titleMatch = session.title.toLowerCase().includes(q);
        const descMatch = (session.shortDescription ?? '').toLowerCase().includes(q);
        const trackMatch = (session.track?.name ?? '').toLowerCase().includes(q);
        const roomMatch =
          (session.room?.name ?? '').toLowerCase().includes(q) ||
          (session.room?.roomCode ?? '').toLowerCase().includes(q);
        const speakerMatch = (session.speakers ?? []).some(
          (sp) =>
            sp.name.toLowerCase().includes(q) ||
            (sp.affiliation ?? '').toLowerCase().includes(q),
        );
        if (!titleMatch && !descMatch && !trackMatch && !roomMatch && !speakerMatch) {
          return false;
        }
      }

      return true;
    });

    return [...list].sort((a, b) => {
      const aTime = a.startTime ? new Date(a.startTime).getTime() : 0;
      const bTime = b.startTime ? new Date(b.startTime).getTime() : 0;
      if (aTime !== bTime) return aTime - bTime;
      return a.title.localeCompare(b.title);
    });
  }, [
    scheduleQuery.allSessions,
    selectedDate,
    selectedTrackId,
    selectedSessionType,
    showBookmarkedOnly,
    bookmarkedIds,
    searchQuery,
  ]);

  const scheduleErrorMessage =
    scheduleQuery.error instanceof ParticipantApiError
      ? scheduleQuery.error.message
      : 'Unable to load the conference programme. Please try again.';

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1
            className="text-xl font-bold tracking-tight sm:text-2xl"
            style={{ color: 'var(--p-text-primary)' }}
          >
            Programme &amp; Schedule
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--p-text-secondary)' }}>
            {activeConference?.name} · Times in {conferenceTimezone}
          </p>
        </div>

        <Link
          href="/app/people"
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-[var(--p-surface-subtle)] sm:min-h-[40px] sm:px-3.5 sm:py-2"
          style={{
            backgroundColor: 'var(--p-surface)',
            borderColor: 'var(--p-border)',
            color: 'var(--p-text-primary)',
          }}
        >
          <Users className="h-4 w-4" style={{ color: 'var(--p-primary)' }} aria-hidden="true" />
          <span>Speakers</span>
        </Link>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
          style={{ color: 'var(--p-text-muted)' }}
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search sessions, speakers, or rooms..."
          aria-label="Search sessions, speakers, or rooms"
          className="p-input"
          style={{ paddingLeft: '2.625rem', paddingRight: '2.625rem' }}
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full"
            style={{ color: 'var(--p-text-muted)' }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Day Tabs */}
      {scheduleQuery.dates.length > 0 ? (
        <DaySelector
          dates={scheduleQuery.dates}
          activeDate={selectedDate}
          onSelectDate={setSelectedDate}
          timeZone={conferenceTimezone}
        />
      ) : null}

      {/* Track, Type, and My Schedule Filters */}
      <TrackFilterBar
        tracks={availableTracks}
        selectedTrackId={selectedTrackId}
        onSelectTrack={setSelectedTrackId}
        selectedSessionType={selectedSessionType}
        onSelectSessionType={setSelectedSessionType}
        showBookmarkedOnly={showBookmarkedOnly}
        onToggleBookmarkedOnly={() => setShowBookmarkedOnly((prev) => !prev)}
        bookmarkCount={bookmarkedIds.size}
        hasActiveFilters={hasActiveFilters}
        onClearAll={handleClearFilters}
      />

      {/* Conflict Banner */}
      <ConflictBanner
        conflictCount={conflicts.size}
        showBookmarkedOnly={showBookmarkedOnly}
        onShowMySchedule={() => setShowBookmarkedOnly(true)}
      />

      {/* Bookmark mutation error */}
      {bookmarkError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs font-medium"
          style={{
            backgroundColor: 'var(--p-error-light)',
            borderColor: 'var(--p-error)',
            color: 'var(--p-error-text)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{bookmarkError}</span>
          </div>
          <button
            type="button"
            onClick={clearBookmarkError}
            aria-label="Dismiss bookmark error"
            className="shrink-0 rounded p-1"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Day heading summary */}
      {!scheduleQuery.isLoading && !scheduleQuery.isError && scheduleQuery.allSessions.length > 0 ? (
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <p className="text-xs font-semibold" style={{ color: 'var(--p-text-secondary)' }}>
            {selectedDate ? formatConferenceDate(selectedDate, conferenceTimezone) : 'All Dates'}
          </p>
          <p className="text-xs font-medium" style={{ color: 'var(--p-text-muted)' }}>
            {filteredSessions.length}{' '}
            {filteredSessions.length === 1 ? 'session' : 'sessions'}
          </p>
        </div>
      ) : null}

      {/* Content states */}
      {scheduleQuery.isLoading ? (
        <ScheduleSkeletonGrid />
      ) : scheduleQuery.isError ? (
        <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{ backgroundColor: 'var(--p-error-light)', color: 'var(--p-error-text)' }}
          >
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1 max-w-sm">
            <h2 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
              Could not load schedule
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
              {scheduleErrorMessage}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void scheduleQuery.refetch()}
            className="p-btn-primary mt-1 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : scheduleQuery.allSessions.length === 0 ? (
        <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{ backgroundColor: 'var(--p-primary-light)', color: 'var(--p-primary)' }}
          >
            <CalendarDays className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1 max-w-sm">
            <h2 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
              Programme Coming Soon
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
              Sessions for {activeConference?.name} have not been published yet.
            </p>
          </div>
        </div>
      ) : filteredSessions.length === 0 ? (
        <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{ backgroundColor: 'var(--p-surface-subtle)', color: 'var(--p-text-secondary)' }}
          >
            {showBookmarkedOnly ? (
              <Bookmark className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Search className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <div className="space-y-1 max-w-sm">
            <h2 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
              {showBookmarkedOnly ? 'No Bookmarked Sessions' : 'No Sessions Found'}
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
              {showBookmarkedOnly
                ? 'Bookmark sessions from the programme to build your personal schedule for this day.'
                : 'Try adjusting your track, type, day, or search filters.'}
            </p>
          </div>
          {showBookmarkedOnly ? (
            <button
              type="button"
              onClick={() => setShowBookmarkedOnly(false)}
              className="p-btn-primary mt-1 px-4 py-2 text-xs font-semibold"
            >
              Browse All Sessions
            </button>
          ) : hasActiveFilters ? (
            <button
              type="button"
              onClick={handleClearFilters}
              className="p-btn-secondary mt-1 px-4 py-2 text-xs font-semibold"
            >
              Clear Filters
            </button>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredSessions.map((session) => (
            <SessionCard
              key={session.id}
              session={session}
              isBookmarked={isBookmarked(session.id)}
              isUpdatingBookmark={isBookmarkUpdating}
              conflict={conflicts.get(session.id)}
              conferenceTimezone={conferenceTimezone}
              onToggleBookmark={toggleBookmark}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ParticipantSchedulePage() {
  return (
    <ParticipantAppShell activeTab="agenda">
      <SchedulePageContent />
    </ParticipantAppShell>
  );
}
