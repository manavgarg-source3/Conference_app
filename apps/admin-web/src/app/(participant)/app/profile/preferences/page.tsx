'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  BellOff,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Save,
} from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import {
  PreferenceSwitchRow,
  ProfilePageSkeleton,
} from '@/features/participant-web/components/ProfileComponents';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import {
  useParticipantProfile,
  useUpdateParticipantProfile,
} from '@/features/participant-web/hooks/useParticipantProfile';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';

type ThemeOption = 'system' | 'light' | 'dark';

export default function ParticipantPreferencesPage() {
  const { user: sessionUser, activeConference, refreshCurrentUser } =
    useParticipantSession();
  const editionId = activeConference?.id;

  const profileQuery = useParticipantProfile(editionId, sessionUser?.id);
  const updateMutation = useUpdateParticipantProfile(
    editionId,
    sessionUser?.id,
    refreshCurrentUser,
  );

  const profile = profileQuery.data;
  const activeMembership =
    profile?.activeMembership ??
    profile?.memberships.find((m) => m.conferenceEditionId === editionId) ??
    profile?.memberships[0] ??
    null;

  const [theme, setTheme] = useState<ThemeOption>('system');
  const [largerText, setLargerText] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  // Notification preferences supported strictly by backend updateProfileSchema
  const [announcements, setAnnouncements] = useState(true);
  const [scheduleUpdates, setScheduleUpdates] = useState(true);
  const [reminders, setReminders] = useState(true);
  const [transportUpdates, setTransportUpdates] = useState(true);

  // Directory & networking privacy preferences
  const [directoryVisible, setDirectoryVisible] = useState(true);
  const [showEmail, setShowEmail] = useState(false);
  const [showPhone, setShowPhone] = useState(false);
  const [allowNetworking, setAllowNetworking] = useState(true);

  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    const savedTheme = profile.user.preferences?.theme;
    setTheme(
      savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system'
        ? savedTheme
        : 'system',
    );
    setLargerText(Boolean(profile.user.preferences?.accessibility?.largerText));
    setReduceMotion(Boolean(profile.user.preferences?.accessibility?.reduceMotion));

    const notif = activeMembership?.participantProfile?.additionalProfileData?.notificationPreferences;
    const privacy = activeMembership?.participantProfile?.additionalProfileData?.privacyPreferences;
    setAnnouncements(notif?.announcements ?? true);
    setScheduleUpdates(notif?.scheduleUpdates ?? true);
    setReminders(notif?.reminders ?? true);
    setTransportUpdates(notif?.transportUpdates ?? true);

    setDirectoryVisible(privacy?.directoryVisible ?? true);
    setShowEmail(privacy?.showEmail ?? false);
    setShowPhone(privacy?.showPhone ?? false);
    setAllowNetworking(privacy?.allowNetworking ?? true);
  }, [profile, activeMembership]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (updateMutation.isPending) return;
    setSaveError(null);
    setSaveSuccess(null);

    const targetEditionId = activeMembership?.conferenceEditionId ?? editionId;
    try {
      await updateMutation.mutateAsync({
        preferences: {
          theme,
          language: profile?.user.preferences?.language || 'en',
          accessibility: {
            largerText,
            reduceMotion,
          },
        },
        ...(targetEditionId
          ? {
              conferenceEditionId: targetEditionId,
              notificationPreferences: {
                announcements,
                scheduleUpdates,
                reminders,
                transportUpdates,
              },
              privacyPreferences: {
                directoryVisible,
                showEmail,
                showPhone,
                allowNetworking,
              },
            }
          : {}),
      });
      setSaveSuccess('Account settings and preferences saved.');
    } catch (err) {
      setSaveError(
        err instanceof ParticipantApiError
          ? err.message
          : 'Could not save preferences. Please try again.',
      );
    }
  };

  return (
    <ParticipantAppShell activeTab="menu">
      <div className="mx-auto max-w-2xl space-y-4">
        <div>
          <Link
            href="/app/profile"
            className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold hover:underline"
            style={{ color: 'var(--p-primary)' }}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Profile</span>
          </Link>
          <h1
            className="mt-1 text-xl font-bold tracking-tight sm:text-2xl"
            style={{ color: 'var(--p-text-primary)' }}
          >
            Account Settings &amp; Preferences
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--p-text-secondary)' }}>
            Manage account display, notification categories, and directory privacy
          </p>
        </div>

        {saveError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border p-3 text-xs"
            style={{
              backgroundColor: 'var(--p-error-light)',
              borderColor: 'var(--p-error)',
              color: 'var(--p-error-text)',
            }}
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="font-medium">{saveError}</p>
          </div>
        ) : null}

        {saveSuccess ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border p-3 text-xs"
            style={{
              backgroundColor: 'var(--p-success-light)',
              borderColor: 'var(--p-success)',
              color: 'var(--p-success-text)',
            }}
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="font-medium">{saveSuccess}</p>
          </div>
        ) : null}

        {profileQuery.isLoading ? (
          <ProfilePageSkeleton />
        ) : profileQuery.isError || !profile ? (
          <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
            <AlertCircle className="h-6 w-6" style={{ color: 'var(--p-error-text)' }} aria-hidden="true" />
            <p className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
              Could not load account preferences
            </p>
            <button
              type="button"
              onClick={() => profileQuery.refetch()}
              className="p-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            {/* Account Identity (Read-Only) */}
            <section className="p-card space-y-2.5 p-4 sm:p-5">
              <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                Account Information
              </h2>
              <dl className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
                <div>
                  <dt style={{ color: 'var(--p-text-muted)' }}>Login Email</dt>
                  <dd className="mt-0.5 font-semibold" style={{ color: 'var(--p-text-primary)' }}>
                    {profile.user.email}
                  </dd>
                </div>
                <div>
                  <dt style={{ color: 'var(--p-text-muted)' }}>Account Status</dt>
                  <dd className="mt-0.5 font-semibold" style={{ color: 'var(--p-text-primary)' }}>
                    {profile.user.status}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Appearance & Accessibility */}
            <section className="p-card space-y-3 p-4 sm:p-5">
              <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                Display &amp; Accessibility
              </h2>

              <div>
                <p className="mb-2 text-xs font-semibold" style={{ color: 'var(--p-text-secondary)' }}>
                  Theme Preference
                </p>
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Theme preference">
                  {(
                    [
                      { value: 'system' as const, label: 'System' },
                      { value: 'light' as const, label: 'Light' },
                      { value: 'dark' as const, label: 'Dark' },
                    ]
                  ).map((item) => {
                    const selected = theme === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={updateMutation.isPending}
                        onClick={() => setTheme(item.value)}
                        className="min-h-[40px] rounded-lg border px-3 text-xs font-semibold transition-colors"
                        style={
                          selected
                            ? {
                                backgroundColor: 'var(--p-primary)',
                                borderColor: 'var(--p-primary)',
                                color: 'var(--p-text-inverse)',
                              }
                            : {
                                backgroundColor: 'var(--p-surface)',
                                borderColor: 'var(--p-border)',
                                color: 'var(--p-text-primary)',
                              }
                        }
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-1">
                <PreferenceSwitchRow
                  id="pref-larger-text"
                  label="Larger Text"
                  description="Save larger text preference to your participant profile."
                  checked={largerText}
                  disabled={updateMutation.isPending}
                  onChange={setLargerText}
                />
                <PreferenceSwitchRow
                  id="pref-reduce-motion"
                  label="Reduce Motion"
                  description="Save reduced motion accessibility preference."
                  checked={reduceMotion}
                  disabled={updateMutation.isPending}
                  onChange={setReduceMotion}
                />
              </div>
            </section>

            {/* Notification Preferences */}
            <section className="p-card space-y-3 p-4 sm:p-5">
              <div className="space-y-1">
                <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                  Conference Notification Categories
                </h2>
                <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                  Choose which updates you want to receive for{' '}
                  {activeMembership?.conference.name ?? 'this conference edition'}.
                </p>
              </div>

              {/* Honest Web Push capability notice */}
              <div
                className="flex items-start gap-2.5 rounded-xl border p-3 text-xs"
                style={{
                  backgroundColor: 'var(--p-surface-subtle)',
                  borderColor: 'var(--p-border)',
                  color: 'var(--p-text-secondary)',
                }}
              >
                <BellOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold" style={{ color: 'var(--p-text-primary)' }}>
                    Browser Web Push Unavailable
                  </p>
                  <p className="mt-0.5 leading-relaxed">
                    Browser Web Push subscriptions are not supported by this backend. The switches below
                    save your participant notification category preferences to your server profile.
                  </p>
                </div>
              </div>

              <div>
                <PreferenceSwitchRow
                  id="pref-notif-announcements"
                  label="Announcements"
                  description="Official organizer broadcasts and important notices."
                  checked={announcements}
                  disabled={updateMutation.isPending || !activeMembership}
                  onChange={setAnnouncements}
                />
                <PreferenceSwitchRow
                  id="pref-notif-schedule"
                  label="Schedule Updates"
                  description="Room changes, timing updates, and programme announcements."
                  checked={scheduleUpdates}
                  disabled={updateMutation.isPending || !activeMembership}
                  onChange={setScheduleUpdates}
                />
                <PreferenceSwitchRow
                  id="pref-notif-reminders"
                  label="Session Reminders"
                  description="Upcoming bookmarked session alerts."
                  checked={reminders}
                  disabled={updateMutation.isPending || !activeMembership}
                  onChange={setReminders}
                />
                <PreferenceSwitchRow
                  id="pref-notif-transport"
                  label="Transport Updates"
                  description="Shuttle schedule changes and transfer allocation updates."
                  checked={transportUpdates}
                  disabled={updateMutation.isPending || !activeMembership}
                  onChange={setTransportUpdates}
                />
              </div>
            </section>

            {/* Directory Privacy */}
            <section className="p-card space-y-3 p-4 sm:p-5">
              <div className="space-y-1">
                <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                  Directory &amp; Privacy
                </h2>
                <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                  Control how your conference profile appears in participant directories.
                </p>
              </div>

              <div>
                <PreferenceSwitchRow
                  id="pref-priv-directory"
                  label="Visible in Directory"
                  description="Allow fellow attendees in this conference to view your profile card."
                  checked={directoryVisible}
                  disabled={updateMutation.isPending || !activeMembership}
                  onChange={setDirectoryVisible}
                />
                <PreferenceSwitchRow
                  id="pref-priv-email"
                  label="Show Email Address"
                  description="Include your registration email in attendee directory listings."
                  checked={showEmail}
                  disabled={updateMutation.isPending || !activeMembership}
                  onChange={setShowEmail}
                />
                <PreferenceSwitchRow
                  id="pref-priv-phone"
                  label="Show Phone Number"
                  description="Include your contact phone number in directory listings."
                  checked={showPhone}
                  disabled={updateMutation.isPending || !activeMembership}
                  onChange={setShowPhone}
                />
                <PreferenceSwitchRow
                  id="pref-priv-networking"
                  label="Allow Networking"
                  description="Let attendees reach out or connect during the conference."
                  checked={allowNetworking}
                  disabled={updateMutation.isPending || !activeMembership}
                  onChange={setAllowNetworking}
                />
              </div>
            </section>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={updateMutation.isPending}
                className="p-btn-primary inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-6 text-sm font-semibold disabled:opacity-60 sm:w-auto"
              >
                {updateMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{updateMutation.isPending ? 'Saving...' : 'Save Preferences'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </ParticipantAppShell>
  );
}
