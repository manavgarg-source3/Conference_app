'use client';

import Link from 'next/link';
import {
  AlertCircle,
  Bell,
  BellOff,
  CheckCircle2,
  ChevronRight,
  Clock,
  Info,
  ShieldAlert,
  X,
} from 'lucide-react';
import type {
  ParticipantNotificationItem,
  ParticipantNotificationType,
} from '../api/participant-notifications';
import { resolveNotificationDeepLink } from '../utils/notification-deep-links';
import { ParticipantBadge, type ParticipantBadgeVariant } from './ParticipantPrimitives';
import { formatConferenceDate, formatSessionTime } from '../utils/schedule-time';

export const NOTIFICATION_TYPE_FILTERS: Array<{
  value: ParticipantNotificationType | null;
  label: string;
}> = [
  { value: null, label: 'All Types' },
  { value: 'ANNOUNCEMENT', label: 'Announcements' },
  { value: 'SCHEDULE_UPDATE', label: 'Schedule' },
  { value: 'SESSION_REMINDER', label: 'Reminders' },
  { value: 'TRANSPORT_ALERT', label: 'Transport' },
  { value: 'SUPPORT_TICKET', label: 'Support' },
  { value: 'SURVEY_INVITE', label: 'Surveys' },
  { value: 'CERTIFICATE', label: 'Certificates' },
  { value: 'EMERGENCY', label: 'Emergency' },
];

export function formatNotificationTypeLabel(type: ParticipantNotificationType): string {
  switch (type) {
    case 'ANNOUNCEMENT':
      return 'Announcement';
    case 'SCHEDULE_UPDATE':
      return 'Schedule';
    case 'SESSION_REMINDER':
      return 'Reminder';
    case 'TRANSPORT_ALERT':
      return 'Transport';
    case 'SUPPORT_TICKET':
      return 'Support';
    case 'SURVEY_INVITE':
      return 'Survey';
    case 'REGISTRATION':
      return 'Registration';
    case 'CERTIFICATE':
      return 'Certificate';
    case 'VENUE':
      return 'Venue';
    case 'EMERGENCY':
      return 'Emergency';
    case 'GENERAL':
    default:
      return 'General';
  }
}

export function getNotificationTypeVariant(
  type: ParticipantNotificationType,
): ParticipantBadgeVariant {
  switch (type) {
    case 'ANNOUNCEMENT':
    case 'SUPPORT_TICKET':
      return 'primary';
    case 'SCHEDULE_UPDATE':
    case 'SESSION_REMINDER':
      return 'warning';
    case 'EMERGENCY':
    case 'TRANSPORT_ALERT':
      return 'error';
    case 'SURVEY_INVITE':
    case 'CERTIFICATE':
    case 'REGISTRATION':
      return 'success';
    case 'VENUE':
    case 'GENERAL':
    default:
      return 'neutral';
  }
}

export function NotificationPushStatusBanner() {
  return (
    <div
      className="flex items-start gap-2.5 rounded-xl border px-3.5 py-3"
      style={{
        backgroundColor: 'var(--p-surface)',
        borderColor: 'var(--p-border)',
      }}
      role="status"
      aria-label="Browser push notification availability"
    >
      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
        style={{
          backgroundColor: 'var(--p-surface-subtle)',
          color: 'var(--p-text-secondary)',
        }}
      >
        <BellOff className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-xs font-bold" style={{ color: 'var(--p-text-primary)' }}>
          Browser Web Push Unavailable
        </p>
        <p className="text-[11px] leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
          In-app notifications are active below. Background browser push notifications are not configured in the current backend (VAPID Web Push subscription support is required; on iPhone/iPad, Web Push also requires adding the app to your Home Screen).
        </p>
      </div>
    </div>
  );
}

