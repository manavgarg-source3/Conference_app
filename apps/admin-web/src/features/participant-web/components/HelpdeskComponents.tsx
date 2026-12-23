'use client';

import Link from 'next/link';
import {
  ChevronRight,
  ExternalLink,
  MessageSquare,
  Paperclip,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  ParticipantBadge,
  type ParticipantBadgeVariant,
} from './ParticipantPrimitives';
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  type SupportAttachment,
  type SupportMessage,
  type SupportTicketPriority,
  type SupportTicketStatus,
  type SupportTicketSummary,
} from '../api/participant-helpdesk';
import { sanitizeExternalHttpUrl } from '../utils/safe-links';

function formatTicketDate(isoDate: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone,
    }).format(new Date(isoDate));
  } catch {
    return new Date(isoDate).toLocaleDateString();
  }
}

export function formatTicketTimestamp(isoDate: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone,
    }).format(new Date(isoDate));
  } catch {
    return new Date(isoDate).toLocaleString();
  }
}

export function TicketStatusBadge({ status }: { status: SupportTicketStatus }) {
  const label = STATUS_LABELS[status] || status;
  let variant: ParticipantBadgeVariant = 'neutral';
  switch (status) {
    case 'OPEN':
    case 'ASSIGNED':
    case 'IN_PROGRESS':
      variant = 'primary';
      break;
    case 'WAITING_FOR_PARTICIPANT':
      variant = 'warning';
      break;
    case 'RESOLVED':
      variant = 'success';
      break;
    case 'REOPENED':
      variant = 'error';
      break;
    case 'CLOSED':
      variant = 'neutral';
      break;
  }
  return <ParticipantBadge label={label} variant={variant} />;
}

export function TicketPriorityBadge({ priority }: { priority: SupportTicketPriority }) {
  const label = PRIORITY_LABELS[priority] || priority;
  let variant: ParticipantBadgeVariant = 'neutral';
  if (priority === 'HIGH') variant = 'warning';
  if (priority === 'URGENT') variant = 'error';
  if (priority === 'NORMAL') variant = 'primary';
  return <ParticipantBadge label={label} variant={variant} />;
}

