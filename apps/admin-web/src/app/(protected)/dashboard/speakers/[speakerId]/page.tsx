'use client';

import { use } from 'react';
import Link from 'next/link';
import { ArrowLeft, LoaderCircle, MicOff, ShieldAlert } from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { Card } from '@/components/ui/card';
import { SpeakerDetailView } from '@/features/speakers/components/speaker-detail-view';
import { useSpeakerDetailQuery } from '@/features/speakers/hooks/use-speakers';
import { ApiError } from '@/lib/api/client';

interface SpeakerDetailPageProps {
  params: Promise<{ speakerId: string }> | { speakerId: string };
}

export default function SpeakerDetailPage({ params }: SpeakerDetailPageProps) {
  const resolvedParams = 'then' in params ? use(params) : params;
  const speakerId = resolvedParams.speakerId;

  const { activeConference, hasPermission } = useSession();
  const canRead = hasPermission('speaker.read') || hasPermission('speaker.manage');
  const canUpdate = hasPermission('speaker.update') || hasPermission('speaker.manage');
  const canManageStatus = hasPermission('speaker.status.manage') || hasPermission('speaker.manage');
  const canResendInvitation = (hasPermission('speaker.read') || hasPermission('speaker.manage')) && hasPermission('invitation.create');
  const canRevokeAccount = canManageStatus || hasPermission('participant.revoke');
  const canManageNotes = canUpdate || canManageStatus;

  const {
    data: speaker,
    isLoading,
    isError,
    error,
    refetch,
  } = useSpeakerDetailQuery(activeConference?.id, speakerId);

  if (!canRead) {
    return (
      <div style={{ maxWidth: '800px', margin: '40px auto', padding: '0 16px' }}>
        <Link
          href="/dashboard/speakers"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.82rem',
            color: '#64748b',
            textDecoration: 'none',
            fontWeight: 600,
            marginBottom: '16px',
          }}
        >
          <ArrowLeft size={16} /> Back to Speakers
        </Link>
        <Card style={{ minHeight: '220px', textAlign: 'center', padding: '32px' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              backgroundColor: '#fee2e2',
              color: '#dc2626',
              display: 'grid',
              placeItems: 'center',
              margin: '0 auto 12px',
            }}
          >
            <ShieldAlert size={22} />
          </div>
          <h2 style={{ fontSize: '1.1rem', color: '#991b1b', margin: '0 0 6px 0' }}>
            Access Denied
          </h2>
          <p style={{ fontSize: '0.875rem', color: '#7f1d1d', margin: 0 }}>
            You do not have permission to view speaker details in this conference edition.
          </p>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div style={{ maxWidth: '800px', margin: '60px auto', textAlign: 'center' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', color: '#475569', fontSize: '0.875rem' }}>
          <LoaderCircle size={20} className="animate-spin" />
          <span>Loading speaker details...</span>
        </div>
      </div>
    );
  }

  if (isError || !speaker) {
    const isNotFound = error instanceof ApiError && (error.code === 'SPEAKER_NOT_FOUND' || error.status === 404);

    return (
      <div style={{ maxWidth: '800px', margin: '40px auto', padding: '0 16px' }}>
        <Link
          href="/dashboard/speakers"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.82rem',
            color: '#64748b',
            textDecoration: 'none',
            fontWeight: 600,
            marginBottom: '16px',
          }}
        >
          <ArrowLeft size={16} /> Back to Speakers
        </Link>
        <Card style={{ minHeight: '220px', textAlign: 'center', padding: '32px' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              backgroundColor: '#f1f5f9',
              color: '#64748b',
              display: 'grid',
              placeItems: 'center',
              margin: '0 auto 12px',
            }}
          >
            <MicOff size={22} />
          </div>
          <h2 style={{ fontSize: '1.1rem', color: '#0f172a', margin: '0 0 6px 0' }}>
            {isNotFound ? 'Speaker Profile Not Found' : 'Failed to Load Speaker Profile'}
          </h2>
          <p style={{ fontSize: '0.875rem', color: '#64748b', maxWidth: '420px', margin: '0 auto 16px' }}>
            {isNotFound
              ? 'The requested speaker record does not exist or does not belong to the currently active conference edition.'
              : error?.message || 'An unexpected error occurred while loading speaker details.'}
          </p>
          {!isNotFound && (
            <button
              type="button"
              onClick={() => refetch()}
              style={{
                padding: '6px 14px',
                backgroundColor: '#0b192c',
                color: '#ffffff',
                border: 'none',
                borderRadius: 'var(--radius-control)',
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              Retry
            </button>
          )}
        </Card>
      </div>
    );
  }

  return (
    <SpeakerDetailView
      conferenceEditionId={activeConference!.id}
      conferenceName={activeConference?.name}
      conferenceEditionCode={activeConference?.editionCode}
      speaker={speaker}
      canUpdate={canUpdate}
      canManageStatus={canManageStatus}
      canResendInvitation={canResendInvitation}
      canRevokeAccount={canRevokeAccount}
      canManageNotes={canManageNotes}
    />
  );
}

