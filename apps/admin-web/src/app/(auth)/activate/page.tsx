'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { apiRequest } from '@/lib/api/client';

type ActivationPreview = {
  valid: boolean;
  expiresAt: string | null;
  conference: { name: string; startDate: string; endDate: string; venueName: string | null } | null;
};

export default function ActivatePage() {
  const [token, setToken] = useState('');
  const [preview, setPreview] = useState<ActivationPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [activated, setActivated] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const invitationToken = new URLSearchParams(window.location.search).get('token') ?? '';
    setToken(invitationToken);
    if (!/^[A-Za-z0-9_-]{43}$/.test(invitationToken)) {
      setPreview({ valid: false, expiresAt: null, conference: null });
      setLoading(false);
      return;
    }

    void apiRequest<ActivationPreview>('/auth/activation/verify', {
      headers: { Authorization: `Bearer ${invitationToken}` },
    }).then(setPreview).catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : 'Could not verify this invitation.');
      setPreview({ valid: false, expiresAt: null, conference: null });
    }).finally(() => setLoading(false));
  }, []);

  async function activate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (password.length < 12) {
      setError('Choose a password with at least 12 characters.');
      return;
    }
    if (password !== confirmation) {
      setError('The passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/auth/activate', {
        method: 'POST',
        body: JSON.stringify({ invitationToken: token, password, passwordConfirmation: confirmation }),
      });
      setActivated(true);
      setPassword('');
      setConfirmation('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Account activation failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="activate-title">
        <div className="brand-mark" aria-hidden="true">C</div>
        <p className="eyebrow">CONFERENCE PLATFORM</p>
        {loading ? <><h1 id="activate-title">Checking your invitation</h1><p className="muted">Please wait while we verify your secure link.</p></> : null}
        {!loading && activated ? <>
          <h1 id="activate-title">Account activated</h1>
          <p className="muted">Your account is ready. Sign in with the email address that received this invitation.</p>
          <Link className="button button--primary login-submit" href="/login">Go to sign in</Link>
        </> : null}
        {!loading && !activated && preview?.valid ? <>
          <h1 id="activate-title">Activate your account</h1>
          <p className="muted">Set a password to join {preview.conference?.name ?? 'your conference'}.</p>
          <form className="login-form" onSubmit={activate}>
            <label className="field-label" htmlFor="new-password">Password</label>
            <div className="field-wrap"><input id="new-password" type="password" autoComplete="new-password" minLength={12} maxLength={256} required value={password} onChange={(event) => setPassword(event.target.value)} /></div>
            <label className="field-label" htmlFor="confirm-password" style={{ marginTop: '1rem' }}>Confirm password</label>
            <div className="field-wrap"><input id="confirm-password" type="password" autoComplete="new-password" minLength={12} maxLength={256} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></div>
            {error ? <p className="form-error" role="alert">{error}</p> : null}
            <button className="button button--primary login-submit" type="submit" disabled={submitting}>{submitting ? 'Activating…' : 'Activate account'}</button>
          </form>
          <p className="auth-footnote">This invitation is one time use and expires {preview.expiresAt ? new Date(preview.expiresAt).toLocaleString() : 'soon'}.</p>
        </> : null}
        {!loading && !activated && !preview?.valid ? <>
          <h1 id="activate-title">Invitation unavailable</h1>
          <p className="muted">This link may have expired, already been used, or been cancelled. Ask your conference administrator to send a new invitation.</p>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          <Link className="button button--primary login-submit" href="/login">Go to sign in</Link>
        </> : null}
      </section>
    </main>
  );
}