export function HelpdeskTicketCard({
  ticket,
  timeZone,
}: {
  ticket: SupportTicketSummary;
  timeZone: string;
}) {
  const categoryLabel = CATEGORY_LABELS[ticket.category] || ticket.category;

  return (
    <Link
      href={`/app/helpdesk/${encodeURIComponent(ticket.id)}`}
      className="p-card block p-4 transition-colors hover:border-indigo-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className="font-mono text-xs font-semibold tracking-wide"
          style={{ color: 'var(--p-primary)' }}
        >
          {ticket.ticketNumber}
        </span>
        <span className="text-xs" style={{ color: 'var(--p-text-muted)' }}>
          {formatTicketDate(ticket.createdAt, timeZone)}
        </span>
      </div>

      <h2
        className="mt-1.5 line-clamp-2 text-sm font-bold leading-snug sm:text-base"
        style={{ color: 'var(--p-text-primary)' }}
      >
        {ticket.subject}
      </h2>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <TicketStatusBadge status={ticket.status} />
        <TicketPriorityBadge priority={ticket.priority} />
        <span
          className="inline-flex rounded-md px-2 py-0.5 text-[11px] font-medium"
          style={{
            backgroundColor: 'var(--p-surface-subtle)',
            color: 'var(--p-text-secondary)',
          }}
        >
          {categoryLabel}
        </span>
      </div>

      {ticket.latestResponse ? (
        <div
          className="mt-3 rounded-lg border px-3 py-2"
          style={{
            backgroundColor: 'var(--p-surface-subtle)',
            borderColor: 'var(--p-border)',
          }}
        >
          <p className="text-[11px] font-semibold" style={{ color: 'var(--p-text-secondary)' }}>
            {ticket.latestResponse.isSupport
              ? `${ticket.latestResponse.senderName} (Support)`
              : 'You'}
          </p>
          <p
            className="mt-0.5 line-clamp-2 whitespace-pre-line text-xs leading-relaxed"
            style={{ color: 'var(--p-text-primary)' }}
          >
            {ticket.latestResponse.message}
          </p>
        </div>
      ) : null}

      <div
        className="mt-3 flex items-center justify-between border-t pt-2.5 text-xs"
        style={{ borderColor: 'var(--p-border)', color: 'var(--p-text-secondary)' }}
      >
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {ticket.messageCount} {ticket.messageCount === 1 ? 'message' : 'messages'}
            </span>
          </span>
          {ticket.attachmentCount > 0 ? (
            <span className="inline-flex items-center gap-1">
              <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{ticket.attachmentCount}</span>
            </span>
          ) : null}
        </div>
        <span
          className="inline-flex items-center gap-0.5 font-semibold"
          style={{ color: 'var(--p-primary)' }}
        >
          <span>View Details</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

export function TicketAttachmentList({ attachments }: { attachments: SupportAttachment[] }) {
  if (!attachments.length) return null;

  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {attachments.map((att, idx) => {
        const safeUrl = sanitizeExternalHttpUrl(att.fileUrl);
        if (!safeUrl) {
          return (
            <span
              key={att.id || `${att.fileName}-${idx}`}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs"
              style={{
                backgroundColor: 'var(--p-surface-subtle)',
                borderColor: 'var(--p-border)',
                color: 'var(--p-text-secondary)',
              }}
            >
              <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="max-w-[200px] truncate">{att.fileName}</span>
            </span>
          );
        }

        return (
          <a
            key={att.id || `${att.fileName}-${idx}`}
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium hover:underline"
            style={{
              backgroundColor: 'var(--p-surface)',
              borderColor: 'var(--p-border)',
              color: 'var(--p-primary)',
            }}
          >
            <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="max-w-[200px] truncate">{att.fileName}</span>
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
          </a>
        );
      })}
    </div>
  );
}

export function TicketMessageBubble({
  message,
  timeZone,
}: {
  message: SupportMessage;
  timeZone: string;
}) {
  const isSupport = message.isSupport;

  return (
    <div className={`flex flex-col ${isSupport ? 'items-start' : 'items-end'}`}>
      <div className="mb-1 flex flex-wrap items-center gap-2 px-1 text-[11px]">
        <span
          className="inline-flex items-center gap-1 font-semibold"
          style={{ color: isSupport ? 'var(--p-primary)' : 'var(--p-text-secondary)' }}
        >
          {isSupport ? (
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <User className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{isSupport ? `${message.senderName} (Support)` : 'You'}</span>
        </span>
        <span style={{ color: 'var(--p-text-muted)' }}>
          {formatTicketTimestamp(message.createdAt, timeZone)}
        </span>
      </div>

      <div
        className="max-w-[90%] rounded-2xl border px-3.5 py-2.5 sm:max-w-[82%]"
        style={
          isSupport
            ? {
                backgroundColor: 'var(--p-surface)',
                borderColor: 'var(--p-border)',
                color: 'var(--p-text-primary)',
              }
            : {
                backgroundColor: 'var(--p-primary-light)',
                borderColor: 'rgba(79, 70, 229, 0.25)',
                color: 'var(--p-text-primary)',
              }
        }
      >
        <p className="whitespace-pre-line break-words text-sm leading-relaxed">
          {message.message}
        </p>
        {message.attachments && message.attachments.length > 0 ? (
          <TicketAttachmentList attachments={message.attachments} />
        ) : null}
      </div>
    </div>
  );
}

export function HelpdeskListSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading support tickets">
      {[0, 1, 2].map((i) => (
        <div key={i} className="p-card animate-pulse space-y-3 p-4">
          <div className="flex justify-between">
            <div className="h-3.5 w-28 rounded bg-[var(--p-border)]" />
            <div className="h-3.5 w-20 rounded bg-[var(--p-border)]" />
          </div>
          <div className="h-4 w-3/4 rounded bg-[var(--p-border)]" />
          <div className="flex gap-2">
            <div className="h-5 w-16 rounded bg-[var(--p-border)]" />
            <div className="h-5 w-20 rounded bg-[var(--p-border)]" />
          </div>
        </div>
      ))}
    </div>
  );
}
