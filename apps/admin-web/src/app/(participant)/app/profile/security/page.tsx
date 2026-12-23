'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import { ParticipantBadge } from '@/features/participant-web/components/ParticipantPrimitives';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import {
  useChangeParticipantPassword,
  useParticipantActiveSessions,
  useRevokeParticipantSession,
} from '@/features/participant-web/hooks/useParticipantProfile';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';

function formatSessionTimestamp(isoDate: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone,
    }).format(new Date(isoDate));
  } catch {
    return new Date(isoDate).toLocaleString();
  }
}

export default function ParticipantSecurityPage() {
  const router = useRouter();
  const { user, activeConference, logout, logoutAll } = useParticipantSession();
  const timeZone = activeConference?.timezone || 'UTC';

  const sessionsQuery = useParticipantActiveSessions(user?.id);
  const changePasswordMutation = useChangeParticipantPassword(user?.id);
  const revokeMutation = useRevokeParticipantSession(user?.id);

  // Password form state (never persisted in storage or logs)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({});
  const [pwApiError, setPwApiError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  // Session management state
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [sessionSuccess, setSessionSuccess] = useState<string | null>(null);
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);
  const [isLoggingOutAll, setIsLoggingOutAll] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const validatePasswordForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!currentPassword) {
      errors.current = 'Current password is required.';
    }
    if (!newPassword) {
      errors.next = 'New password is required.';
    } else if (newPassword.length < 8) {
      errors.next = 'New password must be at least 8 characters long.';
    } else if (newPassword.length > 1024) {
      errors.next = 'New password exceeds maximum length.';
    }
    if (!confirmPassword) {
      errors.confirm = 'Please confirm your new password.';
    } else if (newPassword !== confirmPassword) {
      errors.confirm = 'New passwords do not match.';
    }

    setPwErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (changePasswordMutation.isPending) return;
    setPwApiError(null);
    setPwSuccess(null);

    if (!validatePasswordForm()) return;

    try {
      const result = await changePasswordMutation.mutateAsync({
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwErrors({});
      setPwSuccess(
        `${result.message}. All other active sessions have been signed out for security while keeping this session active.`,
      );
    } catch (err) {
      setPwApiError(
        err instanceof ParticipantApiError
          ? err.message
          : 'Could not update password. Please verify your current password and try again.',
      );
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    setSessionError(null);
    setSessionSuccess(null);
    setRevokingId(sessionId);
    try {
      await revokeMutation.mutateAsync(sessionId);
      setSessionSuccess('Session revoked successfully.');
    } catch (err) {
      setSessionError(
        err instanceof ParticipantApiError ? err.message : 'Could not revoke device session.',
      );
    } finally {
      setRevokingId(null);
    }
  };

  const handleSignOutCurrent = async () => {
    await logout();
    router.replace('/app/login');
  };

  const handleConfirmLogoutAll = async () => {
    if (isLoggingOutAll) return;
    setSessionError(null);
    setIsLoggingOutAll(true);
    try {
      await logoutAll();
      router.replace('/app/login');
    } catch (err) {
      setIsLoggingOutAll(false);
      setConfirmLogoutAll(false);
      setSessionError(
        err instanceof ParticipantApiError
          ? err.message
          : 'Could not sign out all devices. Please try again.',
      );
    }
  };

  const sessions = sessionsQuery.data ?? [];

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
            Password &amp; Security
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--p-text-secondary)' }}>
            Manage your password and inspect active conference sessions
          </p>
        </div>

        {/* Password Change Card */}
        <section className="p-card space-y-4 p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" style={{ color: 'var(--p-primary)' }} aria-hidden="true" />
            <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
              Change Account Password
            </h2>
          </div>

          {pwApiError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border p-3 text-xs"
              style={{
                backgroundColor: 'var(--p-error-light)',
                borderColor: 'var(--p-error)',
                color: 'var(--p-error-text)',
              }}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p className="font-medium">{pwApiError}</p>
            </div>
          ) : null}

          {pwSuccess ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border p-3 text-xs"
              style={{
                backgroundColor: 'var(--p-success-light)',
                borderColor: 'var(--p-success)',
                color: 'var(--p-success-text)',
              }}
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p className="font-medium leading-relaxed">{pwSuccess}</p>
            </div>
          ) : null}

          <form onSubmit={handlePasswordSubmit} noValidate className="space-y-3.5">
            <div>
              <label
                htmlFor="pw-current"
                className="mb-1 block text-xs font-bold"
                style={{ color: 'var(--p-text-primary)' }}
              >
                Current Password *
              </label>
              <div className="relative flex items-center">
                <input
                  id="pw-current"
                  type={showCurrent ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    setPwErrors((p) => ({ ...p, current: '' }));
                  }}
                  disabled={changePasswordMutation.isPending}
                  className="p-input pr-11 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                  className="absolute right-2.5 flex h-8 w-8 items-center justify-center rounded-md"
                  style={{ color: 'var(--p-text-muted)' }}
                >
                  {showCurrent ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {pwErrors.current ? (
                <p className="mt-1 text-xs font-medium" style={{ color: 'var(--p-error-text)' }}>
                  {pwErrors.current}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="pw-new"
                className="mb-1 block text-xs font-bold"
                style={{ color: 'var(--p-text-primary)' }}
              >
                New Password *
              </label>
              <div className="relative flex items-center">
                <input
                  id="pw-new"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setPwErrors((p) => ({ ...p, next: '' }));
                  }}
                  disabled={changePasswordMutation.isPending}
                  placeholder="At least 8 characters"
                  className="p-input pr-11 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? 'Hide new password' : 'Show new password'}
                  className="absolute right-2.5 flex h-8 w-8 items-center justify-center rounded-md"
                  style={{ color: 'var(--p-text-muted)' }}
                >
                  {showNew ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {pwErrors.next ? (
                <p className="mt-1 text-xs font-medium" style={{ color: 'var(--p-error-text)' }}>
                  {pwErrors.next}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="pw-confirm"
                className="mb-1 block text-xs font-bold"
                style={{ color: 'var(--p-text-primary)' }}
              >
                Confirm New Password *
              </label>
              <div className="relative flex items-center">
                <input
                  id="pw-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setPwErrors((p) => ({ ...p, confirm: '' }));
                  }}
                  disabled={changePasswordMutation.isPending}
                  className="p-input pr-11 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={
                    showConfirm ? 'Hide confirm new password' : 'Show confirm new password'
                  }
                  className="absolute right-2.5 flex h-8 w-8 items-center justify-center rounded-md"
                  style={{ color: 'var(--p-text-muted)' }}
                >
                  {showConfirm ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {pwErrors.confirm ? (
                <p className="mt-1 text-xs font-medium" style={{ color: 'var(--p-error-text)' }}>
                  {pwErrors.confirm}
                </p>
              ) : null}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={changePasswordMutation.isPending}
                className="p-btn-primary inline-flex min-h-[42px] items-center gap-2 px-5 text-xs font-semibold disabled:opacity-60"
              >
                {changePasswordMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                <span>
                  {changePasswordMutation.isPending ? 'Updating...' : 'Update Password'}
                </span>
              </button>
            </div>
          </form>
        </section>

        {/* Active Sessions & Devices */}
        <section className="p-card space-y-3 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                Active Sessions &amp; Devices ({sessions.length})
              </h2>
              <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                Sessions currently signed in to your account
              </p>
            </div>
            <button
              type="button"
              onClick={() => sessionsQuery.refetch()}
              disabled={sessionsQuery.isFetching}
              className="p-btn-secondary inline-flex min-h-[36px] items-center gap-1.5 px-3 text-xs font-semibold"
              aria-label="Refresh sessions"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${sessionsQuery.isFetching ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </div>

          {sessionError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border p-3 text-xs"
              style={{
                backgroundColor: 'var(--p-error-light)',
                borderColor: 'var(--p-error)',
                color: 'var(--p-error-text)',
              }}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{sessionError}</p>
            </div>
          ) : null}

          {sessionSuccess ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border p-3 text-xs"
              style={{
                backgroundColor: 'var(--p-success-light)',
                borderColor: 'var(--p-success)',
                color: 'var(--p-success-text)',
              }}
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p>{sessionSuccess}</p>
            </div>
          ) : null}

          {sessionsQuery.isLoading ? (
            <div className="space-y-2 animate-pulse" aria-busy="true">
              <div className="h-16 rounded-xl bg-[var(--p-border)]" />
              <div className="h-16 rounded-xl bg-[var(--p-border)]" />
            </div>
          ) : sessionsQuery.isError ? (
            <div className="space-y-2 py-4 text-center">
              <p className="text-xs" style={{ color: 'var(--p-error-text)' }}>
                {sessionsQuery.error instanceof ParticipantApiError
                  ? sessionsQuery.error.message
                  : 'Could not load active sessions.'}
              </p>
              <button
                type="button"
                onClick={() => sessionsQuery.refetch()}
                className="p-btn-secondary min-h-[36px] px-3 text-xs font-semibold"
              >
                Retry
              </button>
            </div>
          ) : sessions.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
              No active session records found.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {sessions.map((item) => {
                const isMobile =
                  item.platform?.toLowerCase() === 'ios' ||
                  item.platform?.toLowerCase() === 'android';
                const label =
                  item.deviceName ||
                  item.platform ||
                  (item.userAgent ? item.userAgent.slice(0, 64) : 'Web Browser Session');

                return (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-xl border p-3.5"
                    style={{
                      borderColor: item.current ? 'var(--p-primary)' : 'var(--p-border)',
                      borderWidth: item.current ? '1.5px' : '1px',
                      backgroundColor: 'var(--p-surface)',
                    }}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div
                        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                        style={{
                          backgroundColor: 'var(--p-surface)',
                          color: 'var(--p-primary)',
                        }}
                      >
                        {isMobile ? (
                          <Smartphone className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Monitor className="h-4 w-4" aria-hidden="true" />
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="truncate text-xs font-bold"
                            style={{ color: 'var(--p-text-primary)' }}
                          >
                            {label}
                          </span>
                          {item.current ? (
                            <ParticipantBadge label="Current Session" variant="primary" />
                          ) : null}
                        </div>
                        <p className="text-[11px]" style={{ color: 'var(--p-text-secondary)' }}>
                          Last active: {formatSessionTimestamp(item.lastUsedAt, timeZone)} &middot;
                          Started: {formatSessionTimestamp(item.createdAt, timeZone)}
                        </p>
                        {item.ipAddress ? (
                          <p className="text-[11px]" style={{ color: 'var(--p-text-muted)' }}>
                            IP: {item.ipAddress}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {!item.current ? (
                      <button
                        type="button"
                        disabled={revokeMutation.isPending && revokingId === item.id}
                        onClick={() => handleRevokeSession(item.id)}
                        className="p-btn-secondary min-h-[34px] px-3 text-xs font-semibold disabled:opacity-55"
                        style={{ color: 'var(--p-error-text)' }}
                      >
                        {revokeMutation.isPending && revokingId === item.id
                          ? 'Revoking...'
                          : 'Revoke'}
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Session Sign-Out Actions */}
        <section className="p-card space-y-3 p-4 sm:p-5">
          <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
            Sign Out Controls
          </h2>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSignOutCurrent}
              className="p-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-semibold"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out This Device</span>
            </button>

            {!confirmLogoutAll ? (
              <button
                type="button"
                onClick={() => setConfirmLogoutAll(true)}
                className="p-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-semibold"
                style={{ color: 'var(--p-error-text)' }}
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out All Devices</span>
              </button>
            ) : null}
          </div>

          {confirmLogoutAll ? (
            <div
              role="alert"
              className="space-y-2.5 rounded-xl border p-3.5 text-xs"
              style={{
                backgroundColor: 'var(--p-error-light)',
                borderColor: 'var(--p-error)',
              }}
            >
              <p className="font-bold" style={{ color: 'var(--p-error-text)' }}>
                Confirm Sign Out Everywhere
              </p>
              <p style={{ color: 'var(--p-text-primary)' }}>
                This will sign out all web and mobile sessions on your account. You will need to log
                in again on this browser.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isLoggingOutAll}
                  onClick={() => setConfirmLogoutAll(false)}
                  className="p-btn-secondary min-h-[36px] px-3 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isLoggingOutAll}
                  onClick={handleConfirmLogoutAll}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold text-white disabled:opacity-60"
                  style={{ backgroundColor: 'var(--p-error)' }}
                >
                  {isLoggingOutAll ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : null}
                  <span>{isLoggingOutAll ? 'Signing Out...' : 'Sign Out All Devices'}</span>
                </button>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </ParticipantAppShell>
  );
}
