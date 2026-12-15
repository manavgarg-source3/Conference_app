import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import { ParticipantSessionProvider } from '@/features/participant-web/providers/participant-session-provider';
import { PwaRuntime } from '@/features/participant-web/components/PwaRuntime';
import './participant.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Conference Companion',
    template: '%s · Conference Companion',
  },
  description: 'Multi-conference participant companion app.',
};

export default function ParticipantLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className={`${plusJakartaSans.className} participant-theme p-safe-top p-safe-bottom antialiased`}>
      <ParticipantSessionProvider>
        <PwaRuntime />
        {children}
      </ParticipantSessionProvider>
    </div>
  );
}
