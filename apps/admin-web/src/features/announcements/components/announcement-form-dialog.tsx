'use client';

import { useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { announcementFormSchema, type AnnouncementFormValues } from '../schemas/announcement-schema';
import type { AnnouncementAudience, AnnouncementInput, AnnouncementRecord, AnnouncementTrack } from '../api/announcement-types';
import { isoToLocalDateTime, localDateTimeToIso } from '@/features/programme/utils/programme-time';

type SubmitMode = 'draft' | 'publish' | 'schedule';
interface AnnouncementFormDialogProps {
  announcement?: AnnouncementRecord | null;
  tracks: AnnouncementTrack[];
  audiences: Array<{ code: AnnouncementAudience; name: string; requiresPermission?: string }>;
  timezone: string;
  canTargetOrganizers: boolean;
  canPublish: boolean;
  canSchedule: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (input: AnnouncementInput, mode: SubmitMode, scheduledAt?: string) => Promise<void>;
}

const empty: AnnouncementFormValues = {
  title: '', summary: '', body: '', priority: 'NORMAL', audiences: [], trackIds: [], scheduledLocal: '', expiresLocal: '',
};

export function AnnouncementFormDialog({
  announcement, tracks, audiences, timezone, canTargetOrganizers, canPublish, canSchedule, isSaving, onClose, onSubmit,
}: AnnouncementFormDialogProps) {
  const [values, setValues] = useState<AnnouncementFormValues>(() => announcement ? {
    title: announcement.title, summary: announcement.summary ?? '', body: announcement.body, priority: announcement.priority,
    audiences: announcement.audiences, trackIds: announcement.tracks.map(({ id }) => id), scheduledLocal: '',
    expiresLocal: isoToLocalDateTime(announcement.expiresAt, timezone),
  } : empty);
  const [showPreview, setShowPreview] = useState(false);
  const [formError, setFormError] = useState('');
  const update = <K extends keyof AnnouncementFormValues>(key: K, value: AnnouncementFormValues[K]) => setValues((current) => ({ ...current, [key]: value }));

  const submit = async (mode: SubmitMode) => {
    setFormError('');
    const parsed = announcementFormSchema.safeParse(values);
    if (!parsed.success) { setFormError(parsed.error.issues[0]?.message ?? 'Check the announcement details.'); return; }
    try {
      const form = parsed.data;
      const input: AnnouncementInput = {
        title: form.title, summary: form.summary || null, body: form.body, priority: form.priority,
        audiences: form.audiences, trackIds: form.trackIds,
        expiresAt: form.expiresLocal ? localDateTimeToIso(form.expiresLocal, timezone) : null,
      };
      const scheduledAt = mode === 'schedule'
        ? localDateTimeToIso(form.scheduledLocal, timezone)
        : undefined;
      if (mode === 'schedule' && !form.scheduledLocal) { setFormError('Choose a publication date and time.'); return; }
      await onSubmit(input, mode, scheduledAt);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'The announcement could not be saved.');
    }
  };

  const toggleAudience = (code: AnnouncementAudience) => {
    const next = values.audiences.includes(code) ? values.audiences.filter((item) => item !== code) : [...values.audiences, code];
    setValues((current) => ({ ...current, audiences: next, trackIds: next.includes('TRACK_SPECIFIC') ? current.trackIds : [] }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="announcement-form-title">
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-zinc-200 bg-white shadow-xl">
        <div className="sticky top-0 flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-4">
          <div><p className="eyebrow">ANNOUNCEMENT</p><h2 id="announcement-form-title" className="text-xl font-bold text-zinc-900">{announcement ? 'Edit draft' : 'Create announcement'}</h2></div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100" aria-label="Close announcement form"><X size={18} /></button>
        </div>
        <div className="grid gap-6 p-6 lg:grid-cols-[1.4fr_0.9fr]">
          <div className="space-y-4">
            <label className="block text-sm font-medium text-zinc-700">Title<input maxLength={180} value={values.title} onChange={(event) => update('title', event.target.value)} className="mt-1.5 min-h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10" /></label>
            <label className="block text-sm font-medium text-zinc-700">Short summary <span className="font-normal text-zinc-400">(optional)</span><input maxLength={300} value={values.summary} onChange={(event) => update('summary', event.target.value)} className="mt-1.5 min-h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10" /></label>
            <label className="block text-sm font-medium text-zinc-700">Announcement body<textarea maxLength={20_000} rows={8} value={values.body} onChange={(event) => update('body', event.target.value)} className="mt-1.5 w-full resize-y rounded-lg border border-zinc-200 bg-white p-3 text-sm leading-6 text-zinc-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10" /></label>
            <label className="block text-sm font-medium text-zinc-700">Priority<select value={values.priority} onChange={(event) => update('priority', event.target.value as AnnouncementFormValues['priority'])} className="mt-1.5 min-h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900"><option value="NORMAL">Normal</option><option value="IMPORTANT">Important</option><option value="URGENT">Urgent</option></select></label>
            <fieldset><legend className="mb-2 text-sm font-semibold text-zinc-700">Audience</legend><div className="grid gap-2 sm:grid-cols-2">{audiences.filter((item) => item.code !== 'ORGANIZERS' || canTargetOrganizers).map((item) => (
              <label key={item.code} className="flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 p-3 text-sm text-zinc-700 hover:bg-zinc-50"><input type="checkbox" checked={values.audiences.includes(item.code)} onChange={() => toggleAudience(item.code)} />{item.name}</label>
            ))}</div></fieldset>
            {values.audiences.includes('TRACK_SPECIFIC') && <fieldset><legend className="mb-2 text-sm font-semibold text-zinc-700">Tracks</legend><div className="grid gap-2 sm:grid-cols-2">{tracks.map((track) => <label key={track.id} className="flex items-center gap-2 rounded-lg border border-zinc-200 p-3 text-sm text-zinc-700"><input type="checkbox" checked={values.trackIds.includes(track.id)} onChange={() => update('trackIds', values.trackIds.includes(track.id) ? values.trackIds.filter((id) => id !== track.id) : [...values.trackIds, track.id])} />{track.name}</label>)}</div></fieldset>}
          </div>
          <aside className="space-y-4">
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4"><h3 className="font-semibold text-zinc-900">Timing</h3><p className="mb-3 mt-1 text-xs text-zinc-500">Times use the conference timezone <strong>{timezone}</strong>.</p>
              <label className="mb-3 block text-sm font-medium text-zinc-700">Schedule publication<input type="datetime-local" min={isoToLocalDateTime(new Date().toISOString(), timezone)} value={values.scheduledLocal} onChange={(event) => update('scheduledLocal', event.target.value)} className="mt-1.5 min-h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900" /></label>
              <label className="block text-sm font-medium text-zinc-700">Expiry <span className="font-normal text-zinc-400">(optional)</span><input type="datetime-local" min={values.scheduledLocal || isoToLocalDateTime(new Date().toISOString(), timezone)} value={values.expiresLocal} onChange={(event) => update('expiresLocal', event.target.value)} className="mt-1.5 min-h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900" /></label>
            </div>
            <div className="rounded-lg border border-zinc-200 p-4"><div className="mb-3 flex items-center justify-between"><h3 className="font-semibold text-zinc-900">Preview</h3><button type="button" onClick={() => setShowPreview((show) => !show)} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">{showPreview ? <EyeOff size={14} /> : <Eye size={14} />}{showPreview ? 'Hide' : 'Show'}</button></div>
              {showPreview ? <article className="space-y-2"><div className="flex items-center gap-2"><span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">{values.priority}</span><span className="text-xs text-zinc-500">{values.audiences.join(', ') || 'No audience selected'}</span></div><h4 className="font-bold text-zinc-900">{values.title || 'Announcement title'}</h4>{values.summary && <p className="text-sm font-medium text-zinc-600">{values.summary}</p>}<p className="whitespace-pre-wrap text-sm leading-6 text-zinc-700">{values.body || 'Announcement body preview'}</p></article> : <p className="text-sm text-zinc-500">Preview uses plain text. HTML is not supported.</p>}
            </div>
          </aside>
        </div>
        {formError && <p className="mx-6 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{formError}</p>}
        <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-zinc-200 bg-white px-6 py-4">
          <button type="button" onClick={onClose} className="button button--secondary">Close</button>
          <button type="button" disabled={isSaving} onClick={() => void submit('draft')} className="button button--secondary">Save draft</button>
          {canSchedule && <button type="button" disabled={isSaving} onClick={() => void submit('schedule')} className="button button--secondary">Schedule</button>}
          {canPublish && <button type="button" disabled={isSaving} onClick={() => void submit('publish')} className="button button--primary">Publish now</button>}
        </div>
      </div>
    </div>
  );
}
