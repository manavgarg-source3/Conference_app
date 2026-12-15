'use client';

import { useEffect, useState } from 'react';
import { Share, X } from 'lucide-react';

const DISMISS_KEY = 'participant_ios_install_dismissed';

function isIosNonStandalone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const navStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const displayStandalone = window.matchMedia?.('(display-mode: standalone)')?.matches === true;
  return isIos && !navStandalone && !displayStandalone;
}

export function PwaRuntime() {
  const [showIosBanner, setShowIosBanner] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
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

  if (!showIosBanner) return null;

  return (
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
  );
}
