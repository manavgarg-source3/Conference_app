'use client';

import { useMemo } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Activity, CalendarDays, Users, UserPlus, LifeBuoy, Megaphone } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useSession } from '@/components/providers/session-provider';
import { useParticipantsQuery } from '@/features/participants/hooks/use-participants';
import { useSessionsQuery } from '@/features/programme/hooks/use-programme';

export default function DashboardPage() {
  const { activeConference, hasPermission } = useSession();
  const editionId = activeConference?.id;
  const canReadParticipants = hasPermission('participant.read');
  const canReadProgramme = hasPermission('programme.read') || hasPermission('agenda.read') || hasPermission('programme.manage');
  const participants = useParticipantsQuery(editionId, { page: 1, limit: 1 });
  const sessions = useSessionsQuery(editionId, { page: 1, limit: 100 });
  const upcoming = useMemo(() => {
    const now = Date.now();
    return (sessions.data?.sessions ?? [])
      .filter((session) => session.status === 'PUBLISHED' && session.startTime && new Date(session.startTime).getTime() >= now)
      .sort((a, b) => new Date(a.startTime!).getTime() - new Date(b.startTime!).getTime())
      .slice(0, 5);
  }, [sessions.data]);

  const metrics = [
    { label: 'Participants', value: canReadParticipants ? participants.data?.pagination.total : null, loading: participants.isLoading, icon: Users },
    { label: 'Upcoming sessions', value: canReadProgramme ? upcoming.length : null, loading: sessions.isLoading, icon: CalendarDays },
  ];

  return (
    <div className="page-stack">
      <section className="welcome-panel">
        <div>
          <p className="eyebrow">OVERVIEW</p>
          <h1>Welcome to your workspace</h1>
          <p className="muted">{activeConference ? `Live summary for ${activeConference.name}.` : 'Choose a conference edition to get started.'}</p>
        </div>
        <div className="conference-placeholder"><span className="status-dot" /><span>{activeConference?.editionCode ?? activeConference?.name ?? 'No conference selected'}</span></div>
      </section>

      <section className="metric-grid" aria-label="Conference summary">
        {metrics.map(({ label, value, loading, icon: Icon }) => (
          <Card key={label} className="metric-card">
            <div className="metric-card__top"><span>{label}</span><Icon size={18} aria-hidden="true" /></div>
            <p className="empty-value">{loading ? '…' : value === null ? '—' : value ?? '—'}</p>
            <p className="muted">{value === null ? 'Not available for your role' : 'For the selected conference edition'}</p>
          </Card>
        ))}
        <Card className="metric-card"><div className="metric-card__top"><span>Programme sessions</span><Activity size={18} aria-hidden="true" /></div><p className="empty-value">{sessions.isLoading ? '…' : canReadProgramme ? sessions.data?.pagination.total ?? 0 : '—'}</p><p className="muted">All sessions in this edition</p></Card>
      </section>

      <section className="dashboard-grid">
        <Card className="content-card">
          <div className="card-heading"><div><h2>Upcoming schedule</h2><p className="muted">Published sessions for the selected edition</p></div><CalendarDays size={19} aria-hidden="true" /></div>
          {!canReadProgramme ? <div className="empty-state"><p>Your role cannot view the programme.</p></div> : sessions.isError ? <div className="empty-state"><p>Could not load sessions. Try the Programme page.</p></div> : upcoming.length ? <div className="empty-state" style={{ alignContent: 'start', justifyItems: 'stretch', textAlign: 'left' }}>{upcoming.map((session) => <Link key={session.id} href={`/dashboard/programme/${session.id}`} className="nav-link"><span>{session.title}</span><span className="muted">{new Date(session.startTime!).toLocaleString()}</span></Link>)}</div> : <div className="empty-state"><p>No upcoming published sessions.</p></div>}
        </Card>
        <Card className="content-card">
          <div className="card-heading"><div><h2>Quick actions</h2><p className="muted">Open common administration tasks</p></div></div>
          <div className="empty-state" style={{ alignContent: 'start', justifyItems: 'stretch', textAlign: 'left' }}>
            {hasPermission('participant.create') && <Link className="nav-link" href="/dashboard/participants"><UserPlus size={17} /> Manage participants</Link>}
            {(hasPermission('helpdesk.ticket.read') || hasPermission('helpdesk.ticket.manage')) && <Link className="nav-link" href="/dashboard/helpdesk"><LifeBuoy size={17} /> Open Helpdesk</Link>}
            {(hasPermission('announcement.admin.read') || hasPermission('announcement.manage')) && <Link className="nav-link" href="/dashboard/announcements"><Megaphone size={17} /> Manage announcements</Link>}
            {canReadProgramme && <Link className="nav-link" href="/dashboard/programme"><CalendarDays size={17} /> Manage programme</Link>}
          </div>
        </Card>
      </section>
    </div>
  );
}
