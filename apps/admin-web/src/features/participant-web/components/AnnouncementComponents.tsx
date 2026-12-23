'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Megaphone,
} from 'lucide-react';
import type {
  AnnouncementPriority,
  ParticipantAnnouncementItem,
} from '../api/participant-announcements';
import { ParticipantBadge, type ParticipantBadgeVariant } from './ParticipantPrimitives';
import {
  formatConferenceDate,
  formatSessionTime,
} from '../utils/schedule-time';

function getPriorityMeta(priority: AnnouncementPriority): {
  label: string;
  variant: ParticipantBadgeVariant;
} {
  switch (priority) {
    case 'URGENT':
      return { label: 'Urgent', variant: 'error' };
    case 'IMPORTANT':
      return { label: 'Important', variant: 'warning' };
    case 'NORMAL':
    default:
      return { label: 'Notice', variant: 'neutral' };
  }
}

export function AnnouncementPriorityBadge({
  priority,
}: {
  priority: AnnouncementPriority;
}) {
  const meta = getPriorityMeta(priority);
  return <ParticipantBadge label={meta.label} variant={meta.variant} />;
}

export function UrgentUnreadBanner({
  urgentAnnouncements,
}: {
  urgentAnnouncements: ParticipantAnnouncementItem[];
}) {
  if (urgentAnnouncements.length === 0) return null;
  const topUrgent = urgentAnnouncements[0]!;

  return (
    <Link
      href={`/app/announcements/${encodeURIComponent(topUrgent.id)}`}
      className="flex items-start justify-between gap-3 rounded-xl border px-4 py-3 transition-colors hover:opacity-95"
      style={{
        backgroundColor: 'var(--p-error-light)',
        borderColor: 'var(--p-error)',
      }}
      aria-label={`Urgent unread announcement: ${topUrgent.title}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <AlertTriangle
          className="mt-0.5 h-4 w-4 shrink-0"
          style={{ color: 'var(--p-error-text)' }}
          aria-hidden="true"
        />
        <div className="min-w-0">
          <p className="text-xs font-bold" style={{ color: 'var(--p-error-text)' }}>
            Urgent Notice
            {urgentAnnouncements.length > 1
              ? ` (${urgentAnnouncements.length} unread)`
              : ''}
          </p>
          <p
            className="mt-0.5 truncate text-xs font-semibold"
            style={{ color: 'var(--p-text-primary)' }}
          >
            {topUrgent.title}
          </p>
        </div>
      </div>

      <span
        className="inline-flex shrink-0 items-center gap-0.5 self-center text-xs font-semibold"
        style={{ color: 'var(--p-error-text)' }}
      >
        <span>Open</span>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    </Link>
  );
}

export function AnnouncementListItem({
  announcement,
  timeZone,
}: {
  announcement: ParticipantAnnouncementItem;
  timeZone: string;
}) {
  const isUnread = announcement.readAt === null;
  const isUrgent = announcement.priority === 'URGENT';
  const isImportant = announcement.priority === 'IMPORTANT';

  const dateLabel = formatConferenceDate(announcement.publishedAt, timeZone);
  const timeLabel = formatSessionTime(announcement.publishedAt, timeZone);
  const previewText = announcement.summary?.trim() || announcement.body;

  const accentBorderStyle = isUrgent
    ? { borderLeftWidth: '4px', borderLeftColor: 'var(--p-error)' }
    : isImportant
      ? { borderLeftWidth: '4px', borderLeftColor: 'var(--p-warning)' }
      : undefined;

  return (
    <Link
      href={`/app/announcements/${encodeURIComponent(announcement.id)}`}
      className="p-card group flex min-w-0 max-w-full flex-col justify-between gap-3 overflow-hidden p-4 transition-shadow hover:shadow-md"
      style={accentBorderStyle}
      aria-label={`${isUnread ? 'Unread' : 'Read'} announcement: ${announcement.title}`}
    >
      <div className="space-y-2 min-w-0">
        {/* Top Row: Unread indicator + Priority + Date */}
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            {isUnread ? (
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: 'var(--p-primary)' }}
                aria-hidden="true"
              />
            ) : null}
            <AnnouncementPriorityBadge priority={announcement.priority} />
            <span
              className="text-[11px] font-semibold"
              style={{
                color: isUnread ? 'var(--p-primary)' : 'var(--p-text-muted)',
              }}
            >
              {isUnread ? 'Unread' : 'Read'}
            </span>
          </div>

          <span
            className="text-[11px] font-medium"
            style={{ color: 'var(--p-text-muted)' }}
          >
            {dateLabel} · {timeLabel}
          </span>
        </div>

        {/* Title */}
        <h2
          className={`line-clamp-2 text-[15px] leading-snug group-hover:underline ${
            isUnread ? 'font-bold' : 'font-semibold'
          }`}
          style={{ color: 'var(--p-text-primary)' }}
        >
          {announcement.title}
        </h2>

        {/* Preview */}
        <p
          className="line-clamp-2 text-xs leading-relaxed"
          style={{ color: 'var(--p-text-secondary)' }}
        >
          {previewText}
        </p>
      </div>

      {/* Footer */}
      <div
        className="flex items-center justify-between gap-2 border-t pt-2.5 min-w-0"
        style={{ borderColor: 'var(--p-border)' }}
      >
        <div className="min-w-0 text-[11px]" style={{ color: 'var(--p-text-muted)' }}>
          {announcement.expiresAt ? (
            <span className="inline-flex items-center gap-1 truncate">
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">
                Valid until {formatConferenceDate(announcement.expiresAt, timeZone)}
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1">
              <Megaphone className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Official notice</span>
            </span>
          )}
        </div>

        <span
          className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold"
          style={{ color: isUnread ? 'var(--p-primary)' : 'var(--p-text-secondary)' }}
        >
          {isUnread ? (
            <span>Read notice</span>
          ) : (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Viewed</span>
            </>
          )}
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

export function AnnouncementListSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2" aria-label="Loading announcements">
      {[1, 2, 3, 4].map((item) => (
        <div key={item} className="p-card animate-pulse space-y-3 p-4">
          <div className="flex items-center justify-between">
            <div className="h-5 w-24 rounded bg-[var(--p-border)]" />
            <div className="h-4 w-28 rounded bg-[var(--p-border)]" />
          </div>
          <div className="h-5 w-4/5 rounded bg-[var(--p-border)]" />
          <div className="h-4 w-full rounded bg-[var(--p-border)]" />
          <div className="h-4 w-1/3 rounded bg-[var(--p-border)] pt-1" />
        </div>
      ))}
    </div>
  );
}

export function AnnouncementDetailSkeleton() {
  return (
    <div className="p-card animate-pulse space-y-4 p-5" aria-label="Loading announcement">
      <div className="flex items-center gap-2">
        <div className="h-5 w-20 rounded bg-[var(--p-border)]" />
        <div className="h-5 w-16 rounded bg-[var(--p-border)]" />
      </div>
      <div className="h-7 w-3/4 rounded bg-[var(--p-border)]" />
      <div className="h-4 w-56 rounded bg-[var(--p-border)]" />
      <div className="space-y-2 border-t pt-4" style={{ borderColor: 'var(--p-border)' }}>
        <div className="h-4 w-full rounded bg-[var(--p-border)]" />
        <div className="h-4 w-full rounded bg-[var(--p-border)]" />
        <div className="h-4 w-2/3 rounded bg-[var(--p-border)]" />
      </div>
    </div>
  );
}

export function AnnouncementTimestampMeta({
  publishedAt,
  expiresAt,
  timeZone,
}: {
  publishedAt: string;
  expiresAt: string | null;
  timeZone: string;
}) {
  return (
    <div className="space-y-1.5 text-xs" style={{ color: 'var(--p-text-secondary)' }}>
      <div className="flex items-center gap-1.5">
        <Calendar className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--p-primary)' }} aria-hidden="true" />
        <span>
          Published on {formatConferenceDate(publishedAt, timeZone)} at{' '}
          {formatSessionTime(publishedAt, timeZone)} ({timeZone})
        </span>
      </div>
      {expiresAt ? (
        <div className="flex items-center gap-1.5" style={{ color: 'var(--p-warning-text)' }}>
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            Active until {formatConferenceDate(expiresAt, timeZone)} at{' '}
            {formatSessionTime(expiresAt, timeZone)}
          </span>
        </div>
      ) : null}
    </div>
  );
}
