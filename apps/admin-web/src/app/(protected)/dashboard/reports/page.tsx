'use client';

import { useEffect, useMemo, useState } from 'react';
import { Download, FileBarChart2, LockKeyhole } from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { Card } from '@/components/ui/card';
import { participantApi } from '@/features/participants/api/participant-api';
import { speakerApi } from '@/features/speakers/api/speaker-api';
import { programmeApi } from '@/features/programme/api/programme-api';
import { attendanceApi } from '@/features/attendance/api/attendance-api';
import { transportApi } from '@/features/transport/api/transport-api';
import { announcementApi } from '@/features/announcements/api/announcement-api';

type Row = Record<string, string | number | null | undefined>;
const categories = [
  { id: 'participants', label: 'Participants', permission: 'participant.read' },
  { id: 'speakers', label: 'Speakers', permission: 'speaker.read' },
  { id: 'programme', label: 'Programme', permission: 'programme.read' },
  { id: 'attendance', label: 'Attendance', permission: 'attendance.report.read' },
  { id: 'transport', label: 'Transport', permission: 'transport.report.read' },
  { id: 'volunteers', label: 'Volunteers', permission: 'volunteer.manage' },
  { id: 'announcements', label: 'Announcements', permission: 'announcement.admin.read' },
] as const;
const future = ['Accommodation', 'Hospitality', 'Feedback'];

