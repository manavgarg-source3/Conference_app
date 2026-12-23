'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Calendar,
  ChevronRight,
  Clock,
  MapPin,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import {
  formatSessionTypeLabel,
  formatSpeakerRoleLabel,
  SpeakerAvatar,
} from '@/features/participant-web/components/ScheduleComponents';
import { ParticipantBadge } from '@/features/participant-web/components/ParticipantPrimitives';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';
import {
  participantScheduleApi,
  type ParticipantSessionDetailResponse,
} from '@/features/participant-web/api/participant-schedule';
import {
  participantScheduleQueryKeys,
  useParticipantBookmarks,
  useParticipantSchedule,
} from '@/features/participant-web/hooks/useParticipantSchedule';
import { detectScheduleConflicts } from '@/features/participant-web/utils/conflict-detector';
import {
  formatConferenceDate,
  formatDurationLabel,
  formatSessionTimeRange,
  getSessionTimingState,
} from '@/features/participant-web/utils/schedule-time';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';

function SessionDetailContent({ sessionId }: { sessionId: string }) {
  const { user, activeConference } = useParticipantSession();
  const editionId = activeConference?.id;
  const conferenceTimezone = activeConference?.timezone || 'UTC';

  const scheduleQuery = useParticipantSchedule(editionId);
  const {
    bookmarkedIds,
    isBookmarked,
    isUpdating: isBookmarkUpdating,
    bookmarkError,
    clearBookmarkError,
    toggleBookmark,
  } = useParticipantBookmarks(editionId, user?.id);

  const detailQuery = useQuery<ParticipantSessionDetailResponse>({
    queryKey: participantScheduleQueryKeys.session(editionId, sessionId),
    queryFn: ({ signal }) =>
      participantScheduleApi.getSessionDetail(editionId!, sessionId, signal),
    enabled: Boolean(editionId && sessionId),
    staleTime: 60_000,
    retry: (failureCount, err) => {
      if (err instanceof ParticipantApiError && (err.status === 404 || err.status === 403)) {
        return false;
      }
      return failureCount < 1;
    },
  });

  const cachedSummary = useMemo(
    () => scheduleQuery.allSessions.find((s) => s.id === sessionId) ?? null,
    [scheduleQuery.allSessions, sessionId],
  );

  const detail = detailQuery.data;
  const session = detail ?? cachedSummary;

  const conflicts = useMemo(
    () => detectScheduleConflicts(scheduleQuery.allSessions, bookmarkedIds),
    [scheduleQuery.allSessions, bookmarkedIds],
  );
  const sessionConflict = conflicts.get(sessionId);

  const isLoadingInitial = detailQuery.isLoading && !cachedSummary;
  const isNotFound =
    !isLoadingInitial &&
    !session &&
    (detailQuery.isError || (!scheduleQuery.isLoading && !cachedSummary));

  if (isLoadingInitial) {
    return (
      <div className="space-y-4">
        <Link
          href="/app/schedule"
          className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold hover:underline"
          style={{ color: 'var(--p-primary)' }}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Agenda</span>
        </Link>
        <div className="p-card animate-pulse space-y-4 p-5">
          <div className="flex gap-2">
            <div className="h-5 w-24 rounded bg-[var(--p-border)]" />
            <div className="h-5 w-20 rounded bg-[var(--p-border)]" />
          </div>
          <div className="h-7 w-3/4 rounded bg-[var(--p-border)]" />
          <div className="h-20 w-full rounded bg-[var(--p-border)]" />
        </div>
      </div>
    );
  }

  if (isNotFound || !session) {
    const errorMsg =
      detailQuery.error instanceof ParticipantApiError
        ? detailQuery.error.message
        : 'This session could not be found or is no longer available in the published programme.';
    const isTransient =
      detailQuery.error instanceof ParticipantApiError &&
      detailQuery.error.status !== 404 &&
      detailQuery.error.status !== 403;

    return (
      <div className="space-y-4">
        <Link
          href="/app/schedule"
          className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold hover:underline"
          style={{ color: 'var(--p-primary)' }}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Agenda</span>
        </Link>

        <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{ backgroundColor: 'var(--p-error-light)', color: 'var(--p-error-text)' }}
          >
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1 max-w-md">
            <h1 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
              Session Unavailable
            </h1>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
              {errorMsg}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {isTransient ? (
              <button
                type="button"
                onClick={() => void detailQuery.refetch()}
                className="p-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            ) : null}
            <Link href="/app/schedule" className="p-btn-primary px-4 py-2 text-xs font-semibold">
              Return to Programme
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const tz = session.timezone || conferenceTimezone;
  const bookmarked = isBookmarked(session.id);
  const isCancelled = session.status === 'CANCELLED';
  const timingState = getSessionTimingState(session.startTime, session.endTime);
  const dateDisplay = session.sessionDate
    ? formatConferenceDate(session.sessionDate, tz)
    : 'Date TBA';
  const timeDisplay = formatSessionTimeRange(session.startTime, session.endTime, tz);
  const durationLabel = formatDurationLabel(session.startTime, session.endTime);

  const venueParts = [
    session.room?.name
      ? session.room.roomCode
        ? `${session.room.name} (${session.room.roomCode})`
        : session.room.name
      : 'Room TBA',
    session.room?.floor?.name,
    session.room?.building?.name,
    session.room?.venue?.name ?? session.room?.venueName,
  ].filter(Boolean);

  const speakers = (detail?.speakers ?? session.speakers ?? []).map((sp) => {
    const profileId =
      ('speakerProfileId' in sp && sp.speakerProfileId) ||
      ('speaker' in sp && sp.speaker?.id) ||
      ('id' in sp ? sp.id : '');
    return {
      id: profileId,
      name: sp.name || ('speaker' in sp && sp.speaker?.name) || 'Speaker',
      role: sp.role,
      isModerator: sp.isModerator,
      affiliation: sp.affiliation ?? null,
      designation: sp.designation ?? null,
      photoUrl: sp.photoUrl ?? null,
    };
  });

  const descriptionText =
    detail?.description ||
    session.description ||
    session.shortDescription ||
    'No detailed description available for this session.';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/app/schedule"
          className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold hover:underline"
          style={{ color: 'var(--p-primary)' }}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Agenda</span>
        </Link>
      </div>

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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        {/* Main Editorial Column */}
        <div className="space-y-4 min-w-0">
          <section className="p-card space-y-4 p-5">
            {/* Badges */}
            <div className="flex flex-wrap items-center gap-2">
              {isCancelled ? (
                <ParticipantBadge label="Cancelled" variant="error" />
              ) : timingState === 'in_progress' ? (
                <ParticipantBadge label="Happening Now" variant="success" />
              ) : timingState === 'completed' ? (
                <ParticipantBadge label="Completed" variant="neutral" />
              ) : (
                <ParticipantBadge label="Upcoming" variant="primary" />
              )}

              <span
                className="inline-flex rounded-md border px-2.5 py-0.5 text-[11px] font-medium"
                style={{
                  borderColor: 'var(--p-border)',
                  color: 'var(--p-text-secondary)',
                }}
              >
                {formatSessionTypeLabel(session.sessionType)}
              </span>

              {session.track ? (
                <span
                  className="inline-flex rounded-md px-2.5 py-0.5 text-[11px] font-semibold"
                  style={{
                    backgroundColor: 'var(--p-primary-light)',
                    color: 'var(--p-primary)',
                  }}
                >
                  {session.track.name}
                </span>
              ) : null}
            </div>

            <h1
              className={`text-xl font-bold leading-snug tracking-tight sm:text-2xl ${
                isCancelled ? 'line-through opacity-75' : ''
              }`}
              style={{ color: 'var(--p-text-primary)' }}
            >
              {session.title}
            </h1>

            {/* Conflict Warning */}
            {sessionConflict ? (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border p-3.5"
                style={{
                  backgroundColor: 'var(--p-warning-light)',
                  borderColor: 'var(--p-warning)',
                }}
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: 'var(--p-warning-text)' }}
                  aria-hidden="true"
                />
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-bold" style={{ color: 'var(--p-warning-text)' }}>
                    Schedule Overlap Detected
                  </p>
                  <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                    Overlaps with bookmarked session:{' '}
                    {sessionConflict.conflictingSessionIds.map((conflictId, i) => (
                      <span key={conflictId}>
                        {i > 0 ? ', ' : ''}
                        <Link
                          href={`/app/schedule/${encodeURIComponent(conflictId)}`}
                          className="font-semibold underline"
                          style={{ color: 'var(--p-warning-text)' }}
                        >
                          {sessionConflict.conflictingTitles[i] ?? 'Conflicting session'}
                        </Link>
                      </span>
                    ))}
                  </p>
                </div>
              </div>
            ) : null}

            {/* Overview */}
            <div className="space-y-2 border-t pt-4" style={{ borderColor: 'var(--p-border)' }}>
              <h2
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: 'var(--p-text-muted)' }}
              >
                About This Session
              </h2>
              <p
                className="whitespace-pre-line text-sm leading-relaxed"
                style={{ color: 'var(--p-text-secondary)' }}
              >
                {descriptionText}
              </p>
            </div>
          </section>

          {/* Speakers Section */}
          <section className="p-card space-y-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users
                  className="h-4 w-4"
                  style={{ color: 'var(--p-primary)' }}
                  aria-hidden="true"
                />
                <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                  Speakers ({speakers.length})
                </h2>
              </div>
              <Link
                href="/app/people"
                className="text-xs font-semibold hover:underline"
                style={{ color: 'var(--p-primary)' }}
              >
                All Speakers
              </Link>
            </div>

            {speakers.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--p-text-muted)' }}>
                No speakers have been assigned to this session yet.
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--p-border)' }}>
                {speakers.map((speaker, idx) => (
                  <Link
                    key={`${speaker.id || speaker.name}-${idx}`}
                    href={
                      speaker.id
                        ? `/app/people?speaker=${encodeURIComponent(speaker.id)}`
                        : '/app/people'
                    }
                    className="flex items-center gap-3 py-3 first:pt-1 last:pb-1 transition-opacity hover:opacity-85"
                  >
                    <SpeakerAvatar name={speaker.name} photoUrl={speaker.photoUrl} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p
                          className="truncate text-sm font-semibold"
                          style={{ color: 'var(--p-text-primary)' }}
                        >
                          {speaker.name}
                        </p>
                        {speaker.isModerator ? (
                          <ParticipantBadge label="Moderator" variant="primary" />
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                        {formatSpeakerRoleLabel(speaker.role)}
                        {speaker.designation ? ` · ${speaker.designation}` : ''}
                        {speaker.affiliation ? ` · ${speaker.affiliation}` : ''}
                      </p>
                    </div>
                    <ChevronRight
                      className="h-4 w-4 shrink-0"
                      style={{ color: 'var(--p-text-muted)' }}
                      aria-hidden="true"
                    />
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Sticky Info & Bookmark Column */}
        <aside className="space-y-4 lg:sticky lg:top-6">
          <div className="p-card space-y-4 p-5">
            <div className="space-y-3">
              <div className="flex items-start gap-2.5">
                <Calendar
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: 'var(--p-primary)' }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p
                    className="text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--p-text-muted)' }}
                  >
                    Date
                  </p>
                  <p className="text-sm font-semibold" style={{ color: 'var(--p-text-primary)' }}>
                    {dateDisplay}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Clock
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: 'var(--p-primary)' }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p
                    className="text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--p-text-muted)' }}
                  >
                    Time
                  </p>
                  <p className="text-sm font-semibold" style={{ color: 'var(--p-text-primary)' }}>
                    {timeDisplay}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                    {durationLabel ? `${durationLabel} · ` : ''}
                    {tz}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: 'var(--p-primary)' }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p
                    className="text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--p-text-muted)' }}
                  >
                    Location
                  </p>
                  <p className="text-sm font-semibold" style={{ color: 'var(--p-text-primary)' }}>
                    {venueParts[0]}
                  </p>
                  {venueParts.length > 1 ? (
                    <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                      {venueParts.slice(1).join(' · ')}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="border-t pt-4" style={{ borderColor: 'var(--p-border)' }}>
              <button
                type="button"
                disabled={isCancelled || isBookmarkUpdating}
                onClick={() => toggleBookmark(session.id)}
                aria-pressed={bookmarked}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50"
                style={
                  bookmarked
                    ? {
                        backgroundColor: 'var(--p-surface)',
                        borderColor: 'var(--p-primary)',
                        color: 'var(--p-primary)',
                      }
                    : {
                        backgroundColor: 'var(--p-primary)',
                        borderColor: 'var(--p-primary)',
                        color: 'var(--p-text-inverse)',
                      }
                }
              >
                <Bookmark
                  className="h-4 w-4"
                  fill={bookmarked ? 'currentColor' : 'none'}
                  aria-hidden="true"
                />
                <span>
                  {isCancelled
                    ? 'Session Cancelled'
                    : bookmarked
                      ? 'Remove from My Schedule'
                      : 'Add to My Schedule'}
                </span>
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function ParticipantSessionDetailPage() {
  const params = useParams<{ sessionId: string }>();
  const rawSessionId = params?.sessionId;
  const sessionId = Array.isArray(rawSessionId) ? rawSessionId[0] : (rawSessionId ?? '');

  return (
    <ParticipantAppShell activeTab="agenda">
      <SessionDetailContent sessionId={decodeURIComponent(sessionId)} />
    </ParticipantAppShell>
  );
}