export function NotificationListItem({
  notification,
  activeConferenceId,
  timeZone,
  onSelect,
}: {
  notification: ParticipantNotificationItem;
  activeConferenceId: string | undefined;
  timeZone: string;
  onSelect: (notification: ParticipantNotificationItem) => void;
}) {
  const isUnread = notification.readAt === null;
  const isUrgent = notification.priority === 'URGENT';
  const dateLabel = formatConferenceDate(notification.createdAt, timeZone);
  const timeLabel = formatSessionTime(notification.createdAt, timeZone);
  const deepLink = resolveNotificationDeepLink(notification, activeConferenceId);

  return (
    <button
      type="button"
      onClick={() => onSelect(notification)}
      className="p-card group flex w-full min-w-0 max-w-full flex-col justify-between gap-2.5 overflow-hidden p-4 text-left transition-shadow hover:shadow-md"
      style={
        isUrgent
          ? { borderLeftWidth: '4px', borderLeftColor: 'var(--p-error)' }
          : undefined
      }
      aria-label={`${isUnread ? 'Unread' : 'Read'} notification: ${notification.title}`}
    >
      <div className="w-full space-y-2 min-w-0">
        {/* Top Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {isUnread ? (
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: 'var(--p-primary)' }}
                aria-hidden="true"
              />
            ) : null}
            <ParticipantBadge
              label={formatNotificationTypeLabel(notification.type)}
              variant={getNotificationTypeVariant(notification.type)}
            />
            {notification.priority === 'URGENT' ? (
              <ParticipantBadge label="Urgent" variant="error" />
            ) : notification.priority === 'HIGH' ? (
              <ParticipantBadge label="High" variant="warning" />
            ) : null}
            <span
              className="text-[11px] font-semibold"
              style={{
                color: isUnread ? 'var(--p-primary)' : 'var(--p-text-muted)',
              }}
            >
              {isUnread ? 'Unread' : 'Read'}
            </span>
          </div>

          <span className="text-[11px] font-medium" style={{ color: 'var(--p-text-muted)' }}>
            {dateLabel} · {timeLabel}
          </span>
        </div>

        {/* Title */}
        <h2
          className={`line-clamp-2 text-[15px] leading-snug ${
            isUnread ? 'font-bold' : 'font-semibold'
          }`}
          style={{ color: 'var(--p-text-primary)' }}
        >
          {notification.title}
        </h2>

        {/* Body Preview */}
        <p
          className="line-clamp-2 text-xs leading-relaxed"
          style={{ color: 'var(--p-text-secondary)' }}
        >
          {notification.body}
        </p>
      </div>

      {/* Footer */}
      <div
        className="flex w-full items-center justify-between gap-2 border-t pt-2 min-w-0"
        style={{ borderColor: 'var(--p-border)' }}
      >
        <span
          className="truncate text-[11px] font-medium"
          style={{ color: 'var(--p-text-muted)' }}
        >
          {deepLink.status === 'resolved'
            ? deepLink.label
            : isUnread
              ? 'Tap to read details'
              : 'Viewed'}
        </span>
        <span
          className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold"
          style={{ color: isUnread ? 'var(--p-primary)' : 'var(--p-text-secondary)' }}
        >
          <span>Open</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
    </button>
  );
}

