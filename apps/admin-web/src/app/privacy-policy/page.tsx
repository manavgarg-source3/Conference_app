import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy · Conference App',
  description:
    'Privacy Policy for Conference App (Android & iOS) and the Conference Administration Web Portal.',
};

const EFFECTIVE_DATE = 'December 11, 2026';

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)] text-[var(--text)]">
      <header className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <Link
            href="/"
            className="text-sm font-bold tracking-tight text-[var(--brand-950)]"
          >
            &larr; Conference App
          </Link>
          <Link
            href="/dashboard"
            className="text-sm font-medium text-[var(--brand-700)] hover:text-[var(--brand-950)]"
          >
            Admin Portal
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-10">
        <article className="rounded-[var(--card-radius)] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--card-shadow)] md:p-10">
          <p className="eyebrow uppercase">Legal &amp; Compliance</p>
          <h1 className="mt-1 text-2xl font-bold text-[var(--brand-950)] md:text-3xl">
            Privacy Policy
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Effective Date: {EFFECTIVE_DATE}
          </p>

          <div className="mt-6 space-y-6 text-sm leading-relaxed text-[var(--text)]">
            <p>
              This Privacy Policy explains how <strong>Conference App</strong> (Android
              package <code className="rounded bg-[var(--brand-100)] px-1.5 py-0.5 text-xs">com.conferenceplatform.participant</code>,
              the iOS mobile application, and the web platform at{' '}
              <code className="rounded bg-[var(--brand-100)] px-1.5 py-0.5 text-xs">https://conferenceapp-eta.vercel.app</code>)
              collects, uses, stores, and protects your information when you attend or
              manage a conference on our platform.
            </p>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[var(--brand-950)]">
                1. Information We Collect
              </h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong>Account &amp; Registration Information:</strong> Full name, email
                  address, phone number (if provided), organization or institution,
                  designation, participant category, and conference edition membership.
                  Passwords are stored using cryptographic hashing and are never stored in
                  plain text.
                </li>
                <li>
                  <strong>Event &amp; Attendance Data:</strong> Session bookmarks, QR
                  check-in tokens, event and session attendance timestamps, survey
                  responses, helpdesk tickets, and digital certificate records.
                </li>
                <li>
                  <strong>Device &amp; Notification Identifiers:</strong> Push notification
                  device tokens (via Firebase Cloud Messaging / Apple Push Notification
                  service), device platform, and notification preferences to deliver
                  conference announcements and session reminders.
                </li>
                <li>
                  <strong>Diagnostics &amp; Security Logs:</strong> Basic request metadata
                  (such as IP address, timestamps, and error logs) used strictly for API
                  security, rate limiting, and troubleshooting.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[var(--brand-950)]">
                2. Device Permissions (Android &amp; iOS)
              </h2>
              <p>
                The mobile app requests device permissions only when needed for specific
                features. You can grant or revoke any permission at any time in your
                device settings:
              </p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong>Camera:</strong> Used by authorized conference staff to scan
                  attendee QR codes for event and session check-in. Camera frames are
                  processed in real time for QR recognition and are not recorded or used
                  for advertising.
                </li>
                <li>
                  <strong>Location (When In Use):</strong> Used on the interactive campus
                  and venue map to display your current position and help you navigate to
                  conference halls and amenities. Location is not tracked in the
                  background and is never sold or shared with advertisers.
                </li>
                <li>
                  <strong>Notifications:</strong> Used to deliver important schedule
                  updates, session reminders, and organizer announcements.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[var(--brand-950)]">
                3. How We Use Your Information
              </h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>Authenticate your account and enforce conference edition access.</li>
                <li>Provide schedules, speaker information, and venue navigation.</li>
                <li>Verify event/session attendance and issue verifiable certificates.</li>
                <li>Respond to helpdesk inquiries and collect conference feedback.</li>
                <li>Send operational announcements and push notifications.</li>
                <li>Protect platform security and prevent unauthorized access.</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[var(--brand-950)]">
                4. Data Sharing &amp; Third-Party Services
              </h2>
              <p>
                <strong>We do not sell, rent, or trade your personal information.</strong>{' '}
                The app does not contain third-party advertising SDKs and does not track
                users across third-party apps or websites.
              </p>
              <p>Data is shared only as necessary to operate the conference service:</p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong>Conference Organizers &amp; Authorized Staff:</strong> Access is
                  restricted to your active conference edition and governed by role-based
                  permissions.
                </li>
                <li>
                  <strong>Infrastructure &amp; Push Providers:</strong> Hosted cloud
                  database/API services and Google Firebase Cloud Messaging (FCM) / Apple
                  Push Notification service (APNs) for delivering notifications.
                </li>
                <li>
                  <strong>Legal Compliance:</strong> When required by applicable law or to
                  protect the safety and rights of users and organizers.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[var(--brand-950)]">
                5. Data Security
              </h2>
              <p>
                All communication between the mobile app, web portal, and backend APIs is
                encrypted in transit using HTTPS/TLS. Authentication tokens on mobile
                devices are stored in secure platform storage (Android Keystore / iOS
                Keychain). Access to administrative data is protected by multi-tenant
                conference isolation and server-side permission checks.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[var(--brand-950)]">
                6. Data Retention &amp; Account Deletion
              </h2>
              <p>
                We retain your account and conference records for as long as your account is
                active or as needed to operate the conference edition and support
                certificate verification.
              </p>
              <p>
                <strong>Requesting Account or Data Deletion:</strong> You may request
                deletion of your account and associated personal data at any time by
                emailing{' '}
                <a
                  href="mailto:iiic2027@ignou.ac.in?subject=Account%20Deletion%20Request"
                  className="font-medium text-[var(--brand-700)] underline"
                >
                  iiic2027@ignou.ac.in
                </a>{' '}
                from your registered email address (or by contacting your conference
                administrator). Verified deletion requests are processed within 30 days,
                except where minimal records must be retained for issued certificate
                verification or legal compliance.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[var(--brand-950)]">
                7. Children&apos;s Privacy
              </h2>
              <p>
                Conference App is intended for conference participants, academics,
                professionals, students, and event staff. We do not knowingly collect
                personal information from children under 13 without appropriate
                institutional or parental authorization.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[var(--brand-950)]">
                8. Your Rights &amp; Contact Us
              </h2>
              <p>
                Depending on your jurisdiction, you may have the right to access, correct,
                export, or delete your personal data. If you have questions about this
                Privacy Policy or wish to exercise your rights, please contact:
              </p>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--canvas)] p-4">
                <p className="font-semibold text-[var(--brand-950)]">
                  Conference App Support &amp; Privacy Contact
                </p>
                <p className="mt-1">
                  Email:{' '}
                  <a
                    href="mailto:iiic2027@ignou.ac.in"
                    className="font-medium text-[var(--brand-700)] underline"
                  >
                    iiic2027@ignou.ac.in
                  </a>
                </p>
                <p className="mt-1">
                  Website:{' '}
                  <Link href="/" className="font-medium text-[var(--brand-700)] underline">
                    https://conferenceapp-eta.vercel.app
                  </Link>
                </p>
              </div>
            </section>
          </div>
        </article>
      </main>
    </div>
  );
}
