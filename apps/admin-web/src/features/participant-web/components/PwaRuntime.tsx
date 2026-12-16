'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, ChevronRight, Share, X } from 'lucide-react';
import { useParticipantSession } from '../providers/participant-session-provider';
import {
  subscribeForegroundWebPush,
  type ForegroundPushMessage,
} from '../services/firebase-web-push';
import { resolveNotificationDeepLink } from '../utils/notification-deep-links';
import type { ParticipantNotificationType } from '../api/participant-notifications';

const DISMISS_KEY = 'participant_ios_install_dismissed';

interface ActiveToast {
  id: string;
  title: string;
  body: string;
  href: string | null;
  actionLabel: string;
}

function isIosNonStandalone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const navStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const displayStandalone =
    window.matchMedia?.('(display-mode: standalone)')?.matches === true;
  return isIos && !navStandalone && !displayStandalone;
}

export function PwaRuntime() {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { status, user, activeConference } = useParticipantSession();
  const editionId = activeConference?.id;

  const [showIosBanner, setShowIosBanner] = useState(false);
  const [foregroundToast, setForegroundToast] = useState<ActiveToast | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ('serviceWorker' in navigator && window.isSecureContext) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        // Service worker registration is progressive enhancement; never block UI.
      });
    }

    try {
      const dismissed = window.localStorage.getItem(DISMISS_KEY) === '1';
      if (!dismissed && isIosNonStandalone()) {
        setShowIosBanner(true);
      }
    } catch {
      // Ignore storage errors.
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    const handleSwMessage = (event: MessageEvent) => {
      const payload = event.data as { type?: unknown; targetPath?: unknown } | null;
      if (!payload || payload.type !== 'PARTICIPANT_NOTIFICATION_CLICK') return;
      if (typeof payload.targetPath !== 'string') return;
      if (!payload.targetPath.startsWith('/app')) return;
      if (pathname?.startsWith('/app')) {
        router.push(payload.targetPath);
      }
    };

    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, [pathname, router]);

  useEffect(() => {
    if (status !== 'authenticated' || !user?.id) {
      setForegroundToast(null);
      return;
    }

    let cancelled = false;
    let unsubscribeFn: (() => void) | undefined;

    void subscribeForegroundWebPush((msg: ForegroundPushMessage) => {
      if (cancelled) return;

      void queryClient.invalidateQueries({
        queryKey: ['participant', 'notifications', 'unread-count'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['participant', 'notifications', 'list'],
      });
      if (msg.type === 'ANNOUNCEMENT') {
        void queryClient.invalidateQueries({
          queryKey: ['participant', 'announcements', 'unread-count'],
        });
      }

      const targetEditionId = msg.conferenceEditionId || editionId;
      const syntheticData: Record<string, unknown> = {
        ...(msg.route ? { route: msg.route } : {}),
        ...(msg.webPath ? { route: msg.webPath } : {}),
        ...(msg.entityType ? { entityType: msg.entityType } : {}),
        ...(msg.entityId ? { entityId: msg.entityId } : {}),
      };
      const resolved = resolveNotificationDeepLink(
        {
          type: (msg.type as ParticipantNotificationType) || 'GENERAL',
          conferenceEditionId: targetEditionId ?? null,
          data: syntheticData,
        },
        targetEditionId,
      );

      const href =
        resolved.status === 'resolved'
          ? resolved.href
          : '/app/notifications';

      setForegroundToast({
        id: msg.notificationId || `${Date.now()}`,
        title: msg.title,
        body: msg.body,
        href,
        actionLabel: resolved.status === 'resolved' ? resolved.label : 'Open Inbox',
      });
    }).then((unsub) => {
      if (cancelled) {
        unsub();
      } else {
        unsubscribeFn = unsub;
      }
    });

    return () => {
      cancelled = true;
      unsubscribeFn?.();
    };
  }, [editionId, queryClient, status, user?.id]);

  if (!showIosBanner && !foregroundToast) return null;

  return (
    <>
      {showIosBanner ? (
        <div
          role="region"
          aria-label="Install Conference App"
          className="border-b px-4 py-2.5 text-xs"
          style={{
            backgroundColor: 'var(--p-primary-light)',
            borderColor: 'var(--p-border)',
            color: 'var(--p-text-primary)',
          }}
        >
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <div className="flex items-center gap-2 leading-4">
              <Share className="h-4 w-4 shrink-0" style={{ color: 'var(--p-primary)' }} aria-hidden="true" />
              <span>
                Install on iPhone: tap <strong>Share</strong> then <strong>Add to Home Screen</strong>.
              </span>
            </div>
            <button
              type="button"
              aria-label="Dismiss install hint"
              onClick={() => {
                setShowIosBanner(false);
                try {
                  window.localStorage.setItem(DISMISS_KEY, '1');
                } catch {
                  // Ignore storage errors.
                }
              }}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
              style={{ color: 'var(--p-text-secondary)' }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      {foregroundToast && pathname?.startsWith('/app') ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-x-3 top-3 z-50 mx-auto max-w-md rounded-xl border p-3 shadow-md"
          style={{
            backgroundColor: 'var(--p-surface)',
            borderColor: 'var(--p-border)',
          }}
        >
          <div className="flex items-start gap-2.5">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
              style={{
                backgroundColor: 'var(--p-primary-light)',
                color: 'var(--p-primary)',
              }}
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="truncate text-xs font-bold" style={{ color: 'var(--p-text-primary)' }}>
                {foregroundToast.title}
              </p>
              {foregroundToast.body ? (
                <p className="line-clamp-2 text-xs leading-snug" style={{ color: 'var(--p-text-secondary)' }}>
                  {foregroundToast.body}
                </p>
              ) : null}
              {foregroundToast.href ? (
                <div className="pt-0.5">
                  <Link
                    href={foregroundToast.href}
                    onClick={() => setForegroundToast(null)}
                    className="inline-flex items-center gap-0.5 text-xs font-semibold"
                    style={{ color: 'var(--p-primary)' }}
                  >
                    <span>{foregroundToast.actionLabel}</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              ) : null}
            </div>
            <button
              type="button"
              aria-label="Dismiss notification banner"
              onClick={() => setForegroundToast(null)}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
              style={{ color: 'var(--p-text-secondary)' }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
