import type { Metadata } from 'next';
import { Activity, CalendarDays, Users, Zap } from 'lucide-react';
import { Card } from '@/components/ui/card';

export const metadata: Metadata = { title: 'Overview' };

const metrics = [
  { label: 'Participants', icon: Users },
  { label: 'Upcoming sessions', icon: CalendarDays },
  { label: 'Recent activity', icon: Activity },
];

export default function DashboardPage() {
  return (
    <div className="page-stack">
      <section className="welcome-panel">
        <div>
          <p className="eyebrow">OVERVIEW</p>
          <h1>Welcome to your workspace</h1>
          <p className="muted">Choose an organization and conference edition to get started.</p>
        </div>
        <div className="conference-placeholder" aria-label="Conference selector placeholder">
          <span className="status-dot" />
          <span>No conference selected</span>
        </div>
      </section>

      <section className="metric-grid" aria-label="Conference summary">
        {metrics.map(({ label, icon: Icon }) => (
          <Card key={label} className="metric-card">
            <div className="metric-card__top"><span>{label}</span><Icon size={18} aria-hidden="true" /></div>
            <p className="empty-value">—</p>
            <p className="muted">Data will appear when this module is connected.</p>
          </Card>
        ))}
      </section>

      <section className="dashboard-grid">
        <Card className="content-card">
          <div className="card-heading"><div><h2>Upcoming schedule</h2><p className="muted">Sessions for the selected edition</p></div><CalendarDays size={19} aria-hidden="true" /></div>
          <div className="empty-state"><span className="empty-icon"><CalendarDays size={21} /></span><p>No schedule data is connected yet.</p></div>
        </Card>
        <Card className="content-card">
          <div className="card-heading"><div><h2>Quick actions</h2><p className="muted">Common administration tasks</p></div><Zap size={19} aria-hidden="true" /></div>
          <div className="empty-state"><span className="empty-icon"><Zap size={21} /></span><p>Actions become available as conference modules are added.</p></div>
        </Card>
      </section>
    </div>
  );
}