export function NotificationDetailModal({
  notification,
  activeConferenceId,
  conferenceName,
  timeZone,
  isMarkingRead,
  readError,
  onRetryMarkRead,
  onClose,
}: {
  notification: ParticipantNotificationItem;
  activeConferenceId: string | undefined;
  conferenceName?: string | null;
  timeZone: string;
  isMarkingRead: boolean;
  readError: string | null;
  onRetryMarkRead: (id: string) => void;
  onClose: () => void;
}) {
  const isUnread = notification.readAt === null;
  const deepLink = resolveNotificationDeepLink(notification, activeConferenceId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notification-detail-title"
      onClick={onClose}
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
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <ParticipantBadge
              label={formatNotificationTypeLabel(notification.type)}
              variant={getNotificationTypeVariant(notification.type)}
            />
            {isUnread ? (
              <ParticipantBadge
                label={isMarkingRead ? 'Marking Read...' : 'Unread'}
                variant="primary"
              />
            ) : (
              <ParticipantBadge label="Read" variant="success" />
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close notification"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border"
            style={{
              borderColor: 'var(--p-border)',
              color: 'var(--p-text-secondary)',
            }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {readError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
              style={{
                backgroundColor: 'var(--p-error-light)',
                borderColor: 'var(--p-error)',
                color: 'var(--p-error-text)',
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{readError}</span>
              </div>
              <button
                type="button"
                disabled={isMarkingRead}
                onClick={() => onRetryMarkRead(notification.id)}
                className="shrink-0 rounded-lg border px-2.5 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--p-surface)',
                  borderColor: 'var(--p-error)',
                  color: 'var(--p-error-text)',
                }}
              >
                Retry Mark as Read
              </button>
            </div>
          ) : null}

          <div className="space-y-2">
            <h2
              id="notification-detail-title"
              className="text-lg font-bold leading-snug"
              style={{ color: 'var(--p-text-primary)' }}
            >
              {notification.title}
            </h2>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ color: 'var(--p-text-secondary)' }}>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" style={{ color: 'var(--p-primary)' }} aria-hidden="true" />
                <span>
                  {formatConferenceDate(notification.createdAt, timeZone)} at{' '}
                  {formatSessionTime(notification.createdAt, timeZone)} ({timeZone})
                </span>
              </span>
              {conferenceName ? <span>· {conferenceName}</span> : null}
            </div>
          </div>

          <div
            className="border-t pt-3.5"
            style={{ borderColor: 'var(--p-border)' }}
          >
            <p
              className="whitespace-pre-line break-words text-sm leading-relaxed"
              style={{ color: 'var(--p-text-secondary)' }}
            >
              {notification.body}
            </p>
          </div>

          {!isUnread && notification.readAt ? (
            <div
              className="inline-flex items-center gap-1.5 text-xs font-medium"
              style={{ color: 'var(--p-success-text)' }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Confirmed read at {formatSessionTime(notification.readAt, timeZone)}
              </span>
            </div>
          ) : null}

          {deepLink.status === 'blocked' ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border p-3 text-xs"
              style={{
                backgroundColor: 'var(--p-warning-light)',
                borderColor: 'var(--p-warning)',
                color: 'var(--p-warning-text)',
              }}
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{deepLink.reason}</span>
            </div>
          ) : null}

          {deepLink.status === 'resolved' && deepLink.isPlannedFallback ? (
            <div
              className="flex items-start gap-2 rounded-xl border p-3 text-xs"
              style={{
                backgroundColor: 'var(--p-surface-subtle)',
                borderColor: 'var(--p-border)',
                color: 'var(--p-text-secondary)',
              }}
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                This destination module is scheduled for an upcoming step and opens a preview status page.
              </span>
            </div>
          ) : null}
        </div>

        {/* Footer CTA */}
        <div
          className="flex flex-wrap items-center justify-end gap-2 border-t px-5 py-3.5"
          style={{ borderColor: 'var(--p-border)' }}
        >
          {isUnread && !readError ? (
            <button
              type="button"
              disabled={isMarkingRead}
              onClick={() => onRetryMarkRead(notification.id)}
              className="p-btn-secondary px-4 py-2 text-xs font-semibold"
            >
              {isMarkingRead ? 'Marking Read...' : 'Mark as Read'}
            </button>
          ) : null}

          {deepLink.status === 'resolved' ? (
            <Link
              href={deepLink.href}
              onClick={onClose}
              className="p-btn-primary inline-flex min-h-[40px] items-center gap-1.5 px-4 py-2 text-xs font-semibold"
            >
              <span>{deepLink.label}</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="p-btn-primary min-h-[40px] px-4 py-2 text-xs font-semibold"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function NotificationListSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2" aria-label="Loading notifications">
      {[1, 2, 3, 4].map((item) => (
        <div key={item} className="p-card animate-pulse space-y-3 p-4">
          <div className="flex items-center justify-between">
            <div className="h-5 w-24 rounded bg-slate-200" />
            <div className="h-4 w-28 rounded bg-slate-200" />
          </div>
          <div className="h-5 w-4/5 rounded bg-slate-200" />
          <div className="h-4 w-full rounded bg-slate-200" />
          <div className="h-4 w-1/3 rounded bg-slate-200 pt-1" />
        </div>
      ))}
    </div>
  );
}
