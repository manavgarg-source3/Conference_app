'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowLeft, Loader2, Send } from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import {
  CATEGORY_LABELS,
  HELPDESK_CATEGORY_ORDER,
  HELPDESK_PRIORITY_ORDER,
  PRIORITY_LABELS,
  type SupportTicketCategory,
  type SupportTicketPriority,
} from '@/features/participant-web/api/participant-helpdesk';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import { useCreateParticipantTicket } from '@/features/participant-web/hooks/useParticipantHelpdesk';
import { useParticipantSchedule } from '@/features/participant-web/hooks/useParticipantSchedule';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';
import { isValidUuid } from '@/features/participant-web/utils/notification-deep-links';

function ParticipantCreateTicketContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, activeConference } = useParticipantSession();
  const editionId = activeConference?.id;

  const initialCategoryParam = searchParams.get('category');
  const initialSessionParam = searchParams.get('sessionId');

  const [category, setCategory] = useState<SupportTicketCategory>(() =>
    initialCategoryParam && HELPDESK_CATEGORY_ORDER.includes(initialCategoryParam as SupportTicketCategory)
      ? (initialCategoryParam as SupportTicketCategory)
      : 'REGISTRATION',
  );
  const [priority, setPriority] = useState<SupportTicketPriority>('NORMAL');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [sessionId, setSessionId] = useState<string>(() =>
    initialSessionParam && isValidUuid(initialSessionParam) ? initialSessionParam : '',
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitLocked, setSubmitLocked] = useState(false);

  const scheduleQuery = useParticipantSchedule(editionId);
  const createMutation = useCreateParticipantTicket(editionId, user?.id);

  useEffect(() => {
    if (
      initialSessionParam &&
      isValidUuid(initialSessionParam) &&
      !sessionId
    ) {
      setSessionId(initialSessionParam);
    }
  }, [initialSessionParam, sessionId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLocked || createMutation.isPending) return;

    const trimmedSubject = subject.trim();
    const trimmedDescription = description.trim();

    if (trimmedSubject.length < 3 || trimmedSubject.length > 255) {
      setValidationError('Subject must be between 3 and 255 characters.');
      return;
    }
    if (trimmedDescription.length < 10 || trimmedDescription.length > 5000) {
      setValidationError('Please describe your issue in at least 10 characters (max 5000).');
      return;
    }
    if (sessionId && !isValidUuid(sessionId)) {
      setValidationError('Selected session identifier is invalid.');
      return;
    }

    setValidationError(null);
    setSubmitLocked(true);

    try {
      const created = await createMutation.mutateAsync({
        subject: trimmedSubject,
        description: trimmedDescription,
        category,
        priority,
        ...(sessionId ? { sessionId } : {}),
      });
      router.replace(`/app/helpdesk/${encodeURIComponent(created.id)}`);
    } catch (err) {
      setSubmitLocked(false);
      setValidationError(
        err instanceof ParticipantApiError
          ? err.message
          : 'Could not submit support ticket. Please try again.',
      );
    }
  };

  return (
    <ParticipantAppShell activeTab="menu">
      <div className="mx-auto max-w-2xl space-y-4">
        <div>
          <Link
            href="/app/helpdesk"
            className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold hover:underline"
            style={{ color: 'var(--p-primary)' }}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Help &amp; Support</span>
          </Link>

          <h1
            className="mt-1 text-xl font-bold tracking-tight sm:text-2xl"
            style={{ color: 'var(--p-text-primary)' }}
          >
            New Support Ticket
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--p-text-secondary)' }}>
            Send a request to the conference organizers for {activeConference?.name ?? 'this event'}.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-card space-y-4 p-4 sm:p-6">
          {validationError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border p-3 text-xs"
              style={{
                backgroundColor: 'var(--p-error-light)',
                borderColor: 'var(--p-error)',
                color: 'var(--p-error-text)',
              }}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p className="font-medium leading-relaxed">{validationError}</p>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ticket-category"
                className="mb-1.5 block text-xs font-bold"
                style={{ color: 'var(--p-text-primary)' }}
              >
                Category *
              </label>
              <select
                id="ticket-category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value as SupportTicketCategory);
                  setValidationError(null);
                }}
                disabled={createMutation.isPending}
                className="p-input text-sm"
              >
                {HELPDESK_CATEGORY_ORDER.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ticket-priority"
                className="mb-1.5 block text-xs font-bold"
                style={{ color: 'var(--p-text-primary)' }}
              >
                Priority
              </label>
              <select
                id="ticket-priority"
                value={priority}
                onChange={(e) => {
                  setPriority(e.target.value as SupportTicketPriority);
                  setValidationError(null);
                }}
                disabled={createMutation.isPending}
                className="p-input text-sm"
              >
                {HELPDESK_PRIORITY_ORDER.map((prio) => (
                  <option key={prio} value={prio}>
                    {PRIORITY_LABELS[prio]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="ticket-subject"
              className="mb-1.5 block text-xs font-bold"
              style={{ color: 'var(--p-text-primary)' }}
            >
              Subject *
            </label>
            <input
              id="ticket-subject"
              type="text"
              required
              maxLength={255}
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setValidationError(null);
              }}
              disabled={createMutation.isPending}
              placeholder="Brief summary of your question or issue"
              className="p-input text-sm"
            />
          </div>

          {scheduleQuery.allSessions.length > 0 ? (
            <div>
              <label
                htmlFor="ticket-session"
                className="mb-1.5 block text-xs font-bold"
                style={{ color: 'var(--p-text-primary)' }}
              >
                Related Session (Optional)
              </label>
              <select
                id="ticket-session"
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                disabled={createMutation.isPending}
                className="p-input text-sm"
              >
                <option value="">None / General Inquiry</option>
                {scheduleQuery.allSessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="ticket-description"
                className="block text-xs font-bold"
                style={{ color: 'var(--p-text-primary)' }}
              >
                Description *
              </label>
              <span className="text-[11px]" style={{ color: 'var(--p-text-muted)' }}>
                {description.length}/5000
              </span>
            </div>
            <textarea
              id="ticket-description"
              required
              rows={5}
              maxLength={5000}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setValidationError(null);
              }}
              disabled={createMutation.isPending}
              placeholder="Share details so the conference support team can assist you quickly..."
              className="p-input min-h-[132px] resize-y text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <Link
              href="/app/helpdesk"
              className="p-btn-secondary inline-flex min-h-[42px] items-center px-4 text-xs font-semibold"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={createMutation.isPending || submitLocked}
              className="p-btn-primary inline-flex min-h-[42px] items-center gap-1.5 px-5 text-xs font-semibold disabled:opacity-60"
            >
              {createMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{createMutation.isPending ? 'Submitting...' : 'Submit Ticket'}</span>
            </button>
          </div>
        </form>
      </div>
    </ParticipantAppShell>
  );
}

export default function ParticipantCreateTicketPage() {
  return (
    <Suspense fallback={<ParticipantAppShell activeTab="menu">{null}</ParticipantAppShell>}>
      <ParticipantCreateTicketContent />
    </Suspense>
  );
}
