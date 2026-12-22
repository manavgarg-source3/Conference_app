'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, CalendarDays, CheckCircle2, Clock3, FileBarChart, LogIn, LogOut, QrCode, Search, ShieldAlert, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useSession } from '@/components/providers/session-provider';
import { attendanceApi, type AttendanceGateType, type ParticipantPassType } from '@/features/attendance/api/attendance-api';
import { PassTypeBadge } from '@/features/participants/components/participant-status-badge';
import { subscribeRealtime } from '@/lib/realtime/socket-client';

type AttendanceTab = 'overview' | 'event' | 'sessions' | 'reports';

function formatPassLabel(passType?: ParticipantPassType): string {
  switch (passType) {
    case 'WORKSHOP_ONLY':
      return 'Workshop Only';
    case 'CONFERENCE_ONLY':
      return 'Conference Only';
    default:
      return 'Conference + Workshop';
  }
}

export default function AttendancePage() {
  const { activeConference, accessToken, hasPermission } = useSession();
  const queryClient = useQueryClient();
  const [registrationId, setRegistrationId] = useState('');
  const [qrToken, setQrToken] = useState('');
  const [gateType, setGateType] = useState<AttendanceGateType>('ALL');
  const [search, setSearch] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [reportFrom, setReportFrom] = useState('');
  const [reportTo, setReportTo] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [activeTab, setActiveTab] = useState<AttendanceTab>('overview');

  const canReadEvent = hasPermission('attendance.event.read');
  const canCheckIn = hasPermission('attendance.event.checkin') || hasPermission('attendance.scan');
  const canCheckOut = hasPermission('attendance.event.checkout');
  const canReadSessions = hasPermission('attendance.session.read');
  const canMarkSessions = hasPermission('attendance.session.mark');
  const canCorrect = hasPermission('attendance.correct');
  const canReport = hasPermission('attendance.report.read');

  useEffect(() => {
    if (!activeConference?.id || !accessToken || !canReport) return;
    return subscribeRealtime(accessToken, activeConference.id, 'attendance', ['attendance.checkin.created', 'attendance.checkin.updated', 'attendance.checkout.created', 'attendance.session.count_updated', 'attendance.summary.updated'], () => {
      void queryClient.invalidateQueries({ queryKey: ['attendance', 'summary', activeConference.id] });
      void queryClient.invalidateQueries({ queryKey: ['attendance', 'reports', activeConference.id] });
      void queryClient.invalidateQueries({ queryKey: ['attendance', 'events', activeConference.id] });
    });
  }, [activeConference?.id, accessToken, canReport, queryClient]);

  const { data: summary, isLoading, isError } = useQuery({
    queryKey: ['attendance', 'summary', activeConference?.id, accessToken],
    queryFn: () => attendanceApi.overview(activeConference!.id, accessToken!),
    enabled: Boolean(activeConference && accessToken && canReport),
  });
  const { data: report } = useQuery({
    queryKey: ['attendance', 'reports', activeConference?.id, accessToken, reportFrom, reportTo],
    queryFn: () => attendanceApi.reports(activeConference!.id, accessToken!, reportFrom || undefined, reportTo || undefined),
    enabled: Boolean(activeConference && accessToken && canReport),
  });
  const { data: events, isLoading: isLoadingEvents } = useQuery({
    queryKey: ['attendance', 'events', activeConference?.id, accessToken, search],
    queryFn: () => attendanceApi.events(activeConference!.id, accessToken!, search),
    enabled: Boolean(activeConference && accessToken && canReadEvent),
  });
  const { data: sessions } = useQuery({
    queryKey: ['attendance', 'sessions', activeConference?.id, accessToken],
    queryFn: () => attendanceApi.sessions(activeConference!.id, accessToken!),
    enabled: Boolean(activeConference && accessToken && canReadSessions),
  });
  const { data: attendees, isLoading: isLoadingAttendees } = useQuery({
    queryKey: ['attendance', 'session', activeConference?.id, sessionId, search],
    queryFn: () => attendanceApi.session(activeConference!.id, sessionId, accessToken!, search),
    enabled: Boolean(activeConference && accessToken && sessionId && canReadSessions),
  });

  const invalidate = async () => queryClient.invalidateQueries({ queryKey: ['attendance'] });
  const checkIn = useMutation({
    mutationFn: () => attendanceApi.checkIn(activeConference!.id, accessToken!, registrationId.trim()),
    onSuccess: async (result) => {
      setActionError('');
      const passSuffix = result.participant.passType ? ` (${formatPassLabel(result.participant.passType)})` : '';
      setNotice(result.duplicate ? `${result.participant.user.name}${passSuffix} is already checked in.` : `${result.participant.user.name}${passSuffix} checked in successfully.`);
      setRegistrationId('');
      await invalidate();
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : 'Could not check in participant.');
    },
  });
  const checkOut = useMutation({
    mutationFn: () => attendanceApi.checkOut(activeConference!.id, accessToken!, registrationId.trim()),
    onSuccess: async () => { setActionError(''); setNotice('Participant checked out successfully.'); setRegistrationId(''); await invalidate(); },
    onError: (err) => { setActionError(err instanceof Error ? err.message : 'Could not check out participant.'); },
  });
  const scan = useMutation({
    mutationFn: () => attendanceApi.scan(activeConference!.id, accessToken!, qrToken.trim(), gateType),
    onSuccess: async (result) => {
      setActionError('');
      const passSuffix = result.participant.passType ? ` (${formatPassLabel(result.participant.passType)})` : '';
      setNotice(result.duplicate ? `${result.participant.user.name}${passSuffix} is already checked in.` : `${result.participant.user.name}${passSuffix} checked in successfully.`);
      setQrToken('');
      await invalidate();
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : 'Could not verify QR token.');
    },
  });
  const mark = useMutation({
    mutationFn: (input: { registrationId: string; status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED'; reason?: string }) => attendanceApi.markSession(activeConference!.id, sessionId, accessToken!, input.registrationId, input.status, input.reason),
    onSuccess: async (_, input) => {
      setActionError('');
      setNotice(`${input.registrationId} marked ${input.status.toLowerCase()}.`);
      await invalidate();
      await queryClient.invalidateQueries({ queryKey: ['attendance', 'session'] });
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : 'Could not update session attendance.');
    },
  });

  const markParticipant = (registration: string, status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED', correcting: boolean) => {
    const needsReason = correcting || status === 'ABSENT' || status === 'EXCUSED';
    const reason = needsReason ? window.prompt(`${correcting ? 'Correction reason' : 'Reason'} for ${registration} (${status.toLowerCase()}):`)?.trim() : undefined;
    if (needsReason && (!reason || reason.length < 5)) return;
    mark.mutate({ registrationId: registration, status, ...(reason ? { reason } : {}) });
  };

  const correctVisit = async (row: NonNullable<typeof events>['items'][number]) => {
    const checkInAt = window.prompt('Correct check-in time (ISO 8601)', row.checkInAt);
    if (checkInAt === null) return;
    const checkOutAt = window.prompt('Correct check-out time (ISO 8601), or leave blank for still checked in', row.checkOutAt ?? '');
    if (checkOutAt === null) return;
    const reason = window.prompt('Correction reason (required)')?.trim();
    if (!reason || reason.length < 5) return;
    try {
      await attendanceApi.correctEvent(activeConference!.id, accessToken!, row.id, checkInAt, checkOutAt || null, reason);
      setNotice(`Attendance for ${row.membership.registrationId} was corrected.`);
      await invalidate();
    } catch {
      setNotice('Attendance correction failed. Check the timestamps and correction permission.');
    }
  };

  if (!activeConference) return (
    <div className="page-stack">
      <header><p className="eyebrow">ATTENDANCE</p><h1>Attendance</h1></header>
      <Card className="empty-module"><CalendarDays size={24} /><h2>Select a conference edition</h2><p className="muted">Choose an edition from the navigation bar to view attendance.</p></Card>
    </div>
  );

  if (!canReadEvent && !canReadSessions && !canReport) return (
    <div className="page-stack">
      <header><p className="eyebrow">ACCESS RESTRICTED</p><h1>Attendance</h1></header>
      <Card className="empty-module"><ShieldAlert size={24} /><h2>Permission denied</h2><p className="muted">Your membership does not have attendance access for this conference.</p></Card>
    </div>
  );

  const tabs: Array<{ id: AttendanceTab; label: string; icon: LucideIcon }> = [
    ...(canReport ? [{ id: 'overview' as const, label: 'Overview', icon: Activity }] : []),
    ...(canReadEvent || canCheckIn ? [{ id: 'event' as const, label: 'Event attendance', icon: QrCode }] : []),
    ...(canReadSessions ? [{ id: 'sessions' as const, label: 'Session attendance', icon: CalendarDays }] : []),
    ...(canReport ? [{ id: 'reports' as const, label: 'Reports', icon: FileBarChart }] : []),
  ];
  const selectedTab = tabs.some(({ id }) => id === activeTab) ? activeTab : tabs[0]?.id ?? 'event';
  const statCards: Array<{ icon: LucideIcon; label: string; value: string | number }> = [
    { icon: Users, label: 'Eligible participants', value: summary?.eligible ?? '—' },
    { icon: LogIn, label: 'Currently checked in', value: summary?.checkedIn ?? '—' },
    { icon: LogOut, label: 'Checked out', value: summary?.checkedOut ?? '—' },
    { icon: Clock3, label: 'Not checked in', value: summary?.notCheckedIn ?? '—' },
    { icon: Activity, label: 'Attendance', value: summary ? `${summary.attendancePercentage}%` : '—' },
  ];

  return (
    <div className="page-stack attendance-page">
      <header className="attendance-page__header">
        <div>
          <p className="eyebrow">WORKSPACE &middot; {activeConference.editionCode}</p>
          <h1>Attendance</h1>
          <p className="muted">Manage venue check-ins and programme session attendance for <strong>{activeConference.name}</strong>.</p>
        </div>
      </header>

      {notice && <div className="attendance-notice" role="status"><CheckCircle2 size={17} />{notice}</div>}
      {actionError && <Card className="attendance-error" role="alert">{actionError}</Card>}
      {isError && <Card className="attendance-error" role="alert">Attendance summary could not be loaded. Refresh the page and try again.</Card>}

      {canReport && <section className="attendance-stat-grid" aria-label="Attendance overview">
        {statCards.map(({ icon: Icon, label, value }) => (
          <Card className="attendance-stat-card" key={label}>
            <div className="attendance-stat-card__label"><span className="attendance-stat-card__icon"><Icon size={17} /></span>{label}</div>
            <strong>{isLoading ? '—' : String(value)}</strong>
          </Card>
        ))}
      </section>}

      <Card className="attendance-tabs-card">
        <nav className="attendance-tabs" aria-label="Attendance sections">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" aria-current={selectedTab === id ? 'page' : undefined} className={`attendance-tab${selectedTab === id ? ' attendance-tab--active' : ''}`} onClick={() => setActiveTab(id)}>
              <Icon size={16} />{label}
            </button>
          ))}
        </nav>
      </Card>

      {selectedTab === 'overview' && <div className="attendance-content-grid">
        <Card className="attendance-panel attendance-panel--wide">
          <div className="attendance-panel__heading"><div><h2>Event attendance</h2><p className="muted">Conference venue entry is tracked separately from each programme session.</p></div><span className="attendance-timezone">{activeConference.timezone ?? 'UTC'}</span></div>
          <div className="attendance-overview-row"><div><span>Currently checked in</span><strong>{summary?.checkedIn ?? '—'}</strong></div><div><span>Checked out</span><strong>{summary?.checkedOut ?? '—'}</strong></div><div><span>Not checked in</span><strong>{summary?.notCheckedIn ?? '—'}</strong></div><div><span>Attendance</span><strong>{summary ? `${summary.attendancePercentage}%` : '—'}</strong></div></div>
          <div className="attendance-panel__footer"><span className="muted">{summary?.eligible ?? 0} eligible participants</span><button type="button" className="button" onClick={() => setActiveTab('event')}>Open event directory</button></div>
        </Card>
        <Card className="attendance-panel">
          <div className="attendance-panel__heading"><div><h2>Session attendance</h2><p className="muted">Status totals across programme sessions.</p></div><CalendarDays size={19} className="attendance-panel__heading-icon" /></div>
          <div className="attendance-status-list">{Object.entries(summary?.sessionSummary ?? {}).length ? Object.entries(summary?.sessionSummary ?? {}).map(([status, count]) => <div key={status}><span className={`attendance-status attendance-status--${status.toLowerCase()}`}>{status.toLowerCase()}</span><strong>{count}</strong></div>) : <p className="muted">No session marks recorded yet.</p>}</div>
          {canReadSessions && <div className="attendance-panel__footer"><span className="muted">Track participants by session.</span><button type="button" className="button" onClick={() => setActiveTab('sessions')}>View sessions</button></div>}
        </Card>
      </div>}

      {selectedTab === 'event' && <div className="attendance-section-stack">
        {canCheckIn && <Card className="attendance-panel">
          <div className="attendance-panel__heading"><div><h2>Venue check-in</h2><p className="muted">Scan a short-lived attendee token or use a registration ID for manual lookup.</p></div><span className="attendance-panel__heading-icon"><QrCode size={19} /></span></div>
          <div className="attendance-scanner-grid">
            <div className="attendance-form-field"><label htmlFor="attendance-gate-type">Gate / Check-in Scope</label><select id="attendance-gate-type" value={gateType} onChange={(e) => setGateType(e.target.value as AttendanceGateType)}><option value="ALL">All Gates (Any valid pass)</option><option value="CONFERENCE">Conference Gate (Blocks Workshop Only)</option><option value="WORKSHOP">Workshop Gate (Blocks Conference Only)</option></select></div>
            <div className="attendance-form-field"><label htmlFor="attendance-qr-token">QR token</label><div className="attendance-input-action"><input id="attendance-qr-token" value={qrToken} onChange={(e) => setQrToken(e.target.value)} placeholder="Paste short-lived attendance token" /><button type="button" className="button button--primary" disabled={!qrToken.trim() || scan.isPending} onClick={() => scan.mutate()}><CheckCircle2 size={16} />Scan token</button></div><span className="attendance-field-help">Browser camera scanning is not enabled.</span></div>
            <div className="attendance-form-field"><label htmlFor="attendance-registration">Registration ID</label><div className="attendance-input-action"><input id="attendance-registration" value={registrationId} onChange={(e) => setRegistrationId(e.target.value)} placeholder="e.g. IIIC-2027-001" /><button type="button" className="button button--primary" disabled={!registrationId.trim() || checkIn.isPending} onClick={() => checkIn.mutate()}><LogIn size={16} />Manual check-in</button>{canCheckOut && <button type="button" className="button attendance-button--secondary" disabled={!registrationId.trim() || checkOut.isPending} onClick={() => checkOut.mutate()}><LogOut size={16} />Check-out</button>}</div></div>
          </div>
          {(checkIn.isError || checkOut.isError || scan.isError) && !actionError && <p className="attendance-error" role="alert">Could not record attendance. Verify the registration ID or token and try again.</p>}
        </Card>}

        {canReadEvent && <Card className="attendance-directory-card">
          <div className="attendance-directory-heading"><div><h2>Event attendance directory</h2><p className="muted">Participant check-in history for this conference.</p></div><span className="attendance-result-count">{events?.pagination.total ?? 0} visits</span></div>
          <div className="attendance-filter-bar"><div className="attendance-search"><Search size={16} /><label className="sr-only" htmlFor="attendance-search">Search by registration ID</label><input id="attendance-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search registration ID..." /></div></div>
          {isLoadingEvents ? <div className="attendance-loading">Loading event attendance...</div> : <div className="attendance-table-wrap"><table className="attendance-table"><thead><tr><th>Participant</th><th>Registration ID</th><th>Pass Type</th><th>Check-in</th><th>Check-out</th><th>Method</th><th>Status</th>{canCorrect && <th>Actions</th>}</tr></thead><tbody>{events?.items.map((row) => <tr key={row.id}><td className="attendance-person-cell">{row.membership.user.name}</td><td>{row.membership.registrationId}</td><td><PassTypeBadge passType={row.membership.participantProfile?.passType} /></td><td>{new Date(row.checkInAt).toLocaleString(undefined, { timeZone: activeConference.timezone ?? 'UTC' })}</td><td>{row.checkOutAt ? new Date(row.checkOutAt).toLocaleString(undefined, { timeZone: activeConference.timezone ?? 'UTC' }) : '—'}</td><td>{row.checkInMethod.replace('_', ' ')}</td><td><span className={`attendance-status attendance-status--${row.status.toLowerCase()}`}>{row.status.replace('_', ' ').toLowerCase()}</span></td>{canCorrect && <td><button type="button" className="attendance-text-button" onClick={() => void correctVisit(row)}>Correct record</button></td>}</tr>)}{events?.items.length === 0 && <tr><td className="attendance-empty-cell" colSpan={canCorrect ? 8 : 7}>No attendance records match this search.</td></tr>}</tbody></table></div>}
          <div className="attendance-table-footer"><span>Times shown in {activeConference.timezone ?? 'UTC'}.</span><span>{events?.pagination.total ?? 0} records</span></div>
        </Card>}
      </div>}

      {selectedTab === 'sessions' && <Card className="attendance-panel attendance-directory-card">
        <div className="attendance-directory-heading"><div><h2>Session attendance</h2><p className="muted">Choose a published session to view and mark its participants.</p></div></div>
        <div className="attendance-session-toolbar"><div className="attendance-form-field"><label htmlFor="attendance-session">Programme session</label><select id="attendance-session" value={sessionId} onChange={(e) => setSessionId(e.target.value)}><option value="">Choose a published session</option>{sessions?.map((session) => <option key={session.id} value={session.id}>{session.title}{session.sessionType ? ` (${session.sessionType === 'WORKSHOP' ? 'Workshop' : 'Conference'})` : ''}</option>)}</select></div>{sessionId && <div className="attendance-search"><Search size={16} /><label className="sr-only" htmlFor="attendance-session-search">Search participants</label><input id="attendance-session-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search participant or registration ID..." /></div>}</div>
        {!sessionId ? <div className="attendance-empty-state"><CalendarDays size={24} /><strong>Select a session</strong><span>Its eligible participant list will appear here.</span></div> : isLoadingAttendees ? <div className="attendance-loading">Loading session participants...</div> : <div className="attendance-table-wrap"><table className="attendance-table"><thead><tr><th>Participant</th><th>Registration ID</th><th>Pass Type</th><th>Status</th>{canMarkSessions && <th>Update attendance</th>}</tr></thead><tbody>{attendees?.participants.map((participant) => { const isWorkshopSession = attendees.session.sessionType === 'WORKSHOP'; const passType = participant.passType ?? 'BOTH'; const isIneligible = (isWorkshopSession && passType === 'CONFERENCE_ONLY') || (!isWorkshopSession && passType === 'WORKSHOP_ONLY'); return <tr key={participant.membershipId}><td className="attendance-person-cell">{participant.name}</td><td>{participant.registrationId}</td><td><PassTypeBadge passType={passType} /></td><td>{participant.attendance ? <span className={`attendance-status attendance-status--${participant.attendance.status.toLowerCase()}`}>{participant.attendance.status.toLowerCase()}</span> : <span className="attendance-status attendance-status--unmarked">Not marked</span>}</td>{canMarkSessions && <td><div className="attendance-row-actions"><button type="button" className="attendance-text-button" disabled={isIneligible || mark.isPending || (Boolean(participant.attendance) && !canCorrect)} onClick={() => markParticipant(participant.registrationId, 'PRESENT', Boolean(participant.attendance))}>Present</button><button type="button" className="attendance-text-button" disabled={isIneligible || mark.isPending || (Boolean(participant.attendance) && !canCorrect)} onClick={() => markParticipant(participant.registrationId, 'LATE', Boolean(participant.attendance))}>Late</button><button type="button" className="attendance-text-button" disabled={mark.isPending || (Boolean(participant.attendance) && !canCorrect)} onClick={() => markParticipant(participant.registrationId, 'ABSENT', Boolean(participant.attendance))}>Absent</button><button type="button" className="attendance-text-button" disabled={mark.isPending || (Boolean(participant.attendance) && !canCorrect)} onClick={() => markParticipant(participant.registrationId, 'EXCUSED', Boolean(participant.attendance))}>Excused</button></div></td>}</tr>; })}{attendees?.participants.length === 0 && <tr><td className="attendance-empty-cell" colSpan={canMarkSessions ? 5 : 4}>No participants found.</td></tr>}</tbody></table></div>}
      </Card>}

      {selectedTab === 'reports' && <Card className="attendance-panel">
        <div className="attendance-directory-heading"><div><h2>Attendance reports</h2><p className="muted">Review event entry dates and session status totals.</p></div><span className="attendance-timezone">{activeConference.timezone ?? 'UTC'}</span></div>
        <div className="attendance-report-filters"><div className="attendance-form-field"><label htmlFor="attendance-report-from">From</label><input id="attendance-report-from" type="date" value={reportFrom} onChange={(e) => setReportFrom(e.target.value)} /></div><div className="attendance-form-field"><label htmlFor="attendance-report-to">To</label><input id="attendance-report-to" type="date" value={reportTo} onChange={(e) => setReportTo(e.target.value)} /></div></div>
        <div className="attendance-report-grid"><section className="attendance-report-block"><h3>Event entries by date</h3><div className="attendance-report-list">{report?.eventByDate.map((item) => <div key={item.day}><span>{item.day.slice(0, 10)}</span><strong>{item.count} entries</strong></div>)}{report?.eventByDate.length === 0 && <p className="muted">No event attendance in this period.</p>}</div></section><section className="attendance-report-block"><h3>Session attendance</h3><div className="attendance-report-list">{report?.sessionSummary.map((item) => <div key={`${item.sessionId}-${item.status}`}><span>{item.title}<small>{item.status.toLowerCase()}</small></span><strong>{item.count}</strong></div>)}{report?.sessionSummary.length === 0 && <p className="muted">No session attendance in this period.</p>}</div></section></div>
      </Card>}
    </div>
  );
}
