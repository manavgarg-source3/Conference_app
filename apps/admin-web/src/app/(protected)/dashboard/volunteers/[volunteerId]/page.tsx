'use client';

import { use } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert, AlertCircle } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useSession } from '@/components/providers/session-provider';
import { volunteerApi } from '@/features/volunteers/api/volunteer-api';
import { VolunteerDetailView } from '@/features/volunteers/components/volunteer-detail-view';
import type { VolunteerStatus } from '@/features/volunteers/api/volunteer-types';

interface VolunteerDetailPageProps {
  params: Promise<{ volunteerId: string }> | { volunteerId: string };
}

export default function VolunteerDetailPage({ params }: VolunteerDetailPageProps) {
  const resolvedParams = 'then' in params ? use(params) : params;
  const volunteerId = resolvedParams.volunteerId;

  const { activeConference, accessToken, hasPermission } = useSession();
  const qc = useQueryClient();

  const canRead = hasPermission('volunteer.read') || hasPermission('volunteer.manage');
  const canManage = hasPermission('volunteer.manage');

  const {
    data: volunteer,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ['volunteers', activeConference?.id, 'detail', volunteerId],
    queryFn: () => volunteerApi.getVolunteerProfile(accessToken!, activeConference!.id, volunteerId),
    enabled: Boolean(activeConference?.id && accessToken && canRead),
  });

  const updateStatusMutation = useMutation({
    mutationFn: (status: VolunteerStatus) =>
      volunteerApi.updateVolunteerProfile(accessToken!, activeConference!.id, volunteerId, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['volunteers', activeConference?.id] });
    },
  });

  if (!canRead) {
    return (
      <div className="page-stack" data-testid="volunteer-detail-unauthorized">
        <header><h1>Volunteer Profile</h1></header>
        <Card className="empty-module">
          <ShieldAlert size={32} />
          <h2>Permission denied</h2>
          <p>You lack permission to view this volunteer profile.</p>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="page-stack">
        <div className="transport-state">Loading volunteer profile...</div>
      </div>
    );
  }

  if (isError || !volunteer) {
    return (
      <div className="page-stack">
        <header><h1>Volunteer Profile</h1></header>
        <Card role="alert" className="transport-alert">
          <AlertCircle size={20} />
          <span>{error instanceof Error ? error.message : 'Could not load volunteer profile.'}</span>
        </Card>
      </div>
    );
  }

  return (
    <VolunteerDetailView
      volunteer={volunteer}
      canManage={canManage}
      onUpdateStatus={(status) => updateStatusMutation.mutateAsync(status).then(() => {})}
    />
  );
}

