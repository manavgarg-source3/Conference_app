'use client';

import Link from 'next/link';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { WifiOff, RefreshCw } from 'lucide-react';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export default function OfflinePage() {
  return (
    <div
      className={`${plusJakartaSans.className} min-h-[100dvh] flex items-center justify-center px-5 py-10 antialiased`}
      style={{ backgroundColor: '#f8fafc', color: '#0f172a' }}
    >
      <div
        className="w-full max-w-[400px] rounded-[14px] border p-7 text-center"
        style={{
          backgroundColor: '#ffffff',
          borderColor: '#e2e8f0',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.05)',
        }}
      >
        <div
          className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl"
          style={{ backgroundColor: '#eef2ff', color: '#4f46e5' }}
        >
          <WifiOff className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: '#0f172a' }}>
          You&apos;re offline
        </h1>
        <p className="mt-2 text-sm leading-6" style={{ color: '#475569' }}>
          An active internet connection is required to load live conference schedules,
          digital QR passes, and updates. Check your connection and try again.
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-semibold text-white transition-colors"
            style={{ backgroundColor: '#4f46e5' }}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry Connection
          </button>
          <Link
            href="/app"
            className="inline-flex h-10 w-full items-center justify-center rounded-[10px] border text-sm font-medium"
            style={{ borderColor: '#e2e8f0', color: '#475569', backgroundColor: '#ffffff' }}
          >
            Back to Conference Hub
          </Link>
        </div>
      </div>
    </div>
  );
}
