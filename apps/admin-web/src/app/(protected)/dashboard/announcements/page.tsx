'use client';

import { useState } from 'react';
import { Archive, Bell, CalendarClock, Check, CircleAlert, FilePlus2, Megaphone, Search, type LucideIcon } from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { useToast } from '@/components/providers/toast-provider';
import { Card } from '@/components/ui/card';
import { AnnouncementFormDialog } from '@/features/announcements/components/announcement-form-dialog';
import { useAnnouncementAnalytics, useAnnouncementDirectory, useAnnouncementMutations, useEligibleAnnouncementAudiences } from '@/features/announcements/hooks/use-announcements';
import type { AnnouncementAudience, AnnouncementFilters, AnnouncementInput, AnnouncementRecord, AnnouncementStatus } from '@/features/announcements/api/announcement-types';
import { isoToLocalDateTime, localDateTimeToIso } from '@/features/programme/utils/programme-time';

const labels: Record<AnnouncementAudience, string> = {
  ALL_MEMBERS: 'All members', PARTICIPANTS: 'Participants', SPEAKERS: 'Speakers', VOLUNTEERS: 'Volunteers',
  ORGANIZERS: 'Organizers', TRACK_SPECIFIC: 'Track-specific',
};
const statusStyles: Record<AnnouncementStatus, string> = {
  DRAFT: 'bg-zinc-100 text-zinc-700', SCHEDULED: 'bg-amber-100 text-amber-800', PUBLISHED: 'bg-emerald-100 text-emerald-800',
  ARCHIVED: 'bg-zinc-200 text-zinc-600', CANCELLED: 'bg-rose-100 text-rose-800',
};
const priorityStyles = { NORMAL: 'bg-zinc-100 text-zinc-700', IMPORTANT: 'bg-indigo-100 text-indigo-800', URGENT: 'bg-rose-100 text-rose-800' };

function formatDate(value: string | null, timezone: string) {
  if (!value) return '—';
  return new Intl.DateTimeFormat(undefined, { timeZone: timezone, dateStyle: 'medium' }).format(new Date(value));
}

function formatTime(value: string | null, timezone: string) {
  if (!value) return '—';
  return new Intl.DateTimeFormat(undefined, { timeZone: timezone, timeStyle: 'short' }).format(new Date(value));
}

