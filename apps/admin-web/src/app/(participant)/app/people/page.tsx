'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Calendar,
  ChevronRight,
  Clock,
  MapPin,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import {
  formatSessionTypeLabel,
  formatSpeakerRoleLabel,
  SpeakerAvatar,
} from '@/features/participant-web/components/ScheduleComponents';
import {
  ParticipantBadge,
  ParticipantLoadingScreen,
} from '@/features/participant-web/components/ParticipantPrimitives';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';
import {
  participantScheduleApi,
  type ParticipantSessionItem,
  type SpeakerScheduleAssignment,
} from '@/features/participant-web/api/participant-schedule';
import {
  participantScheduleQueryKeys,
  useParticipantSchedule,
} from '@/features/participant-web/hooks/useParticipantSchedule';
import {
  formatConferenceDate,
  formatSessionTimeRange,
} from '@/features/participant-web/utils/schedule-time';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';

export type DerivedSpeakerEntry = {
  id: string;
  name: string;
  affiliation: string | null;
  designation: string | null;
  photoUrl: string | null;
  roles: string[];
  isModeratorInAny: boolean;
  tracks: Array<{ id: string; name: string }>;
  sessions: ParticipantSessionItem[];
};

function PeoplePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedSpeakerIdParam = searchParams.get('speaker');

  const { activeConference } = useParticipantSession();
  const editionId = activeConference?.id;
  const conferenceTimezone = activeConference?.timezone || 'UTC';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState<string | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);

  const scheduleQuery = useParticipantSchedule(editionId);

  useEffect(() => {
    setSearchQuery('');
    setSelectedRole(null);
    setSelectedTrackId(null);
  }, [editionId]);

  const { speakers, availableRoles, availableTracks } = useMemo(() => {
    const speakerMap = new Map<
      string,
      {
        id: string;
        name: string;
        affiliation: string | null;
        designation: string | null;
        photoUrl: string | null;
        roleSet: Set<string>;
        isModeratorInAny: boolean;
        trackMap: Map<string, string>;
        sessionMap: Map<string, ParticipantSessionItem>;
      }
    >();

    const roleSet = new Set<string>();
    const trackMap = new Map<string, string>();

    for (const session of scheduleQuery.allSessions) {
      if (session.track) {
        trackMap.set(session.track.id, session.track.name);
      }

      for (const sp of session.speakers ?? []) {
        if (!sp.id) continue;
        roleSet.add(sp.role);
        if (sp.isModerator) roleSet.add('MODERATOR');

        let entry = speakerMap.get(sp.id);
        if (!entry) {
          entry = {
            id: sp.id,
            name: sp.name,
            affiliation: sp.affiliation ?? null,
            designation: sp.designation ?? null,
            photoUrl: sp.photoUrl ?? null,
            roleSet: new Set<string>(),
            isModeratorInAny: false,
            trackMap: new Map<string, string>(),
            sessionMap: new Map<string, ParticipantSessionItem>(),
          };
          speakerMap.set(sp.id, entry);
        }

        if (!entry.affiliation && sp.affiliation) entry.affiliation = sp.affiliation;
        if (!entry.designation && sp.designation) entry.designation = sp.designation;
        if (!entry.photoUrl && sp.photoUrl) entry.photoUrl = sp.photoUrl;
        entry.roleSet.add(sp.role);
        if (sp.isModerator) {
          entry.isModeratorInAny = true;
          entry.roleSet.add('MODERATOR');
        }
        if (session.track) {
          entry.trackMap.set(session.track.id, session.track.name);
        }
        entry.sessionMap.set(session.id, session);
      }
    }

    const list: DerivedSpeakerEntry[] = Array.from(speakerMap.values())
      .map((item) => ({
        id: item.id,
        name: item.name,
        affiliation: item.affiliation,
        designation: item.designation,
        photoUrl: item.photoUrl,
        roles: Array.from(item.roleSet),
        isModeratorInAny: item.isModeratorInAny,
        tracks: Array.from(item.trackMap.entries()).map(([id, name]) => ({ id, name })),
        sessions: Array.from(item.sessionMap.values()).sort((a, b) => {
          const aTime = a.startTime ? new Date(a.startTime).getTime() : 0;
          const bTime = b.startTime ? new Date(b.startTime).getTime() : 0;
          return aTime - bTime;
        }),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    return {
      speakers: list,
      availableRoles: Array.from(roleSet),
      availableTracks: Array.from(trackMap.entries()).map(([id, name]) => ({ id, name })),
    };
  }, [scheduleQuery.allSessions]);

  const filteredSpeakers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return speakers.filter((sp) => {
      if (selectedRole && !sp.roles.includes(selectedRole)) return false;
      if (selectedTrackId && !sp.tracks.some((t) => t.id === selectedTrackId)) return false;
      if (q) {
        const nameMatch = sp.name.toLowerCase().includes(q);
        const affMatch = (sp.affiliation ?? '').toLowerCase().includes(q);
        const trackMatch = sp.tracks.some((t) => t.name.toLowerCase().includes(q));
        const sessionMatch = sp.sessions.some((s) => s.title.toLowerCase().includes(q));
        if (!nameMatch && !affMatch && !trackMatch && !sessionMatch) return false;
      }
      return true;
    });
  }, [speakers, selectedRole, selectedTrackId, searchQuery]);

  const selectedSpeaker = useMemo(
    () =>
      selectedSpeakerIdParam
        ? speakers.find((sp) => sp.id === selectedSpeakerIdParam) ?? null
        : null,
    [speakers, selectedSpeakerIdParam],
  );

  const speakerScheduleQuery = useQuery<SpeakerScheduleAssignment[]>({
    queryKey: participantScheduleQueryKeys.speakerSchedule(
      editionId,
      selectedSpeakerIdParam ?? undefined,
    ),
    queryFn: ({ signal }) =>
      participantScheduleApi.getSpeakerSchedule(editionId!, selectedSpeakerIdParam!, signal),
    enabled: Boolean(editionId && selectedSpeakerIdParam),
    staleTime: 60_000,
    retry: (count, err) => {
      if (err instanceof ParticipantApiError && err.status === 404) return false;
      return count < 1;
    },
  });

  const openSpeakerProfile = (speakerId: string) => {
    router.push(`/app/people?speaker=${encodeURIComponent(speakerId)}`, { scroll: false });
  };

  const closeSpeakerProfile = () => {
    router.push('/app/people', { scroll: false });
  };

  useEffect(() => {
    if (!selectedSpeakerIdParam) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        router.push('/app/people', { scroll: false });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedSpeakerIdParam, router]);

  const hasActiveFilters = Boolean(searchQuery.trim() || selectedRole || selectedTrackId);

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedRole(null);
    setSelectedTrackId(null);
  };

  const speakerSessionsForModal = useMemo(() => {
    const apiAssignments = speakerScheduleQuery.data;
    if (apiAssignments && apiAssignments.length > 0) {
      return [...apiAssignments]
        .sort((a, b) => {
          const aTime = a.session.startTime ? new Date(a.session.startTime).getTime() : 0;
          const bTime = b.session.startTime ? new Date(b.session.startTime).getTime() : 0;
          return aTime - bTime;
        })
        .map((item) => ({
          session: item.session,
          role: item.role,
          isModerator: item.isModerator,
        }));
    }

    if (!selectedSpeaker) return [];
    return selectedSpeaker.sessions.map((session) => {
      const spRef = session.speakers.find((s) => s.id === selectedSpeaker.id);
      return {
        session,
        role: spRef?.role ?? 'SPEAKER',
        isModerator: spRef?.isModerator ?? false,
      };
    });
  }, [speakerScheduleQuery.data, selectedSpeaker]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1
            className="text-xl font-bold tracking-tight sm:text-2xl"
            style={{ color: 'var(--p-text-primary)' }}
          >
            Speakers &amp; Presenters
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--p-text-secondary)' }}>
            {activeConference?.name} · Featured programme contributors
          </p>
        </div>

        <Link
          href="/app/schedule"
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-[var(--p-surface-subtle)] sm:min-h-[40px] sm:px-3.5 sm:py-2"
          style={{
            backgroundColor: 'var(--p-surface)',
            borderColor: 'var(--p-border)',
            color: 'var(--p-text-primary)',
          }}
        >
          <Calendar className="h-4 w-4" style={{ color: 'var(--p-primary)' }} aria-hidden="true" />
          <span>Agenda</span>
        </Link>
      </div>

      {/* Search */}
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
          placeholder="Search speakers, affiliation, or session..."
          aria-label="Search speakers"
          className="p-input"
          style={{ paddingLeft: '2.625rem', paddingRight: '2.625rem' }}
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear speaker search"
            className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full"
            style={{ color: 'var(--p-text-muted)' }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Role & Track Filters */}
      {(availableRoles.length > 1 || availableTracks.length > 0) && (
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={selectedRole === null}
                onClick={() => setSelectedRole(null)}
                className="min-h-[36px] rounded-full border px-3 py-1 text-xs font-medium"
                style={
                  selectedRole === null
                    ? {
                        backgroundColor: 'var(--p-primary)',
                        borderColor: 'var(--p-primary)',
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
                All Roles
              </button>
              {availableRoles.map((role) => {
                const isActive = selectedRole === role;
                return (
                  <button
                    key={role}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setSelectedRole(isActive ? null : role)}
                    className="min-h-[36px] rounded-full border px-3 py-1 text-xs font-medium"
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
                    {formatSpeakerRoleLabel(role)}
                  </button>
                );
              })}
            </div>

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="min-h-[36px] shrink-0 rounded-lg px-2.5 text-xs font-semibold hover:underline"
                style={{ color: 'var(--p-primary)' }}
              >
                Clear Filters
              </button>
            ) : null}
          </div>

          {availableTracks.length > 0 ? (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                aria-pressed={selectedTrackId === null}
                onClick={() => setSelectedTrackId(null)}
                className="min-h-[34px] shrink-0 rounded-full border px-3 py-1 text-xs font-medium"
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
              {availableTracks.map((track) => {
                const isActive = selectedTrackId === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setSelectedTrackId(isActive ? null : track.id)}
                    className="min-h-[34px] shrink-0 rounded-full border px-3 py-1 text-xs font-medium"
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
      )}

      {/* Results count */}
      {!scheduleQuery.isLoading && !scheduleQuery.isError && speakers.length > 0 ? (
        <p className="text-xs font-medium" style={{ color: 'var(--p-text-muted)' }}>
          {filteredSpeakers.length} {filteredSpeakers.length === 1 ? 'speaker' : 'speakers'}
        </p>
      ) : null}

      {/* Content states */}
      {scheduleQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3" aria-label="Loading speakers">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <div key={item} className="p-card animate-pulse flex items-center gap-3 p-4">
              <div className="h-11 w-11 shrink-0 rounded-full bg-[var(--p-border)]" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-3/4 rounded bg-[var(--p-border)]" />
                <div className="h-3 w-1/2 rounded bg-[var(--p-border)]" />
              </div>
            </div>
          ))}
        </div>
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
              Could not load speakers
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
              {scheduleQuery.error instanceof ParticipantApiError
                ? scheduleQuery.error.message
                : 'Unable to fetch the speaker directory right now.'}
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
      ) : speakers.length === 0 ? (
        <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{ backgroundColor: 'var(--p-primary-light)', color: 'var(--p-primary)' }}
          >
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1 max-w-sm">
            <h2 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
              Speaker Directory Coming Soon
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
              Speakers will appear here once sessions are published in the conference programme.
            </p>
          </div>
        </div>
      ) : filteredSpeakers.length === 0 ? (
        <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
          <Search className="h-8 w-8" style={{ color: 'var(--p-text-muted)' }} aria-hidden="true" />
          <div className="space-y-1 max-w-sm">
            <h2 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
              No Speakers Found
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
              No programme speakers match your current search or filters.
            </p>
          </div>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="p-btn-secondary mt-1 px-4 py-2 text-xs font-semibold"
            >
              Clear Filters
            </button>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filteredSpeakers.map((speaker) => {
            const primaryRole = speaker.roles.find((r) => r !== 'MODERATOR') ?? speaker.roles[0];
            return (
              <button
                key={speaker.id}
                type="button"
                onClick={() => openSpeakerProfile(speaker.id)}
                className="p-card flex min-w-0 max-w-full items-start gap-3 overflow-hidden p-4 text-left transition-shadow hover:shadow-md"
              >
                <SpeakerAvatar name={speaker.name} photoUrl={speaker.photoUrl} size="md" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="min-w-0">
                    <h2
                      className="truncate text-sm font-bold"
                      style={{ color: 'var(--p-text-primary)' }}
                    >
                      {speaker.name}
                    </h2>
                    {speaker.affiliation || speaker.designation ? (
                      <p
                        className="truncate text-xs"
                        style={{ color: 'var(--p-text-secondary)' }}
                      >
                        {[speaker.designation, speaker.affiliation].filter(Boolean).join(' · ')}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {primaryRole ? (
                      <span
                        className="inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor: 'var(--p-primary-light)',
                          color: 'var(--p-primary)',
                        }}
                      >
                        {formatSpeakerRoleLabel(primaryRole)}
                      </span>
                    ) : null}
                    <span
                      className="text-[11px] font-medium"
                      style={{ color: 'var(--p-text-muted)' }}
                    >
                      {speaker.sessions.length}{' '}
                      {speaker.sessions.length === 1 ? 'session' : 'sessions'}
                    </span>
                  </div>
                </div>
                <ChevronRight
                  className="mt-1 h-4 w-4 shrink-0"
                  style={{ color: 'var(--p-text-muted)' }}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Speaker Detail Modal / Sheet */}
      {selectedSpeakerIdParam ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="speaker-profile-title"
          onClick={closeSpeakerProfile}
        >
          <div
            className="p-safe-bottom flex max-h-[86dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border shadow-xl sm:rounded-2xl"
            style={{
              backgroundColor: 'var(--p-surface)',
              borderColor: 'var(--p-border)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              className="flex items-start justify-between gap-3 border-b px-5 py-4"
              style={{ borderColor: 'var(--p-border)' }}
            >
              {selectedSpeaker ? (
                <div className="flex items-center gap-3 min-w-0">
                  <SpeakerAvatar
                    name={selectedSpeaker.name}
                    photoUrl={selectedSpeaker.photoUrl}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <h2
                      id="speaker-profile-title"
                      className="truncate text-base font-bold"
                      style={{ color: 'var(--p-text-primary)' }}
                    >
                      {selectedSpeaker.name}
                    </h2>
                    {selectedSpeaker.designation || selectedSpeaker.affiliation ? (
                      <p
                        className="mt-0.5 text-xs leading-snug"
                        style={{ color: 'var(--p-text-secondary)' }}
                      >
                        {[selectedSpeaker.designation, selectedSpeaker.affiliation]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    ) : null}
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {selectedSpeaker.roles.map((role) => (
                        <ParticipantBadge
                          key={role}
                          label={formatSpeakerRoleLabel(role)}
                          variant={role === 'MODERATOR' ? 'primary' : 'neutral'}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <h2
                  id="speaker-profile-title"
                  className="text-base font-bold"
                  style={{ color: 'var(--p-text-primary)' }}
                >
                  Speaker Profile
                </h2>
              )}

              <button
                type="button"
                onClick={closeSpeakerProfile}
                aria-label="Close speaker profile"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border"
                style={{
                  borderColor: 'var(--p-border)',
                  color: 'var(--p-text-secondary)',
                }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Body: Speaker Sessions */}
            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
              {!selectedSpeaker && !scheduleQuery.isLoading ? (
                <div className="py-6 text-center space-y-2">
                  <p className="text-sm font-semibold" style={{ color: 'var(--p-text-primary)' }}>
                    Speaker Not Found
                  </p>
                  <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                    This speaker has no published sessions in {activeConference?.name}.
                  </p>
                </div>
              ) : (
                <>
                  <h3
                    className="text-xs font-bold uppercase tracking-wider"
                    style={{ color: 'var(--p-text-muted)' }}
                  >
                    Programme Sessions ({speakerSessionsForModal.length})
                  </h3>

                  {speakerScheduleQuery.isLoading && speakerSessionsForModal.length === 0 ? (
                    <div className="space-y-2">
                      {[1, 2].map((n) => (
                        <div key={n} className="h-20 animate-pulse rounded-xl bg-[var(--p-surface-subtle)]" />
                      ))}
                    </div>
                  ) : speakerSessionsForModal.length === 0 ? (
                    <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                      No published sessions found for this speaker.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {speakerSessionsForModal.map(({ session, role, isModerator }) => {
                        const tz = session.timezone || conferenceTimezone;
                        const timeRange = formatSessionTimeRange(
                          session.startTime,
                          session.endTime,
                          tz,
                        );
                        const dateStr = session.sessionDate
                          ? formatConferenceDate(session.sessionDate, tz)
                          : null;

                        return (
                          <Link
                            key={session.id}
                            href={`/app/schedule/${encodeURIComponent(session.id)}`}
                            className="block rounded-xl border p-3.5 transition-colors hover:border-indigo-400"
                            style={{
                              backgroundColor: 'var(--p-background)',
                              borderColor: 'var(--p-border)',
                            }}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {session.track ? (
                                    <span
                                      className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                                      style={{
                                        backgroundColor: 'var(--p-primary-light)',
                                        color: 'var(--p-primary)',
                                      }}
                                    >
                                      {session.track.name}
                                    </span>
                                  ) : null}
                                  <span
                                    className="rounded border px-1.5 py-0.5 text-[10px] font-medium"
                                    style={{
                                      borderColor: 'var(--p-border)',
                                      color: 'var(--p-text-secondary)',
                                    }}
                                  >
                                    {isModerator ? 'Moderator' : formatSpeakerRoleLabel(role)}
                                  </span>
                                  <span
                                    className="text-[10px] font-medium"
                                    style={{ color: 'var(--p-text-muted)' }}
                                  >
                                    {formatSessionTypeLabel(session.sessionType)}
                                  </span>
                                </div>
                                <p
                                  className="text-sm font-bold leading-snug"
                                  style={{ color: 'var(--p-text-primary)' }}
                                >
                                  {session.title}
                                </p>
                                <div
                                  className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
                                  style={{ color: 'var(--p-text-secondary)' }}
                                >
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>
                                      {dateStr ? `${dateStr} · ` : ''}
                                      {timeRange}
                                    </span>
                                  </span>
                                  {session.room ? (
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>{session.room.name}</span>
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                              <ChevronRight
                                className="mt-1 h-4 w-4 shrink-0"
                                style={{ color: 'var(--p-text-muted)' }}
                                aria-hidden="true"
                              />
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function ParticipantPeoplePage() {
  return (
    <ParticipantAppShell activeTab="people">
      <Suspense fallback={<ParticipantLoadingScreen message="Loading speakers..." />}>
        <PeoplePageContent />
      </Suspense>
    </ParticipantAppShell>
  );
}
