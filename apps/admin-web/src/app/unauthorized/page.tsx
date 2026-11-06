import Link from 'next/link';

export default function UnauthorizedPage() {
  return (
    <main className="auth-page">
      <section className="auth-card centered-card">
        <div className="brand-mark" aria-hidden="true">C</div>
        <p className="eyebrow">ACCESS RESTRICTED</p>
        <h1>Access unavailable</h1>
        <p className="muted">Your account does not have permission to open this workspace.</p>
        <Link className="button button--primary button--link" href="/dashboard">Return to overview</Link>
      </section>
    </main>
  );
}
