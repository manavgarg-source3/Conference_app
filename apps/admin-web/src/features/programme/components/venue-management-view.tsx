'use client';

import { useState } from 'react';
import { MapPin, Plus, X, AlertCircle } from 'lucide-react';
import { useToast } from '@/components/providers/toast-provider';
import { useCreateRoomMutation, useCreateVenueMutation, useVenuesQuery } from '../hooks/use-programme';

interface VenueManagementViewProps {
  editionId: string;
  canManage?: boolean;
}

export function VenueManagementView({ editionId, canManage = true }: VenueManagementViewProps) {
  const { notify } = useToast();
  const { data: venues = [], isLoading } = useVenuesQuery(editionId);
  const createVenueMutation = useCreateVenueMutation(editionId);
  const createRoomMutation = useCreateRoomMutation(editionId);

  // Venue Modal State
  const [isVenueModalOpen, setIsVenueModalOpen] = useState(false);
  const [venueName, setVenueName] = useState('');
  const [venueAddress, setVenueAddress] = useState('');
  const [venueDesc, setVenueDesc] = useState('');

  // Room Modal State
  const [targetVenueId, setTargetVenueId] = useState<string | null>(null);
  const [roomName, setRoomName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [capacity, setCapacity] = useState<number | ''>('');
  const [roomDesc, setRoomDesc] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCreateVenue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!venueName.trim()) {
      setErrorMsg('Venue name is required');
      return;
    }
    setErrorMsg(null);

    try {
      await createVenueMutation.mutateAsync({
        name: venueName.trim(),
        address: venueAddress.trim() || null,
        description: venueDesc.trim() || null,
      });
      notify('Venue created successfully');
      setIsVenueModalOpen(false);
      setVenueName('');
      setVenueAddress('');
      setVenueDesc('');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create venue');
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetVenueId) return;
    if (!roomName.trim()) {
      setErrorMsg('Room name is required');
      return;
    }
    if (!roomCode.trim()) {
      setErrorMsg('Room code is required');
      return;
    }
    setErrorMsg(null);

    try {
      await createRoomMutation.mutateAsync({
        venueId: targetVenueId,
        input: {
          name: roomName.trim(),
          roomCode: roomCode.trim().toUpperCase(),
          capacity: capacity === '' ? null : Number(capacity),
          description: roomDesc.trim() || null,
        },
      });
      notify('Room added successfully');
      setTargetVenueId(null);
      setRoomName('');
      setRoomCode('');
      setCapacity('');
      setRoomDesc('');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add room');
    }
  };

  return (
    <div className="space-y-6" data-testid="venue-management-view">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-zinc-900">Venues & Rooms</h3>
          <p className="text-xs text-zinc-500">Configure physical or virtual locations and their rooms/auditoriums.</p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setIsVenueModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0b192c] hover:bg-[#142b49] rounded-md shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Venue
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-zinc-500">Loading venues and rooms...</div>
      ) : venues.length === 0 ? (
        <div className="py-12 text-center text-zinc-500 border border-dashed border-zinc-300 rounded-lg">
          <MapPin className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
          <p className="font-medium">No venues configured yet</p>
          <p className="text-xs mt-1">Add your conference center, hotel, or building location.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {venues.map((venue) => (
            <div
              key={venue.id}
              className="bg-white border border-zinc-200 rounded-lg overflow-hidden shadow-sm"
            >
              <div className="p-4 bg-zinc-50 border-b border-zinc-200 flex items-start justify-between gap-4">
                <div>
                  <h4 className="font-bold text-zinc-900 text-sm flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#0b192c]" />
                    {venue.name}
                  </h4>
                  {venue.address && <p className="text-xs text-zinc-500 mt-1">{venue.address}</p>}
                </div>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setTargetVenueId(venue.id);
                      setRoomName('');
                      setRoomCode('');
                      setCapacity('');
                      setRoomDesc('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0b192c] hover:bg-slate-100 rounded border border-slate-300"
                  >
                    <Plus className="w-3 h-3" />
                    Add Room
                  </button>
                )}
              </div>

              {venue.rooms.length === 0 ? (
                <div className="p-4 text-xs text-zinc-500 italic text-center">
                  No rooms added to this venue yet.
                </div>
              ) : (
                <div className="divide-y divide-zinc-200">
                  {venue.rooms.map((room) => (
                    <div
                      key={room.id}
                      className="p-3.5 flex items-center justify-between text-xs hover:bg-zinc-50/50"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-zinc-800">{room.name}</span>
                          <span className="px-1.5 py-0.5 bg-zinc-100 text-zinc-600 rounded font-mono text-[11px]">
                            {room.roomCode}
                          </span>
                        </div>
                        {room.description && (
                          <p className="text-zinc-500 text-[11px] mt-0.5">{room.description}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-4 text-zinc-500">
                        {room.capacity ? (
                          <span>Capacity: <strong className="text-zinc-800">{room.capacity}</strong></span>
                        ) : (
                          <span className="italic text-zinc-400">No cap set</span>
                        )}
                        <span>{room._count?.sessions || 0} sessions</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create Venue Modal */}
      {isVenueModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="w-full max-w-md bg-white border border-zinc-200 rounded-xl shadow-xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
              <h3 className="text-base font-semibold text-zinc-900">Add Conference Venue</h3>
              <button type="button" onClick={() => setIsVenueModalOpen(false)} className="text-zinc-400 hover:text-zinc-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateVenue} className="space-y-4 pt-4">
              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-rose-700">{errorMsg}</p>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Venue Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={venueName}
                  onChange={(e) => setVenueName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
                  placeholder="e.g. Main Convention Complex"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Address / Location
                </label>
                <input
                  type="text"
                  value={venueAddress}
                  onChange={(e) => setVenueAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
                  placeholder="e.g. 123 University Campus Way"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={venueDesc}
                  onChange={(e) => setVenueDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => setIsVenueModalOpen(false)}
                  className="px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createVenueMutation.isPending}
                  className="px-4 py-1.5 text-xs font-medium text-white bg-[#0b192c] hover:bg-[#142b49] disabled:opacity-50 rounded-md"
                >
                  {createVenueMutation.isPending ? 'Creating...' : 'Create Venue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Room Modal */}
      {targetVenueId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="w-full max-w-md bg-white border border-zinc-200 rounded-xl shadow-xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
              <h3 className="text-base font-semibold text-zinc-900">Add Room to Venue</h3>
              <button type="button" onClick={() => setTargetVenueId(null)} className="text-zinc-400 hover:text-zinc-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateRoom} className="space-y-4 pt-4">
              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-rose-700">{errorMsg}</p>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Room Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
                  placeholder="e.g. Auditorium Hall A"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Room Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900 uppercase"
                    placeholder="e.g. AUD-A"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Capacity
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
                    placeholder="e.g. 500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={roomDesc}
                  onChange={(e) => setRoomDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-md text-zinc-900"
                  placeholder="A/V setup, facilities..."
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => setTargetVenueId(null)}
                  className="px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createRoomMutation.isPending}
                  className="px-4 py-1.5 text-xs font-medium text-white bg-[#0b192c] hover:bg-[#142b49] disabled:opacity-50 rounded-md"
                >
                  {createRoomMutation.isPending ? 'Adding...' : 'Add Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