function ScheduleDialog({
  announcement, timezone, isSaving, onClose, onSchedule,
}: { announcement: AnnouncementRecord; timezone: string; isSaving: boolean; onClose: () => void; onSchedule: (instant: string) => Promise<void> }) {
  const [scheduledAt, setScheduledAt] = useState(isoToLocalDateTime(announcement.scheduledAt, timezone));
  const [error, setError] = useState('');
  const save = async () => {
    try {
      setError('');
      if (!scheduledAt) throw new Error('Choose a publication date and time.');
      const instant = localDateTimeToIso(scheduledAt, timezone);
      if (new Date(instant).getTime() <= Date.now()) throw new Error('Choose a future date and time.');
      await onSchedule(instant);
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Schedule could not be saved.'); }
  };
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="reschedule-title">
    <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl"><h2 id="reschedule-title" className="text-lg font-bold text-zinc-900">Schedule announcement</h2><p className="mb-4 mt-1 text-sm text-zinc-500">{announcement.title}</p>
      <label className="block text-sm font-semibold text-zinc-700">Publication date and time <span className="font-normal text-zinc-500">({timezone})</span>
        <input aria-label="Scheduled publication date and time" type="datetime-local" required min={isoToLocalDateTime(new Date().toISOString(), timezone)} value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900" />
      </label>
      <p className="mt-2 text-xs text-zinc-500">It will publish at this conference-local time.</p>
      {error && <p className="mt-2 text-sm text-rose-700" role="alert">{error}</p>}
      <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={onClose} className="button button--secondary">Cancel</button><button type="button" disabled={isSaving || !scheduledAt} onClick={() => void save()} className="button button--primary">Save schedule</button></div>
    </div>
  </div>;
}

export default function AnnouncementsPage() {
  const { activeConference, hasPermission } = useSession();
  const { notify } = useToast();
  const canRead = hasPermission('announcement.admin.read') || hasPermission('announcement.manage');
  const canCreate = hasPermission('announcement.create') || hasPermission('announcement.manage');
  const canUpdate = hasPermission('announcement.update') || hasPermission('announcement.manage');
  const canPublish = hasPermission('announcement.publish') || hasPermission('announcement.manage');
  const canSchedule = hasPermission('announcement.schedule') || hasPermission('announcement.manage');
  const canArchive = hasPermission('announcement.archive') || hasPermission('announcement.manage');
  const canAnalytics = hasPermission('announcement.analytics.read') || hasPermission('announcement.manage');
  const [filters, setFilters] = useState<AnnouncementFilters>({ page: 1, limit: 20 });
  const [editing, setEditing] = useState<AnnouncementRecord | null>(null);
  const [viewing, setViewing] = useState<AnnouncementRecord | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [rescheduling, setRescheduling] = useState<AnnouncementRecord | null>(null);
  const [analyticsId, setAnalyticsId] = useState<string | null>(null);
  const directory = useAnnouncementDirectory(activeConference?.id, filters);
  const audiences = useEligibleAnnouncementAudiences(activeConference?.id);
  const analytics = useAnnouncementAnalytics(activeConference?.id, analyticsId);
  const mutations = useAnnouncementMutations(activeConference?.id);
  const timezone = audiences.data?.timezone ?? 'UTC';
  const rows = directory.data?.announcements ?? [];
  const metricCards: Array<{ label: string; value: number | undefined; icon: LucideIcon }> = [
    { label: 'Total', value: directory.data?.metrics.total, icon: Megaphone },
    { label: 'Draft', value: directory.data?.metrics.draft, icon: FilePlus2 },
    { label: 'Scheduled', value: directory.data?.metrics.scheduled, icon: CalendarClock },
    { label: 'Published', value: directory.data?.metrics.published, icon: Check },
    { label: 'Archived', value: directory.data?.metrics.archived, icon: Archive },
    { label: 'Unread recipients', value: directory.data?.metrics.unreadRecipients, icon: Bell },
  ];

  if (!canRead) return <div className="p-8 text-center" data-testid="announcements-unauthorized"><CircleAlert className="mx-auto mb-3 h-10 w-10 text-rose-500" /><h1 className="text-lg font-bold text-zinc-900">Access restricted</h1><p className="mt-1 text-sm text-zinc-600">You do not have announcement management access.</p></div>;

  const refreshSuccess = (message: string) => { notify(message); setShowCreate(false); setEditing(null); setRescheduling(null); setAnalyticsId(null); setViewing(null); };
  const onSubmit = async (input: AnnouncementInput, mode: 'draft' | 'publish' | 'schedule', scheduledAt?: string) => {
    if (!editing && mode === 'publish') {
      await mutations.createAndPublish.mutateAsync(input);
      refreshSuccess('Announcement published.');
      return;
    }
    const record = editing
      ? await mutations.update.mutateAsync({ id: editing.id, input })
      : await mutations.create.mutateAsync(input);
    if (mode === 'publish') await mutations.action.mutateAsync({ id: record.id, action: 'publish' });
    if (mode === 'schedule') await mutations.action.mutateAsync({ id: record.id, action: 'schedule', scheduledAt });
    refreshSuccess(mode === 'publish' ? 'Announcement published.' : mode === 'schedule' ? 'Announcement scheduled.' : 'Draft saved.');
  };
  const scheduleAnnouncement = async (record: AnnouncementRecord, scheduledAt: string) => {
    await mutations.action.mutateAsync({ id: record.id, action: 'schedule', scheduledAt });
    refreshSuccess('Announcement schedule updated.');
  };
  const performAction = async (record: AnnouncementRecord, action: 'publish' | 'cancel' | 'archive') => {
    const message = action === 'publish' ? 'Publish this announcement now?' : action === 'cancel' ? 'Cancel this scheduled announcement?' : 'Archive this published announcement? It will disappear from member feeds.';
    if (!window.confirm(message)) return;
    try {
      await mutations.action.mutateAsync({ id: record.id, action });
      notify(action === 'publish' ? 'Announcement published.' : action === 'cancel' ? 'Scheduled announcement cancelled.' : 'Announcement archived.');
      if (analyticsId === record.id) setAnalyticsId(null);
    } catch { notify('The announcement action could not be completed.'); }
  };
  const changeDate = (key: 'publishedFrom' | 'publishedTo', value: string) => {
    const instant = value ? key === 'publishedTo'
      ? new Date(new Date(`${value}T00:00:00.000Z`).getTime() + 86_399_999).toISOString()
      : new Date(`${value}T00:00:00.000Z`).toISOString() : undefined;
    setFilters((current) => ({ ...current, [key]: instant, page: 1 }));
  };
  const isSaving = mutations.create.isPending || mutations.createAndPublish.isPending || mutations.update.isPending || mutations.action.isPending;

  return <div className="page-stack" data-testid="announcements-page">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><p className="eyebrow">WORKSPACE{activeConference ? <> · {activeConference.editionCode}</> : null}</p><h1>Announcements</h1><p className="muted mt-1">Create and publish updates for the selected conference edition.</p></div>
      {canCreate && <button type="button" onClick={() => { setEditing(null); setShowCreate(true); }} className="button button--primary"><FilePlus2 className="h-4 w-4" />New announcement</button>}
    </header>

    <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6" aria-label="Announcement metrics" data-testid="announcement-metrics">
      {metricCards.map(({ label, value, icon: Icon }) => <Card key={label} className="p-4"><div className="flex items-center justify-between text-xs font-medium text-zinc-500"><span>{label}</span><Icon className="h-4 w-4 text-slate-600" /></div><p className="mt-2 text-2xl font-bold text-zinc-900">{directory.isLoading ? '—' : Number(value ?? 0)}</p></Card>)}
    </section>

    <section className="space-y-4" aria-label="Announcement directory">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-semibold text-zinc-900">Announcement directory</h2><p className="text-sm text-zinc-500">Search drafts, scheduled items and published history.</p></div><span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600">{directory.data?.pagination.total ?? 0} total</span></div>
      <Card className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-6">
        <label className="relative sm:col-span-2 xl:col-span-2"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" /><input aria-label="Search announcements" placeholder="Search title or body..." value={filters.q ?? ''} onChange={(event) => setFilters((current) => ({ ...current, q: event.target.value || undefined, page: 1 }))} className="min-h-10 w-full rounded-lg border border-zinc-200 bg-white pl-9 pr-3 text-sm text-zinc-900" /></label>
        <select aria-label="Filter by status" value={filters.status ?? ''} onChange={(event) => setFilters((current) => ({ ...current, status: (event.target.value || undefined) as AnnouncementFilters['status'], page: 1 }))} className="min-h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-700"><option value="">All statuses</option>{(['DRAFT', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED', 'CANCELLED'] as AnnouncementStatus[]).map((status) => <option key={status} value={status}>{status}</option>)}</select>
        <select aria-label="Filter by priority" value={filters.priority ?? ''} onChange={(event) => setFilters((current) => ({ ...current, priority: (event.target.value || undefined) as AnnouncementFilters['priority'], page: 1 }))} className="min-h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-700"><option value="">All priorities</option><option value="NORMAL">Normal</option><option value="IMPORTANT">Important</option><option value="URGENT">Urgent</option></select>
        <input aria-label="Published from" type="date" onChange={(event) => changeDate('publishedFrom', event.target.value)} className="min-h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-700" />
        <input aria-label="Published to" type="date" onChange={(event) => changeDate('publishedTo', event.target.value)} className="min-h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-700" />
      </Card>

      {directory.isLoading && <Card className="p-10 text-center text-sm text-zinc-500" data-testid="announcements-loading">Loading announcements…</Card>}
      {directory.isError && <Card className="p-8 text-center" role="alert" data-testid="announcements-error"><p className="font-semibold text-rose-800">Announcements could not be loaded.</p><button type="button" onClick={() => void directory.refetch()} className="mt-2 text-sm font-semibold text-slate-700">Try again</button></Card>}
      {!directory.isLoading && !directory.isError && rows.length === 0 && <Card className="p-10 text-center" data-testid="announcements-empty"><Megaphone className="mx-auto h-8 w-8 text-zinc-400" /><h3 className="mt-2 font-semibold text-zinc-900">No announcements found</h3><p className="mt-1 text-sm text-zinc-500">Create a draft or change the filters.</p></Card>}
      {rows.length > 0 && <div className="max-h-[65vh] overflow-auto rounded-xl border border-zinc-200 bg-white shadow-sm"><table className="w-full min-w-[1120px] text-left text-sm" data-testid="announcement-table"><thead className="sticky top-0 z-10 border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500 shadow-sm"><tr>{['Title', 'Priority', 'Audience', 'Publication', 'Expiry', 'Status', 'Author', 'Actions'].map((heading) => <th key={heading} className="px-4 py-3">{heading}</th>)}</tr></thead><tbody className="divide-y divide-zinc-100">{rows.map((record) => <tr key={record.id} className="hover:bg-zinc-50/70"><td className="max-w-xs px-4 py-3"><button type="button" onClick={() => setViewing(record)} className="max-w-full truncate text-left font-semibold text-slate-800 hover:underline">{record.title}</button><p className="mt-0.5 truncate text-xs text-zinc-500">{record.summary || record.body}</p></td><td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${priorityStyles[record.priority]}`}>{record.priority}</span></td><td className="max-w-[220px] px-4 py-3 text-xs text-zinc-600">{record.audiences.map((audience) => labels[audience]).join(', ')}{record.tracks.length > 0 && <p className="mt-1 text-zinc-400">{record.tracks.map(({ name }) => name).join(', ')}</p>}</td><td className="px-4 py-3 text-xs text-zinc-600">{record.status === 'SCHEDULED' && record.scheduledAt ? <div className="min-w-36"><span className="mb-1 inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">Scheduled</span><div className="font-semibold text-zinc-800">{formatDate(record.scheduledAt, timezone)}</div><div className="mt-0.5 text-amber-800">{formatTime(record.scheduledAt, timezone)}</div><div className="mt-0.5 text-[10px] text-zinc-400">{timezone}</div></div> : record.publishedAt ? <div className="min-w-36"><div className="font-semibold text-zinc-800">{formatDate(record.publishedAt, timezone)}</div><div className="mt-0.5 text-zinc-500">{formatTime(record.publishedAt, timezone)}</div><div className="mt-0.5 text-[10px] text-zinc-400">{timezone}</div></div> : '—'}</td><td className="px-4 py-3 text-xs text-zinc-600">{record.expiresAt ? <div><div>{formatDate(record.expiresAt, timezone)}</div><div>{formatTime(record.expiresAt, timezone)} <span className="text-[10px] text-zinc-400">{timezone}</span></div></div> : '—'}</td><td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${statusStyles[record.status]}`}>{record.status}</span></td><td className="px-4 py-3 text-xs text-zinc-600">{record.authorName || '—'}</td><td className="px-4 py-3"><div className="flex flex-wrap gap-1.5">
        {record.status === 'DRAFT' && canUpdate && <button type="button" onClick={() => { setEditing(record); setShowCreate(true); }} className="rounded-md border border-zinc-200 px-2 py-1 text-xs font-semibold text-zinc-700 hover:bg-zinc-50">Edit</button>}
        {record.status === 'DRAFT' && canPublish && <button type="button" onClick={() => void performAction(record, 'publish')} className="rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800">Publish</button>}
        {record.status === 'DRAFT' && canSchedule && <button type="button" onClick={() => setRescheduling(record)} className="rounded-md bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800">Schedule</button>}
        {record.status === 'SCHEDULED' && canSchedule && <><button type="button" onClick={() => setRescheduling(record)} className="rounded-md border border-zinc-200 px-2 py-1 text-xs font-semibold text-zinc-700">Reschedule</button><button type="button" onClick={() => void performAction(record, 'cancel')} className="rounded-md bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-800">Cancel</button></>}
        {record.status === 'PUBLISHED' && canAnalytics && <button type="button" onClick={() => setAnalyticsId(analyticsId === record.id ? null : record.id)} className="rounded-md border border-zinc-200 px-2 py-1 text-xs font-semibold text-zinc-700">Analytics</button>}
        {record.status === 'PUBLISHED' && canArchive && <button type="button" onClick={() => void performAction(record, 'archive')} className="rounded-md bg-zinc-100 px-2 py-1 text-xs font-semibold text-zinc-700">Archive</button>}
      </div></td></tr>)}</tbody></table></div>}
      {analyticsId && <Card className="p-4" data-testid="announcement-analytics"><div className="flex items-center justify-between"><h3 className="font-semibold text-zinc-900">Readership analytics</h3><button type="button" onClick={() => setAnalyticsId(null)} className="text-sm text-zinc-500">Close</button></div>{analytics.isLoading ? <p className="mt-3 text-sm text-zinc-500">Loading aggregate counts…</p> : analytics.isError ? <p className="mt-3 text-sm text-rose-700">Analytics could not be loaded.</p> : analytics.data && <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4"><Metric label="Recipients" value={analytics.data.totalRecipients} /><Metric label="Read" value={analytics.data.readCount} /><Metric label="Unread" value={analytics.data.unreadCount} /><Metric label="Read rate" value={`${analytics.data.readPercentage}%`} /></div>}</Card>}
      {directory.data && directory.data.pagination.totalPages > 1 && <div className="flex items-center justify-between text-sm text-zinc-500"><span>Page {filters.page} of {directory.data.pagination.totalPages} · {directory.data.pagination.total} announcements</span><div className="flex gap-2"><button type="button" disabled={filters.page <= 1} onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))} className="button button--secondary">Previous</button><button type="button" disabled={filters.page >= directory.data.pagination.totalPages} onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))} className="button button--secondary">Next</button></div></div>}
    </section>

    {(showCreate || editing) && audiences.data && <AnnouncementFormDialog announcement={editing} tracks={audiences.data.tracks} audiences={audiences.data.audiences} timezone={timezone} canTargetOrganizers={audiences.data.canTargetOrganizers} canPublish={canPublish} canSchedule={canSchedule} isSaving={isSaving} onClose={() => { setShowCreate(false); setEditing(null); }} onSubmit={onSubmit} />}
    {rescheduling && <ScheduleDialog announcement={rescheduling} timezone={timezone} isSaving={mutations.action.isPending} onClose={() => setRescheduling(null)} onSchedule={(instant) => scheduleAnnouncement(rescheduling, instant)} />}
    {viewing && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="announcement-detail-title"><article className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-zinc-200 bg-white p-6 shadow-xl"><div className="flex items-start justify-between gap-4"><div><p className="eyebrow">{viewing.status} · {viewing.priority}</p><h2 id="announcement-detail-title" className="text-xl font-bold text-zinc-900">{viewing.title}</h2>{viewing.summary && <p className="mt-1 text-sm text-zinc-600">{viewing.summary}</p>}</div><button type="button" onClick={() => setViewing(null)} className="button button--secondary">Close</button></div><p className="mt-5 whitespace-pre-wrap text-sm leading-6 text-zinc-700">{viewing.body}</p><dl className="mt-5 grid gap-3 border-t border-zinc-200 pt-4 text-sm sm:grid-cols-2"><div><dt className="text-zinc-500">Audience</dt><dd className="font-medium text-zinc-800">{viewing.audiences.map((item) => labels[item]).join(', ')}</dd></div><div><dt className="text-zinc-500">Tracks</dt><dd className="font-medium text-zinc-800">{viewing.tracks.map(({ name }) => name).join(', ') || '—'}</dd></div><div><dt className="text-zinc-500">Published / scheduled</dt><dd className="font-medium text-zinc-800">{formatDate(viewing.status === 'SCHEDULED' ? viewing.scheduledAt : viewing.publishedAt, timezone)} · {formatTime(viewing.status === 'SCHEDULED' ? viewing.scheduledAt : viewing.publishedAt, timezone)} {timezone}</dd></div><div><dt className="text-zinc-500">Expires</dt><dd className="font-medium text-zinc-800">{formatDate(viewing.expiresAt, timezone)}</dd></div></dl></article></div>}
  </div>;
}

function Metric({ label, value }: { label: string; value: string | number }) { return <div className="rounded-lg bg-zinc-50 p-3"><p className="text-xs text-zinc-500">{label}</p><p className="mt-1 text-xl font-bold text-zinc-900">{value}</p></div>; }
