'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Megaphone,
  RefreshCw,
} from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import {
  AnnouncementListItem,
  AnnouncementListSkeleton,
  UrgentUnreadBanner,
} from '@/features/participant-web/components/AnnouncementComponents';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';
import { useParticipantHubCounts } from '@/features/participant-web/api/participant-hub';
import { useParticipantAnnouncements } from '@/features/participant-web/hooks/useParticipantAnnouncements';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';

type ReadFilter = 'all' | 'unread' | 'read';

function AnnouncementsPageContent() {
  const { user, activeConference } = useParticipantSession();
  const editionId = activeConference?.id;
  const userId = user?.id;
  const timeZone = activeConference?.timezone || 'UTC';

  const [readFilter, setReadFilter] = useState<ReadFilter>('all');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setReadFilter('all');
    setPage(1);
  }, [editionId]);

  const queryParams = useMemo(
    () => ({
      page,
      limit: 20,
      ...(readFilter === 'all' ? {} : { read: readFilter }),
    }),
    [page, readFilter],
  );

  const listQuery = useParticipantAnnouncements(editionId, userId, queryParams);
  const { announcementUnreadCount, refetchAll: refetchCounts } =
    useParticipantHubCounts(editionId);

  const announcements = listQuery.data?.announcements ?? [];
  const pagination = listQuery.data?.pagination;

  const urgentUnread = useMemo(
    () => announcements.filter((a) => a.priority === 'URGENT' && a.readAt === null),
    [announcements],
  );

  const handleSelectFilter = (nextFilter: ReadFilter) => {
    setReadFilter(nextFilter);
    setPage(1);
  };

  const handleRefresh = async () => {
    await Promise.all([listQuery.refetch(), refetchCounts()]);
  };

  const errorMessage =
    listQuery.error instanceof ParticipantApiError
      ? listQuery.error.message
      : 'Unable to load announcements right now. Please try again.';

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1
            className="text-xl font-bold tracking-tight sm:text-2xl"
            style={{ color: 'var(--p-text-primary)' }}
          >
            Announcements
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--p-text-secondary)' }}>
            {activeConference?.name} · Times in {timeZone}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={listQuery.isFetching}
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-[var(--p-surface-subtle)] disabled:opacity-50 sm:min-h-[40px] sm:px-3.5 sm:py-2"
          style={{
            backgroundColor: 'var(--p-surface)',
            borderColor: 'var(--p-border)',
            color: 'var(--p-text-primary)',
          }}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${listQuery.isFetching ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </div>

      {/* Urgent Unread Banner */}
      <UrgentUnreadBanner urgentAnnouncements={urgentUnread} />

      {/* Filter Bar (strictly matching backend read=read|unread parameter) */}
      <div
        className="flex flex-wrap items-center justify-between gap-2"
        role="group"
        aria-label="Filter announcements by read status"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={readFilter === 'all'}
            onClick={() => handleSelectFilter('all')}
            className="min-h-[38px] rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors"
            style={
              readFilter === 'all'
                ? {
                    backgroundColor: 'var(--p-primary)',
                    borderColor: 'var(--p-primary)',
                    color: 'var(--p-text-inverse)',
                  }
                : {
                    backgroundColor: 'var(--p-surface)',
                    borderColor: 'var(--p-border)',
                    color: 'var(--p-text-secondary)',
                  }
            }
          >
            All Notices
          </button>

          <button
            type="button"
            aria-pressed={readFilter === 'unread'}
            aria-label={`Unread Only (${announcementUnreadCount})`}
            onClick={() => handleSelectFilter('unread')}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors"
            style={
              readFilter === 'unread'
                ? {
                    backgroundColor: 'var(--p-primary)',
                    borderColor: 'var(--p-primary)',
                    color: 'var(--p-text-inverse)',
                  }
                : {
                    backgroundColor: 'var(--p-surface)',
                    borderColor: 'var(--p-border)',
                    color: 'var(--p-text-secondary)',
                  }
            }
          >
            <span>Unread Only</span>
            {announcementUnreadCount > 0 ? (
              <span
                className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                style={
                  readFilter === 'unread'
                    ? { backgroundColor: 'rgba(255,255,255,0.22)', color: '#ffffff' }
                    : {
                        backgroundColor: 'var(--p-primary-light)',
                        color: 'var(--p-primary)',
                      }
                }
              >
                {announcementUnreadCount}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            aria-pressed={readFilter === 'read'}
            onClick={() => handleSelectFilter('read')}
            className="min-h-[38px] rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors"
            style={
              readFilter === 'read'
                ? {
                    backgroundColor: 'var(--p-primary)',
                    borderColor: 'var(--p-primary)',
                    color: 'var(--p-text-inverse)',
                  }
                : {
                    backgroundColor: 'var(--p-surface)',
                    borderColor: 'var(--p-border)',
                    color: 'var(--p-text-secondary)',
                  }
            }
          >
            Read
          </button>
        </div>

        {pagination && pagination.total > 0 ? (
          <p className="text-xs font-medium" style={{ color: 'var(--p-text-muted)' }}>
            {pagination.total} {pagination.total === 1 ? 'notice' : 'notices'}
          </p>
        ) : null}
      </div>

      {/* Content */}
      {listQuery.isLoading ? (
        <AnnouncementListSkeleton />
      ) : listQuery.isError ? (
        <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{ backgroundColor: 'var(--p-error-light)', color: 'var(--p-error-text)' }}
          >
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1 max-w-sm">
            <h2 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
              Could not load announcements
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
              {errorMessage}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="p-btn-primary mt-1 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : announcements.length === 0 ? (
        <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{
              backgroundColor:
                readFilter === 'unread' ? 'var(--p-success-light)' : 'var(--p-primary-light)',
              color:
                readFilter === 'unread' ? 'var(--p-success-text)' : 'var(--p-primary)',
            }}
          >
            {readFilter === 'unread' ? (
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Megaphone className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
          <div className="space-y-1 max-w-sm">
            <h2 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
              {readFilter === 'unread'
                ? "You're All Caught Up!"
                : readFilter === 'read'
                  ? 'No Read Announcements'
                  : 'No Announcements Yet'}
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
              {readFilter === 'unread'
                ? 'There are no unread announcements for this conference.'
                : readFilter === 'read'
                  ? 'Announcements you open will appear here.'
                  : 'Official notices and updates from the organizers will appear here once published.'}
            </p>
          </div>
          {readFilter !== 'all' ? (
            <button
              type="button"
              onClick={() => handleSelectFilter('all')}
              className="p-btn-secondary mt-1 px-4 py-2 text-xs font-semibold"
            >
              View All Notices
            </button>
          ) : null}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {announcements.map((announcement) => (
              <AnnouncementListItem
                key={announcement.id}
                announcement={announcement}
                timeZone={timeZone}
              />
            ))}
          </div>

          {pagination && pagination.totalPages > 1 ? (
            <nav
              aria-label="Announcements pagination"
              className="flex items-center justify-between gap-3 border-t pt-3"
              style={{ borderColor: 'var(--p-border)' }}
            >
              <button
                type="button"
                disabled={page <= 1 || listQuery.isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-btn-secondary inline-flex min-h-[38px] items-center gap-1 px-3 py-1.5 text-xs font-semibold disabled:opacity-45"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Previous</span>
              </button>

              <span className="text-xs font-medium" style={{ color: 'var(--p-text-secondary)' }}>
                Page {pagination.page} of {pagination.totalPages}
              </span>

              <button
                type="button"
                disabled={page >= pagination.totalPages || listQuery.isFetching}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="p-btn-secondary inline-flex min-h-[38px] items-center gap-1 px-3 py-1.5 text-xs font-semibold disabled:opacity-45"
              >
                <span>Next</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}

export default function ParticipantAnnouncementsPage() {
  return (
    <ParticipantAppShell activeTab="home">
      <AnnouncementsPageContent />
    </ParticipantAppShell>
  );
}
