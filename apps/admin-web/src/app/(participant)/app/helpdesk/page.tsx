'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  LifeBuoy,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import {
  HelpdeskListSkeleton,
  HelpdeskTicketCard,
} from '@/features/participant-web/components/HelpdeskComponents';
import {
  CATEGORY_LABELS,
  HELPDESK_CATEGORY_ORDER,
  type SupportTicketCategory,
} from '@/features/participant-web/api/participant-helpdesk';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import { useParticipantHelpdeskTickets } from '@/features/participant-web/hooks/useParticipantHelpdesk';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';

type StatusTab = 'ALL' | 'OPEN_GROUP' | 'WAITING_FOR_PARTICIPANT' | 'RESOLVED_GROUP';

const STATUS_TABS: Array<{ id: StatusTab; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'OPEN_GROUP', label: 'Open' },
  { id: 'WAITING_FOR_PARTICIPANT', label: 'Awaiting You' },
  { id: 'RESOLVED_GROUP', label: 'Resolved' },
];

export default function ParticipantHelpdeskPage() {
  const { user, activeConference } = useParticipantSession();
  const editionId = activeConference?.id;
  const timeZone = activeConference?.timezone || 'UTC';

  const [activeTab, setActiveTab] = useState<StatusTab>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<SupportTicketCategory | 'ALL'>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);

  const ticketsQuery = useParticipantHelpdeskTickets(editionId, user?.id, {
    status: activeTab === 'ALL' ? undefined : activeTab,
    category: selectedCategory === 'ALL' ? undefined : selectedCategory,
    search: appliedSearch || undefined,
    page,
    limit: 20,
  });

  const tickets = ticketsQuery.data?.tickets ?? [];
  const pagination = ticketsQuery.data?.pagination;

  const handleApplySearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const handleClearFilters = () => {
    setActiveTab('ALL');
    setSelectedCategory('ALL');
    setSearchInput('');
    setAppliedSearch('');
    setPage(1);
  };

  const hasActiveFilter =
    activeTab !== 'ALL' || selectedCategory !== 'ALL' || Boolean(appliedSearch);

  return (
    <ParticipantAppShell activeTab="menu">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1
              className="text-xl font-bold tracking-tight sm:text-2xl"
              style={{ color: 'var(--p-text-primary)' }}
            >
              Help &amp; Support
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--p-text-secondary)' }}>
              {activeConference?.name
                ? `Support requests for ${activeConference.name}`
                : 'Submit and track support tickets'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => ticketsQuery.refetch()}
              disabled={ticketsQuery.isFetching}
              className="p-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-3 text-xs font-semibold"
              aria-label="Refresh tickets"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${ticketsQuery.isFetching ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <Link
              href="/app/helpdesk/new"
              className="p-btn-primary inline-flex min-h-[40px] items-center gap-1.5 px-3.5 text-xs font-semibold"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New Ticket</span>
            </Link>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="space-y-3">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Ticket status filter"
          >
            {STATUS_TABS.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setPage(1);
                  }}
                  className="min-h-[36px] rounded-lg border px-3 text-xs font-semibold transition-colors"
                  style={
                    selected
                      ? {
                          backgroundColor: 'var(--p-primary)',
                          borderColor: 'var(--p-primary)',
                          color: 'var(--p-text-inverse)',
                        }
                      : {
                          backgroundColor: 'var(--p-surface)',
                          borderColor: 'var(--p-border)',
                          color: 'var(--p-text-secondary)',
                        }
                  }
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_220px]">
            <form onSubmit={handleApplySearch} className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-3 h-4 w-4"
                style={{ color: 'var(--p-text-muted)' }}
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by ticket number or subject..."
                aria-label="Search support tickets"
                className="p-input pl-9 pr-16 text-sm"
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setAppliedSearch('');
                    setPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-10 rounded p-1"
                  style={{ color: 'var(--p-text-muted)' }}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
              <button
                type="submit"
                aria-label="Run search"
                className="absolute right-2 rounded-md px-2 py-1 text-xs font-semibold"
                style={{ color: 'var(--p-primary)' }}
              >
                Go
              </button>
            </form>

            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value as SupportTicketCategory | 'ALL');
                setPage(1);
              }}
              aria-label="Filter by category"
              className="p-input text-sm"
            >
              <option value="ALL">All Categories</option>
              {HELPDESK_CATEGORY_ORDER.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Content */}
        {ticketsQuery.isLoading ? (
          <HelpdeskListSkeleton />
        ) : ticketsQuery.isError ? (
          <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--p-error-light)',
                color: 'var(--p-error-text)',
              }}
            >
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1 max-w-md">
              <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                Could not load support tickets
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                {ticketsQuery.error instanceof ParticipantApiError
                  ? ticketsQuery.error.message
                  : 'Please check your connection and try again.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => ticketsQuery.refetch()}
              className="p-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : tickets.length === 0 ? (
          <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--p-primary-light)',
                color: 'var(--p-primary)',
              }}
            >
              <LifeBuoy className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1 max-w-md">
              <h2 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
                {hasActiveFilter ? 'No Matching Tickets' : 'No Support Tickets Yet'}
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                {hasActiveFilter
                  ? 'No tickets match your current status, category, or search filters.'
                  : 'Need help with registration, schedule, venues, or certificates? Open a ticket to reach the conference support desk.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {hasActiveFilter ? (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="p-btn-secondary min-h-[40px] px-4 text-xs font-semibold"
                >
                  Clear Filters
                </button>
              ) : null}
              <Link
                href="/app/helpdesk/new"
                className="p-btn-primary inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-semibold"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create Support Ticket</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {tickets.map((ticket) => (
              <HelpdeskTicketCard key={ticket.id} ticket={ticket} timeZone={timeZone} />
            ))}

            {pagination && pagination.totalPages > 1 ? (
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-btn-secondary min-h-[38px] px-3 text-xs font-semibold disabled:opacity-45"
                >
                  Previous
                </button>
                <span className="text-xs font-medium" style={{ color: 'var(--p-text-secondary)' }}>
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="p-btn-secondary min-h-[38px] px-3 text-xs font-semibold disabled:opacity-45"
                >
                  Next
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </ParticipantAppShell>
  );
}
