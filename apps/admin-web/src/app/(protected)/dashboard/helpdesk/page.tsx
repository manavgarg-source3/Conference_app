'use client';

import React, { useState } from 'react';
import { CircleAlert, LifeBuoy } from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { useHelpdeskMetrics, useHelpdeskTickets } from '@/features/helpdesk/hooks/use-helpdesk-admin';
import { TicketMetricsCards } from '@/features/helpdesk/components/TicketMetricsCards';
import { TicketFilters } from '@/features/helpdesk/components/TicketFilters';
import { TicketTable } from '@/features/helpdesk/components/TicketTable';
import type { AdminTicketFilters } from '@/features/helpdesk/schemas/helpdesk-types';

export default function HelpdeskDashboardPage() {
  const { activeConference, hasPermission } = useSession();
  const canRead =
    hasPermission('helpdesk.ticket.read') ||
    hasPermission('helpdesk.ticket.manage') ||
    hasPermission('settings.manage');

  const [filters, setFilters] = useState<AdminTicketFilters>({
    page: 1,
    limit: 20,
  });

  const metricsQuery = useHelpdeskMetrics(activeConference?.id);
  const ticketsQuery = useHelpdeskTickets(activeConference?.id, filters);

  if (!canRead) {
    return (
      <div className="p-8 text-center" data-testid="helpdesk-unauthorized">
        <CircleAlert className="mx-auto mb-3 h-10 w-10 text-rose-500" />
        <h1 className="text-lg font-bold text-zinc-900">Access restricted</h1>
        <p className="mt-1 text-sm text-zinc-600">
          You do not have permission to access the helpdesk and support dashboard.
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

  const pagination = ticketsQuery.data?.pagination;

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '24px 16px' }}>
      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
          <LifeBuoy style={{ width: '24px', height: '24px', color: '#2563eb' }} />
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
            Helpdesk & Support
          </h1>
        </div>
        <p style={{ fontSize: '0.875rem', color: '#64748b', margin: 0 }}>
          Manage participant inquiries, resolve issues, and coordinate support responses for {activeConference.name}.
        </p>
      </div>

      {/* Metrics Cards */}
      <TicketMetricsCards
        metrics={metricsQuery.data}
        isLoading={metricsQuery.isLoading}
      />

      {/* Filter Controls */}
      <TicketFilters
        filters={filters}
        onFilterChange={setFilters}
        onClear={() => setFilters({ page: 1, limit: 20 })}
      />

      {/* Ticket List Table */}
      <TicketTable
        tickets={ticketsQuery.data?.tickets ?? []}
        isLoading={ticketsQuery.isLoading}
        isError={ticketsQuery.isError}
        errorMessage={ticketsQuery.error instanceof Error ? ticketsQuery.error.message : undefined}
        onRetry={() => ticketsQuery.refetch()}
      />

      {/* Pagination Controls */}
      {pagination && pagination.totalPages > 1 && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: '16px',
            padding: '12px 0',
            fontSize: '0.85rem',
            color: '#64748b',
          }}
        >
          <span>
            Showing {(pagination.page - 1) * pagination.limit + 1} to{' '}
            {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} tickets
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => setFilters({ ...filters, page: pagination.page - 1 })}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                backgroundColor: pagination.page <= 1 ? '#f1f5f9' : '#ffffff',
                color: pagination.page <= 1 ? '#94a3b8' : '#0f172a',
                cursor: pagination.page <= 1 ? 'not-allowed' : 'pointer',
              }}
            >
              Previous
            </button>
            <span style={{ display: 'flex', alignItems: 'center', padding: '0 8px' }}>
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setFilters({ ...filters, page: pagination.page + 1 })}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                backgroundColor: pagination.page >= pagination.totalPages ? '#f1f5f9' : '#ffffff',
                color: pagination.page >= pagination.totalPages ? '#94a3b8' : '#0f172a',
                cursor: pagination.page >= pagination.totalPages ? 'not-allowed' : 'pointer',
              }}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
