'use client';

import { useState } from 'react';
import { Layers, Plus, Edit2, X, AlertCircle } from 'lucide-react';
import { useToast } from '@/components/providers/toast-provider';
import type { ProgrammeTrack } from '../api/programme-types';
import { useCreateTrackMutation, useTracksQuery, useUpdateTrackMutation } from '../hooks/use-programme';

interface TrackManagementViewProps {
  editionId: string;
  canManage?: boolean;
}

export function TrackManagementView({ editionId, canManage = true }: TrackManagementViewProps) {
  const { notify } = useToast();
  const { data: tracks = [], isLoading } = useTracksQuery(editionId);
  const createMutation = useCreateTrackMutation(editionId);
  const updateMutation = useUpdateTrackMutation(editionId);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingTrack, setEditingTrack] = useState<ProgrammeTrack | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [displayOrder, setDisplayOrder] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleOpenCreate = () => {
    setName('');
    setDescription('');
    setDisplayOrder(tracks.length + 1);
    setErrorMsg(null);
    setIsCreateOpen(true);
  };

  const handleOpenEdit = (track: ProgrammeTrack) => {
    setEditingTrack(track);
    setName(track.name);
    setDescription(track.description || '');
    setDisplayOrder(track.displayOrder);
    setErrorMsg(null);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Track name is required');
      return;
    }
    setErrorMsg(null);

    try {
      await createMutation.mutateAsync({
        name: name.trim(),
        description: description.trim() || null,
        displayOrder,
      });
      notify('Track created successfully');
      setIsCreateOpen(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create track');
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTrack) return;
    if (!name.trim()) {
      setErrorMsg('Track name is required');
      return;
    }
    setErrorMsg(null);

    try {
      await updateMutation.mutateAsync({
        trackId: editingTrack.id,
        input: {
          name: name.trim(),
          description: description.trim() || null,
          displayOrder,
        },
      });
      notify('Track updated successfully');
      setEditingTrack(null);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update track');
    }
  };

  return (
    <div className="space-y-4" data-testid="track-management-view">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-zinc-900">Programme Tracks</h3>
          <p className="text-xs text-zinc-500">Organize sessions into logical themes and areas of focus.</p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0b192c] hover:bg-[#142b49] rounded-md shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Track
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-zinc-500">Loading tracks...</div>
      ) : tracks.length === 0 ? (
        <div className="py-12 text-center text-zinc-500 border border-dashed border-zinc-300 rounded-lg">
          <Layers className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
          <p className="font-medium">No programme tracks yet</p>
          <p className="text-xs mt-1">Add tracks such as &quot;Keynote Sessions&quot;, &quot;Technical Workshops&quot;, or &quot;Posters&quot;.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tracks.map((track) => (
            <div
              key={track.id}
              className="p-4 bg-white border border-zinc-200 rounded-lg shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-semibold text-zinc-900 text-sm">{track.name}</h4>
                  <span className="text-xs px-2 py-0.5 bg-zinc-100 text-zinc-600 rounded font-medium">
                    Order: {track.displayOrder}
                  </span>
                </div>
                {track.description && (
                  <p className="text-xs text-zinc-500 mt-2 line-clamp-2">{track.description}</p>
                )}
              </div>

              <div className="flex items-center justify-between pt-4 mt-2 border-t border-zinc-100 text-xs">
                <span className="text-zinc-500 font-medium">{track.sessionCount} sessions</span>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(track)}
                    className="inline-flex items-center gap-1 text-[#0b192c] hover:underline font-medium"
                  >
                    <Edit2 className="w-3 h-3" />
                    Edit
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {(isCreateOpen || editingTrack) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="w-full max-w-md bg-white border border-zinc-200 rounded-xl shadow-xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
              <h3 className="text-base font-semibold text-zinc-900">
                {editingTrack ? 'Edit Track' : 'Create Track'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsCreateOpen(false);
                  setEditingTrack(null);
                }}
                className="text-zinc-400 hover:text-zinc-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={editingTrack ? handleEditSubmit : handleCreateSubmit} className="space-y-4 pt-4">
              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-rose-700">{errorMsg}</p>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Track Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
                  placeholder="e.g. Artificial Intelligence"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
                  placeholder="Optional track description..."
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Display Order
                </label>
                <input
                  type="number"
                  min="0"
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900 max-w-[120px]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreateOpen(false);
                    setEditingTrack(null);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="px-4 py-1.5 text-xs font-medium text-white bg-[#0b192c] hover:bg-[#142b49] disabled:opacity-50 rounded-md"
                >
                  {createMutation.isPending || updateMutation.isPending ? 'Saving...' : 'Save Track'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
