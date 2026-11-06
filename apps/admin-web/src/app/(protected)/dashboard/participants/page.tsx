'use client';

import { useState } from 'react';
import { AlertCircle, Plus, Users, ShieldAlert } from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { useParticipantsQuery } from '@/features/participants/hooks/use-participants';
import { ParticipantSearch } from '@/features/participants/components/participant-search';
import { ParticipantFilters } from '@/features/participants/components/participant-filters';
import { ParticipantTable } from '@/features/participants/components/participant-table';
import { ParticipantPaginationControls } from '@/features/participants/components/participant-pagination';
import { ParticipantCreateDialog } from '@/features/participants/components/participant-create-dialog';
import { ParticipantImportDialog } from '@/features/participants/components/participant-import-dialog';
import type { ParticipantDirectoryFilters } from '@/features/participants/api/participant-types';
import { Card } from '@/components/ui/card';

export default function ParticipantsDirectoryPage() {
  const { activeConference, hasPermission } = useSession();

  const canRead = hasPermission('participant.read');
  const canCreate = hasPermission('participant.create') && hasPermission('invitation.create');

  const [filters, setFilters] = useState<ParticipantDirectoryFilters>({
    page: 1,
    limit: 25,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useParticipantsQuery(activeConference?.id, filters);

  const handleSearchChange = (search: string) => {
    setFilters((prev) => ({
      ...prev,
      search: search || undefined,
      page: 1, // reset pagination on search change
    }));
  };

  const handleFilterChange = (updated: Partial<ParticipantDirectoryFilters>) => {
    setFilters((prev) => ({
      ...prev,
      ...updated,
      page: 1, // reset pagination on filter change
    }));
  };

  const handleResetFilters = () => {
    setFilters({
      page: 1,
      limit: filters.limit ?? 25,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });
  };

  const handlePageChange = (newPage: number) => {
    setFilters((prev) => ({ ...prev, page: newPage }));
  };

  const handleLimitChange = (newLimit: number) => {
    setFilters((prev) => ({ ...prev, limit: newLimit, page: 1 }));
  };

  const handleSortChange = (field: 'createdAt' | 'name' | 'registrationId') => {
    setFilters((prev) => {
      const isSameField = prev.sortBy === field;
      const newOrder = isSameField && prev.sortOrder === 'asc' ? 'desc' : 'asc';
      return {
        ...prev,
        sortBy: field,
        sortOrder: newOrder,
        page: 1,
      };
    });
  };

  if (!activeConference) {
    return (
      <div className="page-stack">
        <div>
          <p className="eyebrow">PARTICIPANTS</p>
          <h1>Participant Directory</h1>
        </div>
        <Card className="empty-module" style={{ minHeight: '220px' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              backgroundColor: 'var(--color-brand-100)',
              color: 'var(--color-brand-900)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <AlertCircle size={22} />
          </div>
          <h2>No Conference Edition Selected</h2>
          <p className="muted">
            Please select an active conference edition from the navigation bar to manage participant records.
          </p>
        </Card>
      </div>
    );
  }

  if (!canRead) {
    return (
      <div className="page-stack">
        <div>
          <p className="eyebrow">ACCESS RESTRICTED</p>
          <h1>Participant Directory</h1>
        </div>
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
            Your role does not grant permission (<code>participant.read</code>) to view the participant directory for{' '}
            <strong>{activeConference.name}</strong>.
          </p>
        </Card>
      </div>
    );
  }

  const hasActiveFilters = Boolean(
    filters.search ||
    filters.category ||
    filters.membershipStatus ||
    filters.accountStatus ||
    filters.activationStatus ||
    filters.registeredFrom ||
    filters.registeredTo,
  );

  return (
    <div className="page-stack">
      {/* Header with Title and Create Button */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '16px',
        }}
      >
        <div>
          <p className="eyebrow">WORKSPACE &middot; {activeConference.editionCode}</p>
          <h1>Participants</h1>
          <p className="muted" style={{ marginTop: '4px' }}>
            Manage conference delegates, researcher registrations, and activation invitations for{' '}
            <strong>{activeConference.name}</strong>.
          </p>
        </div>

        {canCreate && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="button" onClick={() => setImportDialogOpen(true)} style={{ minHeight: '38px', padding: '0 16px', gap: 6 }}>Import CSV</button>
          <button type="button" className="button button--primary" onClick={() => setCreateDialogOpen(true)} style={{ minHeight: '38px', padding: '0 16px', gap: '6px' }}>
            <Plus size={16} /> Create Participant
          </button>
        </div>}
      </div>

      {/* Summary count indicator from trusted backend pagination */}
      {data?.pagination && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', color: '#4b5563' }}>
          <Users size={16} style={{ color: 'var(--color-brand-700)' }} />
          <span>
            Total matching participants: <strong>{data.pagination.total}</strong>
          </span>
        </div>
      )}

      {/* Main Content Card: Search, Filters, Table, Pagination */}
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        {/* Search & Filters Toolbar */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid #e5e7eb',
            backgroundColor: '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
            <ParticipantSearch
              value={filters.search ?? ''}
              onChange={handleSearchChange}
            />
          </div>

          <ParticipantFilters
            filters={filters}
            onChange={handleFilterChange}
            onReset={handleResetFilters}
          />
        </div>

        {/* Directory Table */}
        <ParticipantTable
          participants={data?.participants ?? []}
          isLoading={isLoading}
          isError={isError}
          errorMessage={error?.message}
          hasFilters={hasActiveFilters}
          onClearFilters={handleResetFilters}
          onRetry={() => void refetch()}
          sortBy={filters.sortBy}
          sortOrder={filters.sortOrder}
          onSortChange={handleSortChange}
        />

        {/* Pagination Controls */}
        {data?.pagination && data.pagination.total > 0 && (
          <ParticipantPaginationControls
            pagination={data.pagination}
            onPageChange={handlePageChange}
            onLimitChange={handleLimitChange}
          />
        )}
      </Card>

      {/* Create Participant Modal */}
      {canCreate && (
        <ParticipantCreateDialog
          open={createDialogOpen}
          onClose={() => setCreateDialogOpen(false)}
          conferenceEditionId={activeConference.id}
          conferenceName={activeConference.name}
          conferenceEditionCode={activeConference.editionCode}
        />
      )}
      {canCreate && <ParticipantImportDialog
        open={importDialogOpen}
        onClose={() => setImportDialogOpen(false)}
        conferenceEditionId={activeConference.id}
        conferenceName={activeConference.name}
        conferenceEditionCode={activeConference.editionCode}
      />}
    </div>
  );
}

