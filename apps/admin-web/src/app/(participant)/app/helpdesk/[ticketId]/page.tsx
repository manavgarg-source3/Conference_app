'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Send,
} from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import {
  TicketAttachmentList,
  TicketMessageBubble,
  TicketPriorityBadge,
  TicketStatusBadge,
  formatTicketTimestamp,
} from '@/features/participant-web/components/HelpdeskComponents';
import { CATEGORY_LABELS } from '@/features/participant-web/api/participant-helpdesk';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import {
  useCloseParticipantTicket,
  useParticipantTicketDetail,
  useReopenParticipantTicket,
  useReplyParticipantTicket,
} from '@/features/participant-web/hooks/useParticipantHelpdesk';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';

function createSubmissionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `reply-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function ParticipantTicketDetailPage() {
  const params = useParams<{ ticketId: string }>();
  const ticketId = typeof params?.ticketId === 'string' ? params.ticketId : '';
  const { user, activeConference } = useParticipantSession();
  const editionId = activeConference?.id;
  const timeZone = activeConference?.timezone || 'UTC';

  const ticketQuery = useParticipantTicketDetail(editionId, user?.id, ticketId);
  const replyMutation = useReplyParticipantTicket(editionId, user?.id, ticketId);
  const closeMutation = useCloseParticipantTicket(editionId, user?.id, ticketId);
  const reopenMutation = useReopenParticipantTicket(editionId, user?.id, ticketId);

  const [replyText, setReplyText] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const replySubmissionIdRef = useRef<string>(createSubmissionId());

  const ticket = ticketQuery.data;

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed) {
      setActionError('Please enter a message before sending.');
      return;
    }
    if (trimmed.length > 5000) {
      setActionError('Reply cannot exceed 5000 characters.');
      return;
    }

    setActionError(null);
    setActionSuccess(null);

    try {
      await replyMutation.mutateAsync({
        message: trimmed,
        clientSubmissionId: replySubmissionIdRef.current,
      });
      setReplyText('');
      replySubmissionIdRef.current = createSubmissionId();
      setActionSuccess('Reply sent to support.');
    } catch (err) {
      setActionError(
        err instanceof ParticipantApiError
          ? err.message
          : 'Failed to send reply. Please retry.',
      );
    }
  };

  const handleClose = async () => {
    setActionError(null);
    setActionSuccess(null);
    try {
      await closeMutation.mutateAsync();
      setActionSuccess('Support ticket closed.');
    } catch (err) {
      setActionError(
        err instanceof ParticipantApiError ? err.message : 'Could not close ticket.',
      );
    }
  };

  const handleReopen = async () => {
    setActionError(null);
    setActionSuccess(null);
    try {
      await reopenMutation.mutateAsync();
      setActionSuccess('Support ticket reopened.');
    } catch (err) {
      setActionError(
        err instanceof ParticipantApiError ? err.message : 'Could not reopen ticket.',
      );
    }
  };

  return (
    <ParticipantAppShell activeTab="menu">
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/app/helpdesk"
            className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold hover:underline"
            style={{ color: 'var(--p-primary)' }}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Help &amp; Support</span>
          </Link>

          {ticket ? (
            <span
              className="font-mono text-xs font-semibold"
              style={{ color: 'var(--p-text-secondary)' }}
            >
              {ticket.ticketNumber}
            </span>
          ) : null}
        </div>

        {ticketQuery.isLoading ? (
          <div className="p-card animate-pulse space-y-3 p-5">
            <div className="h-5 w-1/3 rounded bg-[var(--p-border)]" />
            <div className="h-6 w-3/4 rounded bg-[var(--p-border)]" />
            <div className="h-24 w-full rounded bg-[var(--p-border)]" />
          </div>
        ) : ticketQuery.isError || !ticket ? (
          <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--p-error-light)',
                color: 'var(--p-error-text)',
              }}
            >
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1 max-w-md">
              <h1 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
                Ticket Unavailable
              </h1>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                {ticketQuery.error instanceof ParticipantApiError &&
                ticketQuery.error.status !== 404 &&
                ticketQuery.error.status !== 403
                  ? ticketQuery.error.message
                  : 'This support ticket could not be found or belongs to another account or conference edition.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {ticketQuery.error instanceof ParticipantApiError &&
              ticketQuery.error.status !== 404 &&
              ticketQuery.error.status !== 403 ? (
                <button
                  type="button"
                  onClick={() => ticketQuery.refetch()}
                  className="p-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-semibold"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              ) : null}
              <Link
                href="/app/helpdesk"
                className="p-btn-primary inline-flex min-h-[40px] items-center px-4 text-xs font-semibold"
              >
                Return to Tickets
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Ticket Summary Header Card */}
            <section className="p-card space-y-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <TicketStatusBadge status={ticket.status} />
                <TicketPriorityBadge priority={ticket.priority} />
                <span
                  className="inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium"
                  style={{
                    backgroundColor: 'var(--p-surface-subtle)',
                    color: 'var(--p-text-secondary)',
                  }}
                >
                  {CATEGORY_LABELS[ticket.category] || ticket.category}
                </span>
              </div>

              <h1
                className="text-lg font-bold leading-snug sm:text-xl"
                style={{ color: 'var(--p-text-primary)' }}
              >
                {ticket.subject}
              </h1>

              <div
                className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs"
                style={{ color: 'var(--p-text-secondary)' }}
              >
                <span>Created: {formatTicketTimestamp(ticket.createdAt, timeZone)}</span>
                <span>Updated: {formatTicketTimestamp(ticket.updatedAt, timeZone)}</span>
                {ticket.resolvedAt ? (
                  <span>Resolved: {formatTicketTimestamp(ticket.resolvedAt, timeZone)}</span>
                ) : null}
                {ticket.closedAt ? (
                  <span>Closed: {formatTicketTimestamp(ticket.closedAt, timeZone)}</span>
                ) : null}
              </div>

              {ticket.session ? (
                <div
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: 'var(--p-surface-subtle)',
                    borderColor: 'var(--p-border)',
                  }}
                >
                  <span
                    className="inline-flex items-center gap-1.5 font-medium"
                    style={{ color: 'var(--p-text-primary)' }}
                  >
                    <Calendar
                      className="h-3.5 w-3.5"
                      style={{ color: 'var(--p-primary)' }}
                      aria-hidden="true"
                    />
                    <span>Session: {ticket.session.title}</span>
                  </span>
                  <Link
                    href={`/app/schedule/${encodeURIComponent(ticket.session.id)}`}
                    className="font-semibold hover:underline"
                    style={{ color: 'var(--p-primary)' }}
                  >
                    View Session
                  </Link>
                </div>
              ) : null}

              {ticket.attachments.length > 0 ? (
                <div className="pt-1">
                  <p className="text-[11px] font-semibold" style={{ color: 'var(--p-text-secondary)' }}>
                    Ticket Attachments
                  </p>
                  <TicketAttachmentList attachments={ticket.attachments} />
                </div>
              ) : null}

              {/* Status Lifecycle Controls */}
              <div
                className="flex flex-wrap items-center justify-end gap-2 border-t pt-3"
                style={{ borderColor: 'var(--p-border)' }}
              >
                {ticket.status === 'RESOLVED' || ticket.status === 'CLOSED' ? (
                  <button
                    type="button"
                    onClick={handleReopen}
                    disabled={reopenMutation.isPending}
                    className="p-btn-secondary inline-flex min-h-[38px] items-center gap-1.5 px-3.5 text-xs font-semibold disabled:opacity-60"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{reopenMutation.isPending ? 'Reopening...' : 'Reopen Ticket'}</span>
                  </button>
                ) : null}

                {ticket.status !== 'CLOSED' ? (
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={closeMutation.isPending}
                    className="p-btn-secondary inline-flex min-h-[38px] items-center gap-1.5 px-3.5 text-xs font-semibold disabled:opacity-60"
                  >
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{closeMutation.isPending ? 'Closing...' : 'Close Ticket'}</span>
                  </button>
                ) : null}
              </div>
            </section>

            {/* Feedback Alerts */}
            {actionError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--p-error-light)',
                  borderColor: 'var(--p-error)',
                  color: 'var(--p-error-text)',
                }}
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{actionError}</span>
              </div>
            ) : null}
            {actionSuccess ? (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
                style={{
                  backgroundColor: 'var(--p-success-light)',
                  borderColor: 'var(--p-success)',
                  color: 'var(--p-success-text)',
                }}
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{actionSuccess}</span>
              </div>
            ) : null}

            {/* Public Conversation Thread */}
            <section className="p-card space-y-4 p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                  Conversation ({ticket.messages.length})
                </h2>
                <button
                  type="button"
                  onClick={() => ticketQuery.refetch()}
                  disabled={ticketQuery.isFetching}
                  className="text-xs font-semibold hover:underline"
                  style={{ color: 'var(--p-primary)' }}
                >
                  {ticketQuery.isFetching ? 'Refreshing...' : 'Refresh'}
                </button>
              </div>

              {ticket.messages.length === 0 ? (
                <p className="whitespace-pre-line text-sm" style={{ color: 'var(--p-text-secondary)' }}>
                  {ticket.description}
                </p>
              ) : (
                <div className="space-y-3">
                  {ticket.messages.map((msg) => (
                    <TicketMessageBubble key={msg.id} message={msg} timeZone={timeZone} />
                  ))}
                </div>
              )}

              {/* Reply Composer or Closed Banner */}
              <div className="border-t pt-4" style={{ borderColor: 'var(--p-border)' }}>
                {ticket.status === 'CLOSED' ? (
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-xs"
                    style={{
                      backgroundColor: 'var(--p-surface-subtle)',
                      borderColor: 'var(--p-border)',
                      color: 'var(--p-text-secondary)',
                    }}
                  >
                    <span>This ticket is closed. Reopen it if you still need help.</span>
                    <button
                      type="button"
                      onClick={handleReopen}
                      disabled={reopenMutation.isPending}
                      className="font-semibold hover:underline"
                      style={{ color: 'var(--p-primary)' }}
                    >
                      Reopen Ticket
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSendReply} className="space-y-2.5">
                    <label
                      htmlFor="ticket-reply-input"
                      className="block text-xs font-bold"
                      style={{ color: 'var(--p-text-primary)' }}
                    >
                      Send a Reply
                    </label>
                    <textarea
                      id="ticket-reply-input"
                      rows={3}
                      maxLength={5000}
                      value={replyText}
                      onChange={(e) => {
                        setReplyText(e.target.value);
                        setActionError(null);
                      }}
                      disabled={replyMutation.isPending}
                      placeholder="Write a message to support staff..."
                      className="p-input min-h-[88px] resize-y text-sm"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px]" style={{ color: 'var(--p-text-muted)' }}>
                        {replyText.length}/5000
                      </span>
                      <button
                        type="submit"
                        disabled={replyMutation.isPending || !replyText.trim()}
                        className="p-btn-primary inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-semibold disabled:opacity-55"
                      >
                        {replyMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Send className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>{replyMutation.isPending ? 'Sending...' : 'Send Reply'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </ParticipantAppShell>
  );
}
