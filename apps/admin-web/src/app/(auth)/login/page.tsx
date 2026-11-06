import type { Metadata } from 'next';
import { LoginForm } from '@/components/auth/login-form';

export const metadata: Metadata = { title: 'Sign in' };

export default function LoginPage() {
  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <div className="brand-mark" aria-hidden="true">C</div>
        <p className="eyebrow">CONFERENCE PLATFORM</p>
        <h1 id="login-title">Welcome back</h1>
        <p className="muted">Sign in to your organization workspace.</p>
        <LoginForm />
        <p className="auth-footnote">Access is provided by your conference administrator.</p>
      </section>
    </main>
  );
}
