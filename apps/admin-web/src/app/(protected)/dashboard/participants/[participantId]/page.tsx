'use client';

import { use } from 'react';
import Link from 'next/link';
import { ArrowLeft, LoaderCircle, ShieldAlert, UserX } from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { useParticipantDetailQuery } from '@/features/participants/hooks/use-participants';
import { ParticipantDetailView } from '@/features/participants/components/participant-detail-view';
import { Card } from '@/components/ui/card';
import { ApiError } from '@/lib/api/client';

interface ParticipantDetailPageProps {
  params: Promise<{ participantId: string }> | { participantId: string };
}

export default function ParticipantDetailPage({ params }: ParticipantDetailPageProps) {
  const resolvedParams = 'then' in params ? use(params) : params;
  const participantId = resolvedParams.participantId;

  const { activeConference, hasPermission } = useSession();
  const canRead = hasPermission('participant.read');
  const canUpdate = hasPermission('participant.update');
  const canInvite = hasPermission('invitation.create');
  const canRevoke = hasPermission('participant.revoke');

  const {
    data: participant,
    isLoading,
    isError,
    error,
    refetch,
  } = useParticipantDetailQuery(activeConference?.id, participantId);

  if (!canRead) {
    return (
      <div className="page-stack">
        <Link
          href="/dashboard/participants"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.82rem',
            color: 'var(--color-brand-700)',
            textDecoration: 'none',
            fontWeight: 600,
          }}
        >
          <ArrowLeft size={16} /> Back to Participants
        </Link>
        <Card className="empty-module" style={{ minHeight: '220px' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              backgroundColor: '#fee2e2',
              color: '#dc2626',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <ShieldAlert size={22} />
          </div>
          <h2>Permission Denied</h2>
          <p className="muted">
            You do not have permission (<code>participant.read</code>) to view participant details in this conference edition.
          </p>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="page-stack">
        <Link
          href="/dashboard/participants"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.82rem',
            color: 'var(--color-brand-700)',
            textDecoration: 'none',
            fontWeight: 600,
          }}
        >
          <ArrowLeft size={16} /> Back to Participants
        </Link>
        <div
          style={{
            display: 'grid',
            placeItems: 'center',
            minHeight: '260px',
            color: '#6b7280',
            gap: '12px',
          }}
        >
          <LoaderCircle className="spin" size={28} style={{ color: 'var(--color-brand-700)' }} />
          <span style={{ fontSize: '0.85rem' }}>Loading participant details…</span>
        </div>
      </div>
    );
  }

  if (isError || !participant) {
    const isNotFound = error instanceof ApiError && (error.status === 404 || error.code === 'PARTICIPANT_NOT_FOUND');

    return (
      <div className="page-stack">
        <Link
          href="/dashboard/participants"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.82rem',
            color: 'var(--color-brand-700)',
            textDecoration: 'none',
            fontWeight: 600,
          }}
        >
          <ArrowLeft size={16} /> Back to Participants
        </Link>
        <Card className="empty-module" style={{ minHeight: '240px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              backgroundColor: '#f3f4f6',
              color: '#6b7280',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <UserX size={22} />
          </div>
          <h2>{isNotFound ? 'Participant Not Found' : 'Error Loading Participant'}</h2>
          <p className="muted">
            {isNotFound
              ? 'The requested participant could not be found in this conference edition, or you may not have access to view this record.'
              : (error?.message || 'A network error occurred while loading this participant.')}
          </p>
          {!isNotFound && (
            <button
              type="button"
              onClick={() => void refetch()}
              className="button"
              style={{
                marginTop: '8px',
                backgroundColor: '#ffffff',
                border: '1px solid #d1d5db',
                padding: '6px 14px',
                borderRadius: '6px',
                fontSize: '0.8rem',
              }}
            >
              Try Again
            </button>
          )}
        </Card>
      </div>
    );
  }

  return (
    <ParticipantDetailView
      participant={participant}
      conferenceName={activeConference?.name}
      conferenceEditionCode={activeConference?.editionCode}
      conferenceEditionId={activeConference?.id}
      canUpdate={canUpdate}
      canInvite={canInvite}
      canRevoke={canRevoke}
    />
  );
}
