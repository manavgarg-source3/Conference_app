'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  Bell,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  X,
} from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import { ParticipantLoadingScreen } from '@/features/participant-web/components/ParticipantPrimitives';
import {
  NOTIFICATION_TYPE_FILTERS,
  NotificationDetailModal,
  NotificationListItem,
  NotificationListSkeleton,
  NotificationPushStatusBanner,
} from '@/features/participant-web/components/NotificationComponents';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';
import { useParticipantHubCounts } from '@/features/participant-web/api/participant-hub';
import type {
  ParticipantNotificationItem,
  ParticipantNotificationType,
} from '@/features/participant-web/api/participant-notifications';
import { useParticipantNotifications } from '@/features/participant-web/hooks/useParticipantNotifications';
import { isValidUuid } from '@/features/participant-web/utils/notification-deep-links';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';

function NotificationsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const deepLinkedId = searchParams.get('notificationId');

  const { user, activeConference } = useParticipantSession();
  const editionId = activeConference?.id;
  const userId = user?.id;
  const timeZone = activeConference?.timezone || 'UTC';

  const [unreadOnly, setUnreadOnly] = useState(false);
  const [selectedType, setSelectedType] = useState<ParticipantNotificationType | null>(null);
  const [page, setPage] = useState(1);
  const [selectedNotificationId, setSelectedNotificationId] = useState<string | null>(null);
  const [deepLinkMissingMessage, setDeepLinkMissingMessage] = useState<string | null>(null);
  const handledDeepLinkRef = useRef<string | null>(null);

  useEffect(() => {
    setUnreadOnly(false);
    setSelectedType(null);
    setPage(1);
    setSelectedNotificationId(null);
    setDeepLinkMissingMessage(null);
    handledDeepLinkRef.current = null;
  }, [editionId]);

  const queryParams = useMemo(
    () => ({
      page,
      limit: 20,
      ...(unreadOnly ? { unreadOnly: true } : {}),
      ...(selectedType ? { type: selectedType } : {}),
    }),
    [page, selectedType, unreadOnly],
  );

  const {
    items,
    total,
    unreadCount,
    totalPages,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
    markAsRead,
    markAllAsRead,
    isMarkingRead,
    isMarkingAllRead,
    readError,
    clearReadError,
  } = useParticipantNotifications(editionId, userId, queryParams);

  const { refetchAll: refetchHubCounts } = useParticipantHubCounts(editionId);

  const selectedNotification = useMemo(
    () =>
      selectedNotificationId
        ? items.find((item) => item.id === selectedNotificationId) ?? null
        : null,
    [items, selectedNotificationId],
  );

  const handleOpenNotification = useCallback(
    (notification: ParticipantNotificationItem) => {
      setSelectedNotificationId(notification.id);
      if (notification.readAt === null) {
        void markAsRead(notification.id);
      }
    },
    [markAsRead],
  );

  const handleCloseDetail = useCallback(() => {
    setSelectedNotificationId(null);
    if (deepLinkedId) {
      router.replace('/app/notifications', { scroll: false });
    }
  }, [deepLinkedId, router]);

  // Support cold-start / launch URL ?notificationId=<uuid> cleanly
  useEffect(() => {
    if (!deepLinkedId || handledDeepLinkRef.current === deepLinkedId) return;

    if (!isValidUuid(deepLinkedId)) {
      handledDeepLinkRef.current = deepLinkedId;
      setDeepLinkMissingMessage('The requested notification link contains an invalid identifier.');
      return;
    }

    if (isLoading) return;
    handledDeepLinkRef.current = deepLinkedId;

    const match = items.find((item) => item.id === deepLinkedId);
    if (match) {
      setDeepLinkMissingMessage(null);
      handleOpenNotification(match);
    } else {
      setDeepLinkMissingMessage(
        'The linked notification was not found on this page or belongs to another conference edition.',
      );
    }
  }, [deepLinkedId, handleOpenNotification, isLoading, items]);

  useEffect(() => {
    if (!selectedNotificationId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseDetail();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCloseDetail, selectedNotificationId]);

  const handleRefresh = async () => {
    await Promise.all([refetch(), refetchHubCounts()]);
  };

  const errorMessage =
    error instanceof ParticipantApiError
      ? error.message
      : 'Unable to load your notifications right now. Please try again.';

  const hasActiveFilters = unreadOnly || selectedType !== null;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1
            className="text-xl font-bold tracking-tight sm:text-2xl"
            style={{ color: 'var(--p-text-primary)' }}
          >
            Notification Centre
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--p-text-secondary)' }}>
            {activeConference?.name} · Times in {timeZone}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={() => void markAllAsRead()}
              disabled={isMarkingAllRead}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 sm:min-h-[40px]"
              style={{
                backgroundColor: 'var(--p-primary-light)',
                borderColor: 'var(--p-primary)',
                color: 'var(--p-primary)',
              }}
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isMarkingAllRead ? 'Updating...' : 'Mark All Read'}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={isFetching}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-[var(--p-surface-subtle)] disabled:opacity-50 sm:min-h-[40px]"
            style={{
              backgroundColor: 'var(--p-surface)',
              borderColor: 'var(--p-border)',
              color: 'var(--p-text-primary)',
            }}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Browser Web Push Status & Opt-In Controls */}
      <NotificationPushStatusBanner userId={userId} />

      {/* Read/Unread Tabs + Type Filter Chips (strictly backend-supported params) */}
      <div className="space-y-2.5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Filter notifications by read status"
          >
            <button
              type="button"
              aria-pressed={!unreadOnly}
              onClick={() => {
                setUnreadOnly(false);
                setPage(1);
              }}
              className="min-h-[38px] rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors"
              style={
                !unreadOnly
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
              All
            </button>

            <button
              type="button"
              aria-pressed={unreadOnly}
              aria-label={`Unread Only (${unreadCount})`}
              onClick={() => {
                setUnreadOnly(true);
                setPage(1);
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors"
              style={
                unreadOnly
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
              {unreadCount > 0 ? (
                <span
                  className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                  style={
                    unreadOnly
                      ? { backgroundColor: 'rgba(255,255,255,0.22)', color: '#ffffff' }
                      : {
                          backgroundColor: 'var(--p-primary-light)',
                          color: 'var(--p-primary)',
                        }
                  }
                >
                  {unreadCount}
                </span>
              ) : null}
            </button>
          </div>

          {total > 0 ? (
            <p className="text-xs font-medium" style={{ color: 'var(--p-text-muted)' }}>
              {total} {total === 1 ? 'notification' : 'notifications'}
            </p>
          ) : null}
        </div>

        <div
          className="flex items-center gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="group"
          aria-label="Filter notifications by category"
        >
          {NOTIFICATION_TYPE_FILTERS.map((item) => {
            const isActive = selectedType === item.value;
            return (
              <button
                key={item.label}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  setSelectedType(item.value);
                  setPage(1);
                }}
                className="min-h-[34px] shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors"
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
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Missing deep-link or read mutation error banner */}
      {deepLinkMissingMessage ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs"
          style={{
            backgroundColor: 'var(--p-warning-light)',
            borderColor: 'var(--p-warning)',
            color: 'var(--p-warning-text)',
          }}
        >
          <span>{deepLinkMissingMessage}</span>
          <button
            type="button"
            onClick={() => setDeepLinkMissingMessage(null)}
            aria-label="Dismiss notice"
            className="shrink-0 rounded p-1"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {readError && !selectedNotification ? (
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
            <span>{readError}</span>
          </div>
          <button
            type="button"
            onClick={clearReadError}
            aria-label="Dismiss error"
            className="shrink-0 rounded p-1"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Content */}
      {isLoading ? (
        <NotificationListSkeleton />
      ) : isError ? (
        <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{ backgroundColor: 'var(--p-error-light)', color: 'var(--p-error-text)' }}
          >
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1 max-w-sm">
            <h2 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
              Could not load notifications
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
      ) : items.length === 0 ? (
        <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{
              backgroundColor: unreadOnly ? 'var(--p-success-light)' : 'var(--p-primary-light)',
              color: unreadOnly ? 'var(--p-success-text)' : 'var(--p-primary)',
            }}
          >
            {unreadOnly ? (
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Bell className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
          <div className="space-y-1 max-w-sm">
            <h2 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
              {unreadOnly
                ? "You're All Caught Up!"
                : selectedType
                  ? 'No Matching Notifications'
                  : 'No Notifications Yet'}
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
              {unreadOnly
                ? 'All notifications for this conference have been read.'
                : selectedType
                  ? 'No notifications were found for this category.'
                  : 'Session reminders, schedule changes, and organizer alerts will appear here.'}
            </p>
          </div>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={() => {
                setUnreadOnly(false);
                setSelectedType(null);
                setPage(1);
              }}
              className="p-btn-secondary mt-1 px-4 py-2 text-xs font-semibold"
            >
              View All Notifications
            </button>
          ) : null}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {items.map((item) => (
              <NotificationListItem
                key={item.id}
                notification={item}
                activeConferenceId={editionId}
                timeZone={timeZone}
                onSelect={handleOpenNotification}
              />
            ))}
          </div>

          {totalPages > 1 ? (
            <nav
              aria-label="Notifications pagination"
              className="flex items-center justify-between gap-3 border-t pt-3"
              style={{ borderColor: 'var(--p-border)' }}
            >
              <button
                type="button"
                disabled={page <= 1 || isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-btn-secondary inline-flex min-h-[38px] items-center gap-1 px-3 py-1.5 text-xs font-semibold disabled:opacity-45"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Previous</span>
              </button>

              <span className="text-xs font-medium" style={{ color: 'var(--p-text-secondary)' }}>
                Page {page} of {totalPages}
              </span>

              <button
                type="button"
                disabled={page >= totalPages || isFetching}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-btn-secondary inline-flex min-h-[38px] items-center gap-1 px-3 py-1.5 text-xs font-semibold disabled:opacity-45"
              >
                <span>Next</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </nav>
          ) : null}
        </>
      )}

      {/* Detail Sheet */}
      {selectedNotification ? (
        <NotificationDetailModal
          notification={selectedNotification}
          activeConferenceId={editionId}
          conferenceName={activeConference?.name}
          timeZone={timeZone}
          isMarkingRead={isMarkingRead}
          readError={readError}
          onRetryMarkRead={(id) => void markAsRead(id)}
          onClose={handleCloseDetail}
        />
      ) : null}
    </div>
  );
}

export default function ParticipantNotificationsPage() {
  return (
    <ParticipantAppShell activeTab="home">
      <Suspense fallback={<ParticipantLoadingScreen message="Loading notifications..." />}>
        <NotificationsPageContent />
      </Suspense>
    </ParticipantAppShell>
  );
}
