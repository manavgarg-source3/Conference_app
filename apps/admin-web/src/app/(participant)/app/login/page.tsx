'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import {
  participantAuthApi,
  type AvailableEditionSummary,
} from '@/features/participant-web/api/participant-auth';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';
import {
  ParticipantBadge,
  ParticipantLoadingScreen,
} from '@/features/participant-web/components/ParticipantPrimitives';

export default function ParticipantLoginPage() {
  const router = useRouter();
  const { status, login } = useParticipantSession();

  const [mode, setMode] = useState<'email' | 'registrationId'>('email');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedEditionId, setSelectedEditionId] = useState('');
  const [availableEditions, setAvailableEditions] = useState<AvailableEditionSummary[]>([]);
  const [loadingEditions, setLoadingEditions] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'authenticated') {
      router.replace('/app/conferences');
    }
  }, [status, router]);

  useEffect(() => {
    if (mode !== 'registrationId') return;
    const controller = new AbortController();
    setLoadingEditions(true);
    participantAuthApi
      .getAvailableConferenceEditions(controller.signal)
      .then((res) => {
        const editions = res.conferenceEditions ?? [];
        setAvailableEditions(editions);
        if (editions.length > 0 && editions[0]) {
          setSelectedEditionId((prev) =>
            prev && editions.some((e) => e.id === prev) ? prev : editions[0]!.id,
          );
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        const msg =
          err instanceof ParticipantApiError
            ? err.message
            : 'Could not load conference list. Please try again.';
        setErrorMessage(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingEditions(false);
        }
      });

    return () => controller.abort();
  }, [mode]);

  if (status === 'unknown') {
    return <ParticipantLoadingScreen message="Restoring session..." />;
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setErrorMessage(null);

    if (!identifier.trim()) {
      setErrorMessage(
        mode === 'email' ? 'Please enter your email.' : 'Please enter your Registration ID.',
      );
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }
    if (mode === 'registrationId' && !selectedEditionId) {
      setErrorMessage('Please select your conference.');
      return;
    }

    setSubmitting(true);
    try {
      await login({
        identifier: identifier.trim(),
        password,
        ...(mode === 'registrationId' ? { conferenceEditionId: selectedEditionId } : {}),
      });
      router.replace('/app/conferences');
    } catch (err) {
      const msg =
        err instanceof ParticipantApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to sign in. Please verify your details.';
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center px-4 py-8 sm:px-6">
      <div className="w-full max-w-[420px]">
        {/* Brand Header matching mobile LoginScreen */}
        <div className="mb-7 flex flex-col items-center text-center">
          <div
            className="mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl text-2xl font-extrabold text-white shadow-sm"
            style={{ backgroundColor: 'var(--p-primary)' }}
            aria-hidden="true"
          >
            C
          </div>
          <h1
            className="text-[26px] font-bold leading-tight tracking-[-0.02em] sm:text-[28px]"
            style={{ color: 'var(--p-text-primary)' }}
          >
            Conference Companion
          </h1>
          <p className="mt-1.5 text-sm font-medium" style={{ color: 'var(--p-text-secondary)' }}>
            Multi-conference participant companion
          </p>
        </div>

        {/* Auth Card */}
        <section className="p-card p-5 sm:p-6" aria-label="Participant sign in">
          {/* Dual-mode switcher */}
          <div
            role="tablist"
            aria-label="Sign in method"
            className="mb-5 grid grid-cols-2 gap-1 rounded-[10px] p-1"
            style={{ backgroundColor: 'var(--p-surface-subtle)' }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'email'}
              onClick={() => {
                setMode('email');
                setErrorMessage(null);
              }}
              className="min-h-[40px] rounded-[8px] px-3 text-sm font-semibold transition-all"
              style={
                mode === 'email'
                  ? {
                      backgroundColor: 'var(--p-surface)',
                      color: 'var(--p-primary)',
                      boxShadow: 'var(--p-shadow-sm)',
                    }
                  : { color: 'var(--p-text-secondary)' }
              }
            >
              Email
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'registrationId'}
              onClick={() => {
                setMode('registrationId');
                setErrorMessage(null);
              }}
              className="min-h-[40px] rounded-[8px] px-3 text-sm font-semibold transition-all"
              style={
                mode === 'registrationId'
                  ? {
                      backgroundColor: 'var(--p-surface)',
                      color: 'var(--p-primary)',
                      boxShadow: 'var(--p-shadow-sm)',
                    }
                  : { color: 'var(--p-text-secondary)' }
              }
            >
              Registration ID
            </button>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mb-4 rounded-[10px] border px-3.5 py-3 text-sm font-medium"
              style={{
                backgroundColor: 'var(--p-error-light)',
                borderColor: 'var(--p-error)',
                color: 'var(--p-error-text)',
              }}
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'registrationId' && (
              <div>
                <p
                  className="mb-2 text-[13px] font-semibold"
                  style={{ color: 'var(--p-text-primary)' }}
                >
                  Select Conference Edition
                </p>
                {loadingEditions ? (
                  <div className="space-y-2">
                    <div
                      className="h-12 w-full animate-pulse rounded-[10px]"
                      style={{ backgroundColor: 'var(--p-surface-subtle)' }}
                    />
                  </div>
                ) : availableEditions.length === 0 ? (
                  <p className="text-sm" style={{ color: 'var(--p-text-muted)' }}>
                    No active editions available.
                  </p>
                ) : (
                  <div className="space-y-2" role="radiogroup" aria-label="Conference Edition">
                    {availableEditions.map((ed) => {
                      const selected = selectedEditionId === ed.id;
                      return (
                        <button
                          key={ed.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setSelectedEditionId(ed.id)}
                          className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[10px] border px-3.5 py-2.5 text-left transition-colors"
                          style={{
                            backgroundColor: selected
                              ? 'var(--p-primary-light)'
                              : 'var(--p-surface)',
                            borderColor: selected ? 'var(--p-primary)' : 'var(--p-border)',
                          }}
                        >
                          <span
                            className="text-sm font-medium"
                            style={{
                              color: selected ? 'var(--p-primary)' : 'var(--p-text-primary)',
                            }}
                          >
                            {ed.name}
                          </span>
                          <ParticipantBadge
                            label={ed.editionCode}
                            variant={selected ? 'primary' : 'neutral'}
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="participant-identifier"
                className="mb-1.5 block text-[13px] font-semibold"
                style={{ color: 'var(--p-text-primary)' }}
              >
                {mode === 'email' ? 'Email Address' : 'Registration ID'}
              </label>
              <input
                id="participant-identifier"
                type={mode === 'email' ? 'email' : 'text'}
                inputMode={mode === 'email' ? 'email' : 'text'}
                autoCapitalize={mode === 'email' ? 'none' : 'characters'}
                autoCorrect="off"
                autoComplete={mode === 'email' ? 'email' : 'username'}
                placeholder={mode === 'email' ? 'name@example.com' : 'REG-12345'}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                disabled={submitting}
                className="p-input"
              />
            </div>

            <div>
              <label
                htmlFor="participant-password"
                className="mb-1.5 block text-[13px] font-semibold"
                style={{ color: 'var(--p-text-primary)' }}
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="participant-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={submitting}
                  className="p-input pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg"
                  style={{ color: 'var(--p-text-secondary)' }}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-[10px] px-4 text-[15px] font-semibold text-white transition-colors disabled:opacity-60"
              style={{ backgroundColor: 'var(--p-primary)' }}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Signing In...
                </>
              ) : (
                'Sign In'
              )}
            </button>
          </form>
        </section>

        <p className="mt-6 text-center text-xs" style={{ color: 'var(--p-text-muted)' }}>
          Platform-secured access &middot; Conference Participant Companion
        </p>
      </div>
    </main>
  );
}
