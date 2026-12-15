'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Calendar, Clock, LogOut, RefreshCw } from 'lucide-react';
import type { ParticipantMembership } from '@/features/participant-web/api/participant-auth';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import {
  isStaffPortalEligible,
  useParticipantSession,
} from '@/features/participant-web/providers/participant-session-provider';
import {
  ParticipantBadge,
  ParticipantLoadingScreen,
} from '@/features/participant-web/components/ParticipantPrimitives';

function formatDateRange(start: string, end: string): string {
  try {
    const opts: Intl.DateTimeFormatOptions = {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    };
    const s = new Date(start).toLocaleDateString(undefined, opts);
    const e = new Date(end).toLocaleDateString(undefined, opts);
    return `${s} – ${e}`;
  } catch {
    return `${start} – ${end}`;
  }
}

export default function ParticipantConferencesPage() {
  const router = useRouter();
  const { status, user, memberships, logout, selectConference, refreshCurrentUser } =
    useParticipantSession();

  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/app/login');
    }
  }, [status, router]);

  if (status === 'unknown' || status === 'unauthenticated') {
    return <ParticipantLoadingScreen message="Restoring session..." />;
  }

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    setErrorMessage(null);
    try {
      await refreshCurrentUser();
    } catch (err) {
      setErrorMessage(
        err instanceof ParticipantApiError
          ? err.message
          : 'Could not refresh your conferences. Please try again.',
      );
    } finally {
      setRefreshing(false);
    }
  };

  const handleSelect = (membership: ParticipantMembership) => {
    selectConference(membership.id);
    router.push('/app');
  };

  const handleSignOut = async () => {
    await logout();
    router.replace('/app/login');
  };

  return (
    <div className="min-h-[100dvh] flex flex-col">
      {/* Header matching mobile ConferencesScreen, adapted cleanly to tablet/desktop */}
      <header
        className="border-b"
        style={{ backgroundColor: 'var(--p-surface)', borderColor: 'var(--p-border)' }}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <h1
              className="truncate text-xl font-bold tracking-tight sm:text-[22px]"
              style={{ color: 'var(--p-text-primary)' }}
            >
              My Conferences
            </h1>
            <p className="truncate text-[13px] font-medium" style={{ color: 'var(--p-text-secondary)' }}>
              Welcome, {user?.name ?? 'Participant'}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              aria-label="Refresh conferences"
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[10px] border px-3 text-xs font-semibold transition-colors disabled:opacity-60"
              style={{
                borderColor: 'var(--p-border)',
                backgroundColor: 'var(--p-surface)',
                color: 'var(--p-text-secondary)',
              }}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[10px] px-3 text-xs font-semibold transition-colors"
              style={{
                color: 'var(--p-primary)',
                backgroundColor: 'var(--p-primary-light)',
              }}
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 sm:px-6 sm:py-7">
        {errorMessage && (
          <div
            role="alert"
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border px-4 py-3 text-sm"
            style={{
              backgroundColor: 'var(--p-error-light)',
              borderColor: 'var(--p-error)',
              color: 'var(--p-error-text)',
            }}
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={handleRefresh}
              className="font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

        {memberships.length === 0 ? (
          <div className="p-card mx-auto mt-6 max-w-md p-8 text-center">
            <h2 className="text-lg font-bold" style={{ color: 'var(--p-text-primary)' }}>
              No Conferences Found
            </h2>
            <p className="mt-2 text-sm leading-6" style={{ color: 'var(--p-text-secondary)' }}>
              You do not currently have any active conference memberships associated with your
              account.
            </p>
          </div>
        ) : (
          <div className={memberships.length === 1 ? 'mx-auto max-w-[560px]' : 'grid gap-4 md:grid-cols-2'}>
            {memberships.map((item) => {
              const { conference, roles, registrationId, status: memberStatus } = item;
              const staffEligible = isStaffPortalEligible(item);

              return (
                <article
                  key={item.id}
                  className="p-card flex flex-col justify-between p-4 transition-colors sm:p-5"
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <ParticipantBadge label={conference.editionCode} variant="primary" />
                        <ParticipantBadge
                          label={memberStatus}
                          variant={memberStatus === 'ACTIVE' ? 'success' : 'warning'}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelect(item)}
                        aria-label={`Open ${conference.name}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors"
                        style={{
                          backgroundColor: 'var(--p-primary-light)',
                          color: 'var(--p-primary)',
                        }}
                      >
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelect(item)}
                      className="flex min-h-[44px] w-full items-center text-left"
                    >
                      <h2
                        className="text-[17px] font-bold leading-snug hover:underline"
                        style={{ color: 'var(--p-text-primary)' }}
                      >
                        {conference.name}
                      </h2>
                    </button>

                    <dl className="mt-3 space-y-1.5 text-[13px]">
                      <div className="flex items-center gap-2">
                        <Calendar
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: 'var(--p-text-muted)' }}
                          aria-hidden="true"
                        />
                        <dt className="sr-only">Date</dt>
                        <dd style={{ color: 'var(--p-text-secondary)' }}>
                          {formatDateRange(conference.startDate, conference.endDate)}
                        </dd>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: 'var(--p-text-muted)' }}
                          aria-hidden="true"
                        />
                        <dt className="sr-only">Timezone</dt>
                        <dd style={{ color: 'var(--p-text-secondary)' }}>{conference.timezone}</dd>
                      </div>
                    </dl>
                  </div>

                  <div
                    className="mt-4 border-t pt-3.5"
                    style={{ borderColor: 'var(--p-border)' }}
                  >
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <p
                          className="text-[11px] font-medium uppercase tracking-wider"
                          style={{ color: 'var(--p-text-muted)' }}
                        >
                          Registration ID
                        </p>
                        <p
                          className="mt-0.5 text-sm font-semibold"
                          style={{ color: 'var(--p-text-primary)' }}
                        >
                          {registrationId || 'Pending'}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {roles.map((role) => (
                          <ParticipantBadge key={role.code} label={role.name} variant="neutral" />
                        ))}
                        {staffEligible && (
                          <Link
                            href="/dashboard"
                            className="inline-flex items-center rounded-md px-2.5 py-1 text-[11px] font-semibold"
                            style={{
                              backgroundColor: 'var(--p-primary-light)',
                              color: 'var(--p-primary)',
                            }}
                          >
                            Staff Portal
                          </Link>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelect(item)}
                      className="mt-3.5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-semibold text-white transition-colors"
                      style={{ backgroundColor: 'var(--p-primary)' }}
                    >
                      Open Conference
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
