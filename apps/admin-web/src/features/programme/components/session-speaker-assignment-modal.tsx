'use client';

import { useState } from 'react';
import { AlertCircle, Plus, Search, Trash2, X } from 'lucide-react';
import { useToast } from '@/components/providers/toast-provider';
import type { SessionDetail, SpeakerSessionRole } from '../api/programme-types';
import {
  useAssignSpeakerMutation,
  useEligibleSpeakersQuery,
  useRemoveSpeakerAssignmentMutation,
} from '../hooks/use-programme';
import { speakerRoles } from '../schemas/programme-schema';

interface SessionSpeakerAssignmentModalProps {
  editionId: string;
  session: SessionDetail;
  isOpen: boolean;
  onClose: () => void;
}

export function SessionSpeakerAssignmentModal({
  editionId,
  session,
  isOpen,
  onClose,
}: SessionSpeakerAssignmentModalProps) {
  const { notify } = useToast();
  const [search, setSearch] = useState('');
  const [selectedSpeakerId, setSelectedSpeakerId] = useState('');
  const [role, setRole] = useState<SpeakerSessionRole>('PRESENTER');
  const [isModerator, setIsModerator] = useState(false);
  const [displayOrder, setDisplayOrder] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { data: eligibleSpeakers = [], isLoading: isLoadingSpeakers } = useEligibleSpeakersQuery(
    editionId,
    search,
  );

  const assignMutation = useAssignSpeakerMutation(editionId);
  const removeMutation = useRemoveSpeakerAssignmentMutation(editionId);

  if (!isOpen) return null;

  // Filter out speakers already assigned to this session
  const assignedIds = new Set(session.speakers.map((s) => s.speakerProfileId));
  const availableSpeakers = eligibleSpeakers.filter((sp) => !assignedIds.has(sp.id));

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!selectedSpeakerId) {
      setErrorMessage('Please select a speaker');
      return;
    }

    try {
      await assignMutation.mutateAsync({
        sessionId: session.id,
        input: {
          speakerProfileId: selectedSpeakerId,
          role,
          isModerator,
          displayOrder,
        },
      });

      notify('Speaker assigned to session successfully');
      setSelectedSpeakerId('');
      setRole('PRESENTER');
      setIsModerator(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to assign speaker';
      setErrorMessage(msg);
    }
  };

  const handleRemove = async (speakerProfileId: string) => {
    setErrorMessage(null);
    try {
      await removeMutation.mutateAsync({
        sessionId: session.id,
        speakerProfileId,
      });
      notify('Speaker assignment removed');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to remove assignment';
      setErrorMessage(msg);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="assign-speakers-title">
      <div className="w-full max-w-xl bg-white border border-zinc-200 rounded-xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200">
          <div>
            <h2 id="assign-speakers-title" className="text-lg font-semibold text-zinc-900">
              Manage Session Speakers
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5 line-clamp-1">{session.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-600"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-rose-700">{errorMessage}</p>
            </div>
          )}

          {/* Currently Assigned */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2">
              Assigned Speakers ({session.speakers.length})
            </h3>
            {session.speakers.length === 0 ? (
              <p className="text-xs text-zinc-500 italic py-2">No speakers assigned yet.</p>
            ) : (
              <div className="divide-y divide-zinc-200 border border-zinc-200 rounded-lg overflow-hidden">
                {session.speakers.map((sp) => (
                  <div key={sp.assignmentId} className="flex items-center justify-between p-3 bg-white">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-zinc-900">{sp.speaker.name}</span>
                        <span className="text-xs px-2 py-0.5 bg-zinc-100 rounded text-zinc-600 font-medium">
                          {sp.role.replace('_', ' ')}
                        </span>
                        {sp.isModerator && (
                          <span className="text-xs px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded font-semibold">
                            Moderator
                          </span>
                        )}
                      </div>
                      {sp.speaker.affiliation && (
                        <p className="text-xs text-zinc-500 mt-0.5">{sp.speaker.affiliation}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemove(sp.speakerProfileId)}
                      disabled={removeMutation.isPending}
                      className="p-1.5 text-zinc-400 hover:text-rose-600 rounded transition-colors"
                      aria-label={`Remove ${sp.speaker.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add Speaker Form */}
          <form onSubmit={handleAssign} className="p-4 bg-zinc-50 border border-zinc-200 rounded-lg space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-700">
              Assign Speaker to Session
            </h3>

            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1">
                Filter / Search Speakers
              </label>
              <div className="relative mb-2">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter eligible speakers..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-zinc-300 rounded-md text-zinc-900"
                />
              </div>

              <label className="block text-xs font-medium text-zinc-600 mb-1">
                Select Speaker
              </label>
              <select
                value={selectedSpeakerId}
                onChange={(e) => setSelectedSpeakerId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
              >
                <option value="">-- Choose confirmed/eligible speaker --</option>
                {availableSpeakers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.affiliation ? `(${s.affiliation})` : ''} [{s.status}]
                  </option>
                ))}
              </select>
              {availableSpeakers.length === 0 && !isLoadingSpeakers && (
                <p className="text-xs text-zinc-500 mt-1">No additional eligible speakers found.</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1">
                  Speaker Role
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as SpeakerSessionRole)}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
                >
                  {speakerRoles.map((r) => (
                    <option key={r} value={r}>{r.replace('_', ' ')}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 mb-1">
                  Display Order
                </label>
                <input
                  type="number"
                  min="0"
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="isModeratorCheck"
                checked={isModerator}
                onChange={(e) => setIsModerator(e.target.checked)}
                className="w-4 h-4 rounded text-[#0b192c] focus:ring-slate-900 border-zinc-300"
              />
              <label htmlFor="isModeratorCheck" className="text-xs font-medium text-zinc-700">
                Designate as Session Moderator
              </label>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={assignMutation.isPending || !selectedSpeakerId}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#0b192c] hover:bg-[#142b49] disabled:opacity-50 rounded-md"
              >
                <Plus className="w-3.5 h-3.5" />
                {assignMutation.isPending ? 'Assigning...' : 'Assign Speaker'}
              </button>
            </div>
          </form>
        </div>

        <div className="px-6 py-3 border-t border-zinc-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 rounded-md"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
