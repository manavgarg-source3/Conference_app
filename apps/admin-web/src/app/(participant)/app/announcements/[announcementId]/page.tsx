'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import {
  AnnouncementDetailSkeleton,
  AnnouncementPriorityBadge,
  AnnouncementTimestampMeta,
} from '@/features/participant-web/components/AnnouncementComponents';
import { ParticipantBadge } from '@/features/participant-web/components/ParticipantPrimitives';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';
import { useParticipantAnnouncementDetail } from '@/features/participant-web/hooks/useParticipantAnnouncements';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';

function AnnouncementDetailContent({ announcementId }: { announcementId: string }) {
  const { user, activeConference } = useParticipantSession();
  const editionId = activeConference?.id;
  const userId = user?.id;
  const timeZone = activeConference?.timezone || 'UTC';

  const {
    announcement,
    isLoading,
    isError,
    error,
    refetch,
    isMarkingRead,
    markReadError,
    retryMarkRead,
  } = useParticipantAnnouncementDetail(editionId, userId, announcementId);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Link
          href="/app/announcements"
          className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold hover:underline"
          style={{ color: 'var(--p-primary)' }}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Announcements</span>
        </Link>
        <AnnouncementDetailSkeleton />
      </div>
    );
  }

  if (isError || !announcement) {
    const isUnavailable =
      error instanceof ParticipantApiError &&
      (error.status === 404 || error.status === 403);
    const errorText =
      error instanceof ParticipantApiError
        ? error.message
        : 'This announcement could not be found, may have expired, or is not available for your registration.';

    return (
      <div className="space-y-4">
        <Link
          href="/app/announcements"
          className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold hover:underline"
          style={{ color: 'var(--p-primary)' }}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Announcements</span>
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
              Announcement Unavailable
            </h1>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
              {isUnavailable
                ? 'This announcement is no longer published, has expired, or is not accessible in this conference edition.'
                : errorText}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {!isUnavailable ? (
              <button
                type="button"
                onClick={() => void refetch()}
                className="p-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            ) : null}
            <Link
              href="/app/announcements"
              className="p-btn-primary px-4 py-2 text-xs font-semibold"
            >
              Return to Announcements
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isUnread = announcement.readAt === null;
  const isUrgent = announcement.priority === 'URGENT';
  const isImportant = announcement.priority === 'IMPORTANT';
  const accentBorderStyle = isUrgent
    ? { borderLeftWidth: '4px', borderLeftColor: 'var(--p-error)' }
    : isImportant
      ? { borderLeftWidth: '4px', borderLeftColor: 'var(--p-warning)' }
      : undefined;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/app/announcements"
          className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold hover:underline"
          style={{ color: 'var(--p-primary)' }}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Announcements</span>
        </Link>
      </div>

      {markReadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs"
          style={{
            backgroundColor: 'var(--p-error-light)',
            borderColor: 'var(--p-error)',
            color: 'var(--p-error-text)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{markReadError}</span>
          </div>
          <button
            type="button"
            onClick={retryMarkRead}
            disabled={isMarkingRead}
            className="shrink-0 rounded-lg border px-3 py-1 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--p-surface)',
              borderColor: 'var(--p-error)',
              color: 'var(--p-error-text)',
            }}
          >
            {isMarkingRead ? 'Saving...' : 'Retry Mark as Read'}
          </button>
        </div>
      ) : null}

      <article className="p-card space-y-4 p-5 sm:p-6" style={accentBorderStyle}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AnnouncementPriorityBadge priority={announcement.priority} />
            {isUnread ? (
              <ParticipantBadge
                label={isMarkingRead ? 'Marking Read...' : 'Unread'}
                variant="primary"
              />
            ) : (
              <ParticipantBadge label="Read" variant="success" />
            )}
          </div>

          {!isUnread && announcement.readAt ? (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-medium"
              style={{ color: 'var(--p-success-text)' }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Confirmed read</span>
            </span>
          ) : null}
        </div>

        <div className="space-y-2">
          <h1
            className="text-xl font-bold leading-snug tracking-tight sm:text-2xl"
            style={{ color: 'var(--p-text-primary)' }}
          >
            {announcement.title}
          </h1>

          <AnnouncementTimestampMeta
            publishedAt={announcement.publishedAt}
            expiresAt={announcement.expiresAt}
            timeZone={timeZone}
          />
        </div>

        {announcement.summary && announcement.summary.trim() !== announcement.body.trim() ? (
          <div
            className="rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--p-background)',
              borderColor: 'var(--p-border)',
            }}
          >
            <p
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--p-text-muted)' }}
            >
              Summary
            </p>
            <p
              className="mt-1 whitespace-pre-line break-words text-sm font-medium leading-relaxed"
              style={{ color: 'var(--p-text-primary)' }}
            >
              {announcement.summary}
            </p>
          </div>
        ) : null}

        <div
          className="border-t pt-4"
          style={{ borderColor: 'var(--p-border)' }}
        >
          <p
            className="whitespace-pre-line break-words text-sm leading-relaxed sm:text-[15px] sm:leading-7"
            style={{ color: 'var(--p-text-secondary)' }}
          >
            {announcement.body}
          </p>
        </div>
      </article>
    </div>
  );
}

export default function ParticipantAnnouncementDetailPage() {
  const params = useParams<{ announcementId: string }>();
  const rawId = params?.announcementId;
  const announcementId = Array.isArray(rawId) ? rawId[0] : (rawId ?? '');

  return (
    <ParticipantAppShell activeTab="home">
      <AnnouncementDetailContent announcementId={decodeURIComponent(announcementId)} />
    </ParticipantAppShell>
  );
}
