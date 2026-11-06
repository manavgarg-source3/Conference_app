'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, KeyRound, LoaderCircle, LockKeyhole, Mail } from 'lucide-react';
import { loginSchema, type LoginFormValues } from '@/lib/auth/validation';
import { useSession } from '@/components/providers/session-provider';
import { ApiError } from '@/lib/api/client';
import { isValidReturnPath } from '@/lib/routing/policy';
import { authApi, type LoginConferenceEdition } from '@/lib/api/auth';

export function LoginForm() {
  const router = useRouter();
  const { login } = useSession();
  const [values, setValues] = useState<LoginFormValues>({
    identifier: '',
    password: '',
    conferenceEditionId: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof LoginFormValues, string>>>({});
  const [failure, setFailure] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [editions, setEditions] = useState<LoginConferenceEdition[]>([]);
  const [editionsLoaded, setEditionsLoaded] = useState(false);
  const [editionsError, setEditionsError] = useState('');

  const isRegistrationId = values.identifier.trim().length > 0 && !values.identifier.includes('@');
  const shouldDisplayEditionField = isRegistrationId;
  const loadingEditions = shouldDisplayEditionField && !editionsLoaded;

  useEffect(() => {
    if (!shouldDisplayEditionField || editionsLoaded) return;
    const controller = new AbortController();
    void authApi.conferenceEditions(controller.signal)
      .then((result) => setEditions(result.conferenceEditions))
      .catch(() => {
        if (!controller.signal.aborted) setEditionsError('Could not load conference editions. Please try again.');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setEditionsLoaded(true);
        }
      });
    return () => controller.abort();
  }, [shouldDisplayEditionField, editionsLoaded]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure('');

    const parsed = loginSchema.safeParse({
      identifier: values.identifier,
      password: values.password,
      conferenceEditionId: values.conferenceEditionId || undefined,
    });

    if (!parsed.success) {
      setErrors(
        Object.fromEntries(
          parsed.error.issues.map((issue) => [issue.path[0] as keyof LoginFormValues, issue.message]),
        ),
      );
      return;
    }

    setErrors({});
    setLoading(true);

    try {
      const success = await login(parsed.data);
      if (!success) {
        setFailure('We could not sign you in. Check your details and try again.');
        setValues((current) => ({ ...current, password: '' }));
        return;
      }

      // Clear sensitive password from state immediately
      setValues({ identifier: '', password: '', conferenceEditionId: '' });

      const nextParam = typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('next')
        : null;
      const target = isValidReturnPath(nextParam) ? nextParam! : '/dashboard';
      router.replace(target);
    } catch (error) {
      setValues((current) => ({ ...current, password: '' }));
      if (error instanceof ApiError) {
        if (error.code === 'AUTHENTICATION_FAILED') {
          setFailure('We could not sign you in. Check your details and try again.');
        } else if (error.code === 'RATE_LIMITED') {
          setFailure('Too many login attempts. Please wait a few minutes and try again.');
        } else if (error.code === 'NETWORK_ERROR') {
          setFailure('The backend API could not be reached. Please check your connection and try again.');
        } else {
          setFailure(error.message || 'We could not sign you in right now. Please try again later.');
        }
      } else {
        setFailure('We could not sign you in right now. Please try again later.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="login-form" onSubmit={submit} noValidate>
      <label className="field-label" htmlFor="identifier">
        Email or registration ID
      </label>
      <div className={`field-wrap${errors.identifier ? ' field-wrap--error' : ''}`}>
        <Mail size={17} aria-hidden="true" />
        <input
          id="identifier"
          name="identifier"
          autoComplete="username"
          autoCapitalize="none"
          value={values.identifier}
          onChange={(event) => {
            const nextIdentifier = event.target.value;
            setValues((current) => ({ ...current, identifier: nextIdentifier }));
            if (errors.identifier) {
              setErrors((current) => ({ ...current, identifier: undefined }));
            }
          }}
          aria-invalid={Boolean(errors.identifier)}
          aria-describedby={errors.identifier ? 'identifier-error' : undefined}
          placeholder="admin@organization.org or REG-XXXXX"
        />
      </div>
      {errors.identifier && <p id="identifier-error" className="field-error">{errors.identifier}</p>}

      {shouldDisplayEditionField && (
        <div className="edition-field-group">
          <label className="field-label" htmlFor="conferenceEditionId">
            Conference edition
          </label>
          <div className={`field-wrap${errors.conferenceEditionId ? ' field-wrap--error' : ''}`}>
            <KeyRound size={17} aria-hidden="true" />
            <select
              id="conferenceEditionId"
              name="conferenceEditionId"
              value={values.conferenceEditionId ?? ''}
              onChange={(event) => {
                setValues((current) => ({ ...current, conferenceEditionId: event.target.value }));
                if (errors.conferenceEditionId) setErrors((current) => ({ ...current, conferenceEditionId: undefined }));
              }}
              aria-invalid={Boolean(errors.conferenceEditionId)}
              aria-describedby={errors.conferenceEditionId ? 'edition-error' : 'edition-help'}
            >
              <option value="">{loadingEditions ? 'Loading editions…' : 'Select an edition'}</option>
              {editions.map((edition) => <option key={edition.id} value={edition.id}>{edition.name} ({edition.editionCode})</option>)}
            </select>
          </div>
          {errors.conferenceEditionId ? (
            <p id="edition-error" className="field-error">{errors.conferenceEditionId}</p>
          ) : (
            <p id="edition-help" className="field-help" style={{ fontSize: '0.8rem', color: '#666', marginTop: '4px' }}>
              {editionsError || 'Choose the conference edition linked to your registration ID.'}
            </p>
          )}
        </div>
      )}

      <div className="password-label-row">
        <label className="field-label" htmlFor="password">
          Password
        </label>
      </div>
      <div className={`field-wrap${errors.password ? ' field-wrap--error' : ''}`}>
        <LockKeyhole size={17} aria-hidden="true" />
        <input
          id="password"
          name="password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          value={values.password}
          onChange={(event) => {
            const nextPassword = event.target.value;
            setValues((current) => ({ ...current, password: nextPassword }));
            if (errors.password) {
              setErrors((current) => ({ ...current, password: undefined }));
            }
          }}
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? 'password-error' : undefined}
          placeholder="Enter your password"
        />
        <button
          className="password-toggle"
          type="button"
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          onClick={() => setShowPassword((value) => !value)}
        >
          {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      {errors.password && <p id="password-error" className="field-error">{errors.password}</p>}

      {failure && (
        <p className="form-error" role="alert">
          {failure}
        </p>
      )}

      <button className="button button--primary login-submit" type="submit" disabled={loading}>
        {loading ? (
          <>
            <LoaderCircle className="spin" size={17} /> Signing in…
          </>
        ) : (
          'Sign in'
        )}
      </button>
      <p className="login-security">
        <LockKeyhole size={14} aria-hidden="true" /> Your session is protected with secure cookies.
      </p>
    </form>
  );
}
