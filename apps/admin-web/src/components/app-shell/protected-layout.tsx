'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { LoaderCircle } from 'lucide-react';
import { AppShell } from './shell';
import { useSession } from '@/components/providers/session-provider';

export function ProtectedLayout({ children }: Readonly<{ children: ReactNode }>) {
  const { status, refreshSession } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    const check = async () => {
      if (status === 'authenticated') {
        if (active) setChecking(false);
        return;
      }
      if (status === 'unauthenticated') {
        if (active) {
          router.replace(`/login?next=${encodeURIComponent(pathname)}`);
        }
        return;
      }
      // status === 'unknown', attempt session restoration via refresh cookie
      const restored = await refreshSession();
      if (!active) return;
      if (!restored) {
        router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      } else {
        setChecking(false);
      }
    };
    void check();
    return () => { active = false; };
  }, [pathname, refreshSession, router, status]);

  if (checking || status !== 'authenticated') {
    return (
      <main className="loading-screen" aria-label="Checking session">
        <LoaderCircle className="spin" size={24} aria-hidden="true" />
        <span>Checking your session…</span>
      </main>
    );
  }

  return <AppShell>{children}</AppShell>;
}
