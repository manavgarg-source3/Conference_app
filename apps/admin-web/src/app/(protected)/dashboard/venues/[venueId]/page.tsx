'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Building2, CheckCircle2, Edit2, Layers3, MapPin, Plus, Warehouse } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useSession } from '@/components/providers/session-provider';
import { locationApi } from '@/features/locations/location-api';
import type { VenueInput } from '@/features/locations/location-types';
import { VenueOverviewMap } from '@/features/locations/components/venue-overview-map';
import { VenueFormModal } from '@/features/locations/components/venue-form-modal';
import { formatCoordinates, isValidCoordinatePair } from '@/features/locations/map-config';

export default function VenueDetailWorkspacePage() {
  const params = useParams<{ venueId: string }>();
  const venueId = params?.venueId ?? '';
  const { activeConference, accessToken, hasPermission } = useSession();
  const queryClient = useQueryClient();
  const editionId = activeConference?.id;

  const canRead = hasPermission('venue.read');
  const canManageVenue = hasPermission('venue.manage');
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const venueQuery = useQuery({
    queryKey: ['locations', editionId, 'venue-detail', venueId],
    queryFn: ({ signal }) => locationApi.venue(accessToken!, editionId!, venueId, signal),
    enabled: Boolean(accessToken && editionId && venueId && canRead),
  });

  const updateMutation = useMutation({
    mutationFn: (data: VenueInput) => locationApi.updateVenue(accessToken!, editionId!, venueId, data),
    onSuccess: async () => {
      setIsEditOpen(false);
      setErrorMsg('');
      await queryClient.invalidateQueries({ queryKey: ['locations', editionId] });
      await queryClient.invalidateQueries({ queryKey: ['programme-venues', editionId] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Unable to update venue'),
  });

  if (!activeConference || !canRead) {
    return (
      <div className="page-stack">
        <Link href="/dashboard/venues" className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-800">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Venues
        </Link>
        <Card className="p-6 text-sm text-zinc-600">Select a conference edition with venue access to view details.</Card>
      </div>
    );
  }

  const venue = venueQuery.data;

  return (
    <div className="page-stack space-y-5">
      <div>
        <Link href="/dashboard/venues" className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-800 mb-3">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Venues &amp; Locations
        </Link>

        {venueQuery.isLoading ? (
          <Card className="p-6 text-sm text-zinc-500">Loading venue workspace...</Card>
        ) : !venue ? (
          <Card className="p-6 text-sm text-rose-600">Venue not found in this conference edition.</Card>
        ) : (
          <>
            <header className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-zinc-100 text-zinc-700">{venue.venueCode || 'NO-CODE'}</span>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700">{venue.category.replaceAll('_', ' ')}</span>
                  <span className={`text-xs px-2 py-0.5 rounded font-medium ${venue.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-zinc-100 text-zinc-500'}`}>
                    {venue.isActive ? 'Active' : 'Inactive'}
                  </span>
                  {isValidCoordinatePair(venue.latitude, venue.longitude) && (
                    <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {formatCoordinates(venue.latitude, venue.longitude)}
                    </span>
                  )}
                </div>
                <h1 className="mt-2">{venue.name}</h1>
                <p className="muted mt-1">
                  {[venue.address, venue.city, venue.state, venue.country, venue.postalCode].filter(Boolean).join(', ') || 'No street address recorded'}
                </p>
              </div>

              {canManageVenue && (
                <button type="button" className="button button--primary" onClick={() => setIsEditOpen(true)}>
                  <Edit2 className="h-4 w-4" />
                  Edit Venue &amp; Map Pin
                </button>
              )}
            </header>

            <VenueOverviewMap venues={[venue]} onSelect={() => {}} />

            {/* Buildings & Rooms */}
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-[#0b192c]" />
                  <h2 className="text-base font-semibold text-zinc-900">
                    Buildings &amp; Rooms ({venue.buildings?.length ?? 0} buildings)
                  </h2>
                </div>
                <Link href="/dashboard/venues" className="inline-flex items-center gap-1 text-xs font-medium text-[#0b192c] hover:underline">
                  <Plus className="h-3.5 w-3.5" />
                  Manage Buildings &amp; Rooms
                </Link>
              </div>

              {(venue.buildings?.length ?? 0) === 0 && (venue.rooms?.length ?? 0) === 0 ? (
                <p className="text-xs text-zinc-500">No buildings or rooms registered for this venue yet.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {venue.buildings?.map((b) => (
                    <div key={b.id} className="rounded-xl border border-zinc-200 p-4 space-y-2 bg-zinc-50/40">
                      <div className="flex items-center justify-between">
                        <strong className="text-sm text-zinc-900">{b.name}</strong>
                        <span className="text-xs font-mono text-zinc-500">{b.buildingCode}</span>
                      </div>
                      <p className="text-xs text-zinc-500">
                        {b.numberOfFloors ? `${b.numberOfFloors} floors · ` : ''}{b.rooms?.length ?? 0} rooms
                      </p>
                      {b.rooms && b.rooms.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {b.rooms.map((r) => (
                            <span key={r.id} className="inline-flex items-center gap-1 rounded-md bg-white border border-zinc-200 px-2 py-0.5 text-[11px] text-zinc-700">
                              <Warehouse className="h-3 w-3 text-zinc-400" />
                              {r.name} ({r.roomCode})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Facilities */}
            <Card className="p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Layers3 className="h-5 w-5 text-[#0b192c]" />
                <h2 className="text-base font-semibold text-zinc-900">
                  Venue Facilities ({venue.facilities?.length ?? 0})
                </h2>
              </div>
              {(venue.facilities?.length ?? 0) === 0 ? (
                <p className="text-xs text-zinc-500">No facilities listed for this venue.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {venue.facilities?.map((f) => (
                    <div key={f.id} className="rounded-lg border border-zinc-200 p-3 text-xs space-y-1">
                      <div className="font-semibold text-zinc-900 flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#0b192c]" />
                        {f.name}
                      </div>
                      <p className="text-[11px] text-zinc-500">{f.facilityType.replaceAll('_', ' ')}</p>
                      {f.directions && <p className="text-zinc-600">{f.directions}</p>}
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {isEditOpen && (
              <VenueFormModal
                venue={venue}
                isSubmitting={updateMutation.isPending}
                errorMessage={errorMsg}
                onClose={() => setIsEditOpen(false)}
                onSubmit={(data) => updateMutation.mutate(data)}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