function csvCell(value: unknown) { const raw = value == null ? '' : String(value); return `"${raw.replaceAll('"', '""')}"`; }
function downloadCsv(name: string, rows: Row[]) {
  if (!rows.length) return;
  const columns = Object.keys(rows[0]);
  const content = [columns, ...rows.map((row) => columns.map((key) => row[key]))].map((line) => line.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([`\ufeff${content}`], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${name}-report.csv`; anchor.click(); URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const { accessToken, activeConference, permissions, user } = useSession();
  const available = categories.filter((item) => permissions.has(item.permission));
  const [category, setCategory] = useState<string>(available[0]?.id ?? '');
  const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Row[]>([]); const [total, setTotal] = useState(0); const [summary, setSummary] = useState<Row[]>([]);
  const [loadedScope, setLoadedScope] = useState('');
  const [loading, setLoading] = useState(false); const [error, setError] = useState('');
  const active = categories.find((item) => item.id === category);
  const csvName = active?.label.toLowerCase() ?? 'report';
  const scopeKey = JSON.stringify([user?.id, activeConference?.id, category, page, from, to, [...permissions].sort()]);
  const visibleRows = useMemo(() => loadedScope === scopeKey ? rows : [], [loadedScope, rows, scopeKey]);
  const visibleTotal = loadedScope === scopeKey ? total : 0;
  const visibleSummary = loadedScope === scopeKey ? summary : [];
  const supportsDateRange = ['participants', 'attendance', 'announcements'].includes(category);
  const supportsSingleDate = ['programme', 'transport'].includes(category);
  const columns = useMemo(() => visibleRows.length ? Object.keys(visibleRows[0]) : [], [visibleRows]);
  const reportBody = loading
    ? <div className="empty-state">Loading authorized report data...</div>
    : category === 'volunteers'
      ? <div className="empty-state">Volunteer management and reporting are not connected to a backend endpoint yet.</div>
      : visibleRows.length > 0
        ? <>
            <div className="table-wrap"><table className="data-table"><thead><tr>{columns.map((key) => <th key={key}>{key}</th>)}</tr></thead><tbody>{visibleRows.map((row, index) => <tr key={index}>{columns.map((key) => <td key={key}>{row[key] == null ? '-' : String(row[key])}</td>)}</tr>)}</tbody></table></div>
            {visibleTotal > 25 && <div className="report-pagination"><span>Page {page} | {visibleTotal} records</span><button className="button button--secondary" disabled={page <= 1} onClick={() => setPage((v) => v - 1)}>Previous</button><button className="button button--secondary" disabled={page * 25 >= visibleTotal} onClick={() => setPage((v) => v + 1)}>Next</button></div>}
          </>
        : !error ? <div className="empty-state">No records for the selected filters.</div> : null;

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!accessToken || !activeConference || !active || !permissions.has('report.read') || !permissions.has(active.permission)) { setRows([]); setSummary([]); setTotal(0); return; }
      setLoading(true); setError('');
      try {
        const id = activeConference.id;
        let nextRows: Row[] = []; let nextSummary: Row[] = []; let count = 0;
        if (category === 'participants') {
          const result = await participantApi.list(accessToken, id, { page, limit: 25, registeredFrom: from || undefined, registeredTo: to || undefined });
          nextRows = result.participants.map(({ registrationId, name, email, participantCategory, membershipStatus, createdAt }) => ({ registrationId, name, email, category: participantCategory, status: membershipStatus, registeredAt: createdAt })); count = result.pagination.total;
          nextSummary = [{ label: 'Matching participants', value: count }, { label: 'Rows on this page', value: nextRows.length }];
        } else if (category === 'speakers') {
          const result = await speakerApi.list(accessToken, id, { page, limit: 25 });
          nextRows = result.speakers.map(({ name, email, status, affiliation, createdAt }) => ({ name, email, status, affiliation, createdAt })); count = result.pagination.total;
          nextSummary = [{ label: 'Speakers', value: count }, { label: 'Rows on this page', value: nextRows.length }];
        } else if (category === 'programme') {
          const result = await programmeApi.listSessions(accessToken, id, { page, limit: 25, sessionDate: from || to || undefined });
          nextRows = result.sessions.map(({ title, sessionType, sessionDate, startTime, endTime, status, track, room }) => ({ title, type: sessionType, date: sessionDate, startTime, endTime, status, track: track?.name, room: room?.name })); count = result.pagination.total;
          nextSummary = [{ label: 'Sessions', value: count }, { label: 'Rows on this page', value: nextRows.length }];
        } else if (category === 'attendance') {
          const [report, overview] = await Promise.all([attendanceApi.reports(id, accessToken, from || undefined, to || undefined), attendanceApi.overview(id, accessToken)]);
          nextRows = report.eventByDate.map(({ day, count: dayCount }) => ({ date: day, checkIns: dayCount })); count = nextRows.length;
          nextSummary = [{ label: 'Eligible participants', value: overview.eligible }, { label: 'Checked in', value: overview.checkedIn }, { label: 'Attendance', value: `${overview.attendancePercentage}%` }];
        } else if (category === 'transport') {
          const result = await transportApi.report(accessToken, id, { page, limit: 25, date: from || to || undefined });
          nextRows = result.report.passengerDetails.map((row) => ({ registrationId: row.registrationId, participant: row.participantName, tripId: row.tripId, status: row.status, pickup: row.pickupLocation, drop: row.dropLocation, requestedPickupAt: row.requestedPickupAt, passengers: row.passengerCount })); count = result.pagination.total;
          nextSummary = [{ label: 'Passenger rows', value: result.report.passengerDetails.length }, { label: 'No-shows', value: result.report.noShowPassengers }, { label: 'Cancelled passengers', value: result.report.cancelledPassengers }];
        } else if (category === 'announcements') {
          const result = await announcementApi.list(accessToken, id, { page, limit: 25, publishedFrom: from ? `${from}T00:00:00.000Z` : undefined, publishedTo: to ? `${to}T23:59:59.999Z` : undefined });
          nextRows = result.announcements.map(({ title, status, priority, publishedAt, recipientCount, authorName }) => ({ title, status, priority, publishedAt, recipientCount, author: authorName })); count = result.pagination.total;
          nextSummary = [{ label: 'Announcements', value: result.metrics.total }, { label: 'Published', value: result.metrics.published }, { label: 'Unread recipients', value: result.metrics.unreadRecipients }];
        } else if (category === 'volunteers') {
          nextSummary = [{ label: 'Availability', value: 'No volunteer reporting endpoint is exposed yet' }];
        }
        if (!cancelled) { setRows(nextRows); setSummary(nextSummary); setTotal(count); setLoadedScope(scopeKey); }
      } catch (reason) { if (!cancelled) { setRows([]); setSummary([]); setTotal(0); setError(reason instanceof Error ? reason.message : 'Report could not be loaded.'); } }
      finally { if (!cancelled) setLoading(false); }
    }
    void load(); return () => { cancelled = true; };
  }, [accessToken, activeConference, category, from, to, page, active, permissions, scopeKey, user?.id]);

  if (!permissions.has('report.read')) return <div className="page-stack"><h1>Reports</h1><Card className="content-card"><p>You do not have access to reports.</p></Card></div>;
  return <div className="page-stack">
    <header className="page-heading"><div><p className="eyebrow">WORKSPACE | {activeConference?.editionCode ?? 'NO EDITION'}</p><h1>Reports</h1><p className="muted">Conference reports from permission-checked module data.</p></div></header>
    {!activeConference ? <Card className="content-card">Select a conference edition to view reports.</Card> : <>
      <div className="report-layout"><nav className="report-categories" aria-label="Report categories">
        <h2>Available reports</h2>{available.map((item) => <button type="button" key={item.id} className={category === item.id ? 'report-category report-category--active' : 'report-category'} onClick={() => { setPage(1); setCategory(item.id); }}>{item.label}</button>)}
        {available.length === 0 && <p className="muted">No report categories are assigned to your account.</p>}
        <h2 className="report-future-heading">Planned</h2>{future.map((label) => <div className="report-future" key={label}><LockKeyhole size={14} />{label}<span>Later</span></div>)}
      </nav><section className="report-content"><Card className="content-card">
        <div className="card-heading"><div><h2>{active?.label ?? 'Select a report'}</h2><p className="muted">{active ? `${visibleTotal} matching records` : 'Choose an authorized report category.'}</p></div><FileBarChart2 size={19} /></div>
        <div className="report-filters">{supportsDateRange ? <><label>From<input type="date" value={from} onChange={(e) => { setPage(1); setFrom(e.target.value); }} /></label><label>To<input type="date" value={to} onChange={(e) => { setPage(1); setTo(e.target.value); }} /></label></> : supportsSingleDate ? <label>Report date<input type="date" value={from} onChange={(e) => { setPage(1); setFrom(e.target.value); }} /></label> : <span className="muted">Date filters are not available for this source API.</span>}<button className="button button--secondary" disabled={!visibleRows.length} onClick={() => downloadCsv(csvName, visibleRows)}><Download size={16} /> Export current page CSV</button></div>
        {visibleSummary.length > 0 && <div className="report-metrics">{visibleSummary.map((metric) => <div className="report-metric" key={String(metric.label)}><span>{metric.label}</span><strong>{metric.value}</strong></div>)}</div>}
        {error && <p className="form-error" role="alert">{error}</p>}
        {reportBody}
        <p className="muted report-scope-note">CSV export includes the rows currently displayed and returned by the authorized module endpoint.</p>
      </Card></section></div>
    </>}
  </div>;
}


