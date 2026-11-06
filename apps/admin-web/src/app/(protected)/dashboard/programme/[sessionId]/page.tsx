'use client';

import { use } from 'react';
import { AlertCircle, ShieldAlert } from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { SessionDetailView } from '@/features/programme/components/session-detail-view';
import {
  useSessionDetailQuery,
  useTracksQuery,
  useVenuesQuery,
} from '@/features/programme/hooks/use-programme';

interface SessionDetailPageProps {
  params: Promise<{ sessionId: string }> | { sessionId: string };
}

export default function SessionDetailPage({ params }: SessionDetailPageProps) {
  const resolvedParams = 'then' in params ? use(params) : params;
  const sessionId = resolvedParams.sessionId;

  const { activeConference, hasPermission } = useSession();

  const canRead =
    hasPermission('programme.read') || hasPermission('agenda.read') || hasPermission('programme.manage');
  const canEdit = hasPermission('programme.session.update') || hasPermission('programme.manage');
  const canManageSpeakers = hasPermission('programme.speaker.assign') || hasPermission('programme.manage');
  const canPublish = hasPermission('programme.session.publish') || hasPermission('programme.manage');

  const {
    data: session,
    isLoading,
    isError,
    error,
  } = useSessionDetailQuery(activeConference?.id, sessionId);

  const { data: tracks = [] } = useTracksQuery(activeConference?.id);
  const { data: venues = [] } = useVenuesQuery(activeConference?.id);

  if (!canRead) {
    return (
      <div className="p-8 text-center" data-testid="session-detail-unauthorized">
        <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-zinc-900">Access Restricted</h2>
        <p className="text-sm text-zinc-600 mt-1">
          You lack permission to view this programme session.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="py-20 text-center text-zinc-500" data-testid="session-detail-loading">
        <div className="inline-block w-6 h-6 border-2 border-[#0b192c] border-t-transparent rounded-full animate-spin mb-2" />
        <p>Loading session details...</p>
      </div>
    );
  }

  if (isError || !session) {
    return (
      <div className="p-8 text-center border border-rose-200 bg-rose-50/50 rounded-xl" data-testid="session-detail-error">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
        <h3 className="text-base font-semibold text-rose-900">Session Not Found</h3>
        <p className="text-xs text-rose-700 mt-1">
          {error?.message || 'The requested programme session could not be retrieved.'}
        </p>
      </div>
    );
  }

  return (
    <SessionDetailView
      editionId={activeConference!.id}
      session={session}
      tracks={tracks}
      venues={venues}
      canEdit={canEdit}
      canManageSpeakers={canManageSpeakers}
      canPublish={canPublish}
    />
  );
}
