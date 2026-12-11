import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Conference App · Official Platform & Administration',
  description:
    'Official Conference Management Platform for attendees, speakers, and organizers across Android, iOS, and Web.',
};

const CAPABILITIES = [
  {
    title: 'Programme & Schedule',
    description:
      'Explore daily conference agendas, tracks, venues, and speaker profiles with accurate local timezone support.',
  },
  {
    title: 'QR Check-In & Attendance',
    description:
      'Instant digital QR badges for participants and fast camera-based check-in verification for authorized staff.',
  },
  {
    title: 'Venue & Campus Navigation',
    description:
      'Interactive campus maps, session hall directions, and nearby conference amenities while you are on-site.',
  },
  {
    title: 'Certificates & Verification',
    description:
      'Issue digital participation certificates and verify authenticity publicly through secure verification links.',
  },
  {
    title: 'Announcements & Push Alerts',
    description:
      'Receive timely session reminders, schedule updates, and organizer announcements directly on your device.',
  },
  {
    title: 'Helpdesk & Surveys',
    description:
      'Submit attendee support requests, participate in session feedback, and coordinate conference operations.',
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)] text-[var(--text)]">
      <header className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--brand-900)] text-sm font-bold text-white">
              CA
            </span>
            <div>
              <div className="text-sm font-bold tracking-tight text-[var(--brand-950)]">
                Conference App
              </div>
              <div className="text-xs text-[var(--muted)]">
                Official Event &amp; Administration Platform
              </div>
            </div>
          </Link>

          <nav className="flex items-center gap-5 text-sm font-medium">
            <Link
              href="/privacy-policy"
              className="text-[var(--brand-700)] hover:text-[var(--brand-950)]"
            >
              Privacy Policy
            </Link>
            <Link
              href="/dashboard"
              className="rounded-lg bg-[var(--brand-900)] px-4 py-2 text-white hover:bg-[var(--brand-800)]"
            >
              Admin Portal
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="border-b border-[var(--border)] bg-[var(--surface)]">
          <div className="mx-auto max-w-6xl px-6 py-16 md:py-20">
            <div className="max-w-3xl">
              <p className="eyebrow uppercase">Multi-Tenant Conference Platform</p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--brand-950)] md:text-4xl">
                Seamless Conference Experience for Attendees, Speakers &amp; Organizers
              </h1>
              <p className="mt-4 text-base leading-relaxed text-[var(--muted)]">
                Access live conference schedules, speaker directories, QR-based attendance
                check-in, campus maps, digital certificates, and real-time announcements across
                Android, iOS, and the web administration portal.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center justify-center rounded-lg bg-[var(--brand-900)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--brand-800)]"
                >
                  Open Admin Dashboard
                </Link>
                <Link
                  href="/privacy-policy"
                  className="inline-flex items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-sm font-semibold text-[var(--brand-900)] hover:bg-[var(--brand-100)]"
                >
                  Read Privacy Policy
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 py-14">
          <div className="mb-8">
            <p className="eyebrow uppercase">Platform Capabilities</p>
            <h2 className="text-xl font-semibold text-[var(--brand-950)]">
              Built for In-Person &amp; Hybrid Conferences
            </h2>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((item) => (
              <div
                key={item.title}
                className="rounded-[var(--card-radius)] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--card-shadow)]"
              >
                <h3 className="text-base font-semibold text-[var(--brand-950)]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-6 text-xs text-[var(--muted)] sm:flex-row sm:items-center sm:justify-between">
          <div>
            &copy; {new Date().getFullYear()} Conference App Platform. All rights reserved.
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/privacy-policy" className="hover:text-[var(--brand-950)]">
              Privacy Policy
            </Link>
            <Link href="/login" className="hover:text-[var(--brand-950)]">
              Staff Sign In
            </Link>
            <a href="mailto:iiic2027@ignou.ac.in" className="hover:text-[var(--brand-950)]">
              Support: iiic2027@ignou.ac.in
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
