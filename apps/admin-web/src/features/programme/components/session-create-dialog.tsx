'use client';

import { useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { useToast } from '@/components/providers/toast-provider';
import type { ProgrammeTrack, Venue } from '../api/programme-types';
import { useCreateSessionMutation } from '../hooks/use-programme';
import { localDateTimeToIso } from '../utils/programme-time';
import {
  createSessionFormSchema,
  sessionStatuses,
  sessionTypes,
  type CreateSessionFormData,
} from '../schemas/programme-schema';

interface SessionCreateDialogProps {
  editionId: string;
  isOpen: boolean;
  onClose: () => void;
  tracks?: ProgrammeTrack[];
  venues?: Venue[];
  timezone: string;
  canSchedule?: boolean;
}

export function SessionCreateDialog({
  editionId,
  isOpen,
  onClose,
  tracks = [],
  venues = [],
  timezone,
  canSchedule = false,
}: SessionCreateDialogProps) {
  const { notify } = useToast();
  const createMutation = useCreateSessionMutation(editionId);

  const [formData, setFormData] = useState<CreateSessionFormData>({
    title: '',
    shortDescription: '',
    description: '',
    sessionType: 'PRESENTATION',
    trackId: '',
    roomId: '',
    sessionDate: '',
    startTime: '',
    endTime: '',
    timezone: '',
    status: 'DRAFT',
    displayOrder: 0,
  });

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [conflictError, setConflictError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setConflictError(null);

    const validation = createSessionFormSchema.safeParse(formData);
    if (!validation.success) {
      const errors: Record<string, string> = {};
      for (const issue of validation.error.issues) {
        const path = issue.path[0] as string;
        if (path && !errors[path]) {
          errors[path] = issue.message;
        }
      }
      setFieldErrors(errors);
      return;
    }

    try {
      const data = validation.data;
      await createMutation.mutateAsync({
        title: data.title,
        shortDescription: data.shortDescription || null,
        description: data.description || null,
        sessionType: data.sessionType,
        trackId: data.trackId || null,
        roomId: data.roomId || null,
        sessionDate: data.sessionDate || null,
        startTime: data.startTime ? localDateTimeToIso(data.startTime, timezone) : null,
        endTime: data.endTime ? localDateTimeToIso(data.endTime, timezone) : null,
        timezone,
        status: data.status,
        displayOrder: data.displayOrder,
      });

      notify('Session created successfully');
      onClose();
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to create session';
      setConflictError(errorMsg);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="create-session-title">
      <div className="w-full max-w-2xl bg-white border border-zinc-200 rounded-xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200">
          <h2 id="create-session-title" className="text-lg font-semibold text-zinc-900">
            Create Programme Session
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-600"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          <p className="text-xs text-zinc-500">Schedule times use the conference timezone: <strong className="font-medium text-zinc-700">{timezone}</strong>.</p>
          {conflictError && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-500 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-rose-900">Scheduling Conflict or Error</h4>
                <p className="text-xs text-rose-700 mt-1">{conflictError}</p>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900/10 text-zinc-900"
              placeholder="e.g. Next-Generation Distributed Protocols"
            />
            {fieldErrors.title && <p className="text-xs text-rose-500 mt-1">{fieldErrors.title}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Session Type
              </label>
              <select
                value={formData.sessionType}
                onChange={(e) => setFormData({ ...formData, sessionType: e.target.value as CreateSessionFormData['sessionType'] })}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
              >
                {sessionTypes.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Programme Track
              </label>
              <select
                value={formData.trackId}
                onChange={(e) => setFormData({ ...formData, trackId: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
              >
                <option value="">No specific track</option>
                {tracks.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              Venue & Room
            </label>
            <select
              value={formData.roomId}
              onChange={(e) => setFormData({ ...formData, roomId: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
            >
              <option value="">Unassigned (Planning Draft)</option>
              {venues.map((v) => (
                <optgroup key={v.id} label={v.name}>
                  {v.rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.roomCode}) {r.capacity ? `- Cap: ${r.capacity}` : ''}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Session Date
              </label>
              <input
                type="date"
                value={formData.sessionDate}
                onChange={(e) => setFormData({ ...formData, sessionDate: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
              />
              {fieldErrors.sessionDate && <p className="text-xs text-rose-500 mt-1">{fieldErrors.sessionDate}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Start Time
              </label>
              <input
                type="datetime-local"
                value={formData.startTime}
                onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                End Time
              </label>
              <input
                type="datetime-local"
                value={formData.endTime}
                onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
              />
              {fieldErrors.endTime && <p className="text-xs text-rose-500 mt-1">{fieldErrors.endTime}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Initial Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as CreateSessionFormData['status'] })}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
              >
                {sessionStatuses.filter((status) => status === 'DRAFT' || (status === 'SCHEDULED' && canSchedule)).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Display Order
              </label>
              <input
                type="number"
                min="0"
                value={formData.displayOrder}
                onChange={(e) => setFormData({ ...formData, displayOrder: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              Short Summary
            </label>
            <input
              type="text"
              value={formData.shortDescription}
              onChange={(e) => setFormData({ ...formData, shortDescription: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
              placeholder="Brief 1-line overview for the schedule guide"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1">
              Full Abstract / Description
            </label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
              placeholder="Detailed description, agenda, or learning outcomes..."
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 rounded-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0b192c] hover:bg-[#142b49] disabled:opacity-50 rounded-md"
            >
              {createMutation.isPending ? 'Creating...' : 'Create Session'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
