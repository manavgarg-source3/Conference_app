'use client';

import React, { use } from 'react';
import Link from 'next/link';
import { ArrowLeft, CircleAlert, LifeBuoy, LoaderCircle } from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import {
  useHelpdeskTicket,
  useHelpdeskStaff,
  useHelpdeskMutations,
} from '@/features/helpdesk/hooks/use-helpdesk-admin';
import { TicketDetailView } from '@/features/helpdesk/components/TicketDetailView';

interface TicketDetailPageProps {
  params: Promise<{ ticketId: string }> | { ticketId: string };
}

export default function TicketDetailPage({ params }: TicketDetailPageProps) {
  const resolvedParams = 'then' in params ? use(params) : params;
  const ticketId = resolvedParams.ticketId;

  const { activeConference, hasPermission } = useSession();
  const canRead =
    hasPermission('helpdesk.ticket.read') ||
    hasPermission('helpdesk.ticket.manage') ||
    hasPermission('settings.manage');
  const canManage =
    hasPermission('helpdesk.ticket.manage') ||
    hasPermission('settings.manage');

  const ticketQuery = useHelpdeskTicket(activeConference?.id, ticketId);
  const staffQuery = useHelpdeskStaff(activeConference?.id);
  const mutations = useHelpdeskMutations(activeConference?.id);

  if (!canRead) {
    return (
      <div className="p-8 text-center" data-testid="helpdesk-unauthorized">
        <CircleAlert className="mx-auto mb-3 h-10 w-10 text-rose-500" />
        <h1 className="text-lg font-bold text-zinc-900">Access restricted</h1>
        <p className="mt-1 text-sm text-zinc-600">
          You do not have permission to view or manage support tickets.
        </p>
      </div>
    );
  }

  if (!activeConference) {
    return (
      <div className="p-8 text-center">
        <LifeBuoy className="mx-auto mb-3 h-10 w-10 text-zinc-400" />
        <h1 className="text-lg font-bold text-zinc-900">No active conference selected</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Please select a conference edition to manage support tickets.
        </p>
      </div>
    );
  }

  if (ticketQuery.isLoading) {
    return (
      <div style={{ maxWidth: '1000px', margin: '40px auto', padding: '0 16px', textAlign: 'center' }}>
        <LoaderCircle
          className="mx-auto animate-spin text-blue-600"
          style={{ width: '36px', height: '36px', marginBottom: '12px' }}
        />
        <p style={{ color: '#64748b', fontSize: '0.9rem' }}>Loading ticket details...</p>
      </div>
    );
  }

  if (ticketQuery.isError || !ticketQuery.data) {
    return (
      <div style={{ maxWidth: '800px', margin: '40px auto', padding: '0 16px' }}>
        <Link
          href="/dashboard/helpdesk"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.85rem',
            color: '#2563eb',
            textDecoration: 'none',
            fontWeight: 500,
            marginBottom: '16px',
          }}
        >
          <ArrowLeft size={16} /> Back to Support Tickets
        </Link>
        <div
          style={{
            padding: '24px',
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '8px',
            textAlign: 'center',
          }}
        >
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#991b1b', margin: '0 0 8px 0' }}>
            Ticket Not Found
          </h2>
          <p style={{ fontSize: '0.875rem', color: '#b91c1c', margin: '0 0 16px 0' }}>
            {ticketQuery.error instanceof Error
              ? ticketQuery.error.message
              : 'The requested support ticket could not be found or you do not have permission to view it.'}
          </p>
          <button
            type="button"
            onClick={() => ticketQuery.refetch()}
            style={{
              padding: '6px 14px',
              borderRadius: '6px',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              border: 'none',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '0.85rem',
            }}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const ticket = ticketQuery.data;
  const staff = staffQuery.data ?? [];

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '24px 16px' }}>
      <TicketDetailView
        ticket={ticket}
        staff={staff}
        canManage={canManage}
        onUpdateStatus={async (status) => {
          await mutations.updateTicket.mutateAsync({ id: ticketId, input: { status } });
        }}
        onUpdatePriority={async (priority) => {
          await mutations.updateTicket.mutateAsync({ id: ticketId, input: { priority } });
        }}
        onAssign={async (assignedToMembershipId) => {
          await mutations.assignTicket.mutateAsync({ id: ticketId, assignedToMembershipId });
        }}
        onReply={async (message) => {
          await mutations.replyToParticipant.mutateAsync({ id: ticketId, message });
        }}
        onAddNote={async (message) => {
          await mutations.addInternalNote.mutateAsync({ id: ticketId, message });
        }}
      />
    </div>
  );
}
