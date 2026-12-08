'use client';

import Link from 'next/link';
import { ExternalLink, MapPin } from 'lucide-react';
import { useVenuesQuery } from '../hooks/use-programme';

interface VenueManagementViewProps {
  editionId: string;
  canManage?: boolean;
}

export function VenueManagementView({ editionId }: VenueManagementViewProps) {
  const { data: venues = [], isLoading } = useVenuesQuery(editionId);

  return (
    <div className="space-y-6" data-testid="venue-management-view">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4">
        <div>
          <h3 className="text-base font-semibold text-zinc-900">Shared Venues &amp; Rooms Directory</h3>
          <p className="text-xs text-zinc-600 mt-0.5">
            Venues, buildings, floors, and rooms are managed centrally in the{' '}
            <strong>Venues &amp; Locations</strong> module. Programme sessions assign rooms from this shared directory.
          </p>
        </div>
        <Link
          href="/dashboard/venues"
          className="button button--primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md shadow-sm"
          style={{ color: '#fff' }}
        >
          Manage in Venues &amp; Locations
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-zinc-500 text-sm">Loading shared venues...</div>
      ) : venues.length === 0 ? (
        <div className="py-12 text-center text-zinc-500 border border-dashed border-zinc-300 rounded-lg">
          <MapPin className="w-8 h-8 mx-auto text-zinc-400 mb-2" />
          <p className="font-medium text-sm">No venues configured yet</p>
          <p className="text-xs mt-1">
            Create venues and rooms in{' '}
            <Link href="/dashboard/venues" className="text-[#0b192c] font-medium underline">
              Venues &amp; Locations
            </Link>{' '}
            to make them available for session scheduling.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {venues.map((v) => (
            <div key={v.id} className="bg-white border border-zinc-200 rounded-lg p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-zinc-900 text-sm">{v.name}</h4>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                        v.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-zinc-100 text-zinc-500'
                      }`}
                    >
                      {v.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  {v.address && <p className="text-xs text-zinc-500 mt-0.5">{v.address}</p>}
                </div>
                <Link
                  href={`/dashboard/venues/${v.id}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0b192c] hover:bg-slate-100 rounded border border-slate-300"
                >
                  Open Venue
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>

              <div className="space-y-2 border-t border-zinc-100 pt-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  Rooms ({v.rooms.length})
                </span>
                {v.rooms.length === 0 ? (
                  <p className="text-xs text-zinc-400 italic">No rooms added to this venue.</p>
                ) : (
                  <div className="grid grid-cols-1 gap-2">
                    {v.rooms.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between p-2 rounded bg-zinc-50 border border-zinc-200/70 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-zinc-800">{r.name}</span>
                          <span className="text-zinc-500 ml-1.5">({r.roomCode})</span>
                          {(r.building || r.floor) && (
                            <span className="text-[11px] text-zinc-400 ml-2">
                              {[r.building?.name, r.floor ? `Floor ${r.floor.floorNumber}` : null]
                                .filter(Boolean)
                                .join(' · ')}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-zinc-500">
                          {r.capacity && <span>Cap: {r.capacity}</span>}
                          {!r.isActive && (
                            <span className="px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-600 text-[10px]">
                              Inactive
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
