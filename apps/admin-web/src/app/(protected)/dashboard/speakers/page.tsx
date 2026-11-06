'use client';

import { useState } from 'react';
import { AlertCircle, Plus, ShieldAlert } from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { Card } from '@/components/ui/card';
import type { SpeakerDirectoryFilters } from '@/features/speakers/api/speaker-types';
import { SpeakerCreateDialog } from '@/features/speakers/components/speaker-create-dialog';
import { SpeakerFilters } from '@/features/speakers/components/speaker-filters';
import { SpeakerPaginationControls } from '@/features/speakers/components/speaker-pagination';
import { SpeakerSearch } from '@/features/speakers/components/speaker-search';
import { SpeakerTable } from '@/features/speakers/components/speaker-table';
import { useSpeakersQuery } from '@/features/speakers/hooks/use-speakers';

export default function SpeakersDirectoryPage() {
  const { activeConference, hasPermission } = useSession();

  const canRead = hasPermission('speaker.read') || hasPermission('speaker.manage');
  const canCreate = hasPermission('speaker.create') || hasPermission('speaker.manage');
  const canInviteExternal = (hasPermission('speaker.create') || hasPermission('speaker.manage')) && hasPermission('invitation.create');
  const canManageStatus = hasPermission('speaker.status.manage') || hasPermission('speaker.manage');
  const canManageNotes = hasPermission('speaker.update') || canManageStatus;

  const [filters, setFilters] = useState<SpeakerDirectoryFilters>({
    page: 1,
    limit: 25,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });

  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useSpeakersQuery(activeConference?.id, filters);

  const handleSearchChange = (search: string) => {
    setFilters((prev) => ({
      ...prev,
      search: search || undefined,
      page: 1,
    }));
  };

  const handleFilterChange = (updated: SpeakerDirectoryFilters) => {
    setFilters(updated);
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

  const handleSortChange = (sortBy: 'createdAt' | 'displayName' | 'name' | 'status') => {
    setFilters((prev) => ({
      ...prev,
      sortBy,
      sortOrder: prev.sortBy === sortBy && prev.sortOrder === 'desc' ? 'asc' : 'desc',
    }));
  };

  if (!canRead) {
    return (
      <div style={{ maxWidth: '800px', margin: '40px auto', padding: '0 16px' }}>
        <div
          style={{
            padding: '32px',
            backgroundColor: '#fef2f2',
            border: '1px solid #fee2e2',
            borderRadius: 'var(--radius-card)',
            textAlign: 'center',
          }}
        >
          <ShieldAlert style={{ width: '40px', height: '40px', color: '#dc2626', margin: '0 auto 12px' }} />
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, color: '#991b1b', margin: '0 0 8px 0' }}>
            Access Denied
          </h2>
          <p style={{ color: '#7f1d1d', fontSize: '0.9rem', margin: 0 }}>
            You do not have the required permissions (<code>speaker.read</code>) to view the speaker directory for this conference edition.
          </p>
        </div>
      </div>
    );
  }

  if (!activeConference) {
    return (
      <div style={{ maxWidth: '800px', margin: '40px auto', padding: '0 16px' }}>
        <div
          style={{
            padding: '32px',
            backgroundColor: '#eff6ff',
            border: '1px solid #bfdbfe',
            borderRadius: 'var(--radius-card)',
            textAlign: 'center',
          }}
        >
          <AlertCircle style={{ width: '40px', height: '40px', color: '#2563eb', margin: '0 auto 12px' }} />
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, color: '#1e40af', margin: '0 0 8px 0' }}>
            No Active Conference Selected
          </h2>
          <p style={{ color: '#1d4ed8', fontSize: '0.9rem', margin: 0 }}>
            Please select a conference edition from the top header to manage speakers.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 700, color: '#0b192c', margin: 0 }}>
              Speakers
            </h1>
            <span
              style={{
                fontSize: '0.75rem',
                fontWeight: 600,
                color: '#1d4ed8',
                backgroundColor: '#eff6ff',
                padding: '2px 8px',
                borderRadius: '9999px',
                border: '1px solid #bfdbfe',
              }}
            >
              {activeConference.editionCode}
            </span>
          </div>
          <p style={{ fontSize: '0.875rem', color: '#64748b', margin: '4px 0 0 0' }}>
            Manage keynote speakers, panelists, invited experts, and presentation profiles for {activeConference.name}.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {canCreate && (
            <button
              type="button"
              onClick={() => setCreateDialogOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '9px 16px',
                backgroundColor: '#0b192c',
                color: '#ffffff',
                border: 'none',
                borderRadius: 'var(--radius-control)',
                fontSize: '0.875rem',
                fontWeight: 600,
                cursor: 'pointer',
                boxShadow: '0 1px 2px rgb(16 29 53 / 6%)',
              }}
            >
              <Plus style={{ width: '16px', height: '16px' }} />
              Add Speaker
            </button>
          )}
        </div>
      </div>

      {/* Summary Counts Bar */}
      {data && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginBottom: '20px' }}>
          <div style={{ backgroundColor: '#ffffff', padding: '12px 16px', borderRadius: 'var(--radius-card)', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
              Total Speakers
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, color: '#0b192c', marginTop: '2px' }}>
              {data.pagination.total}
            </div>
          </div>
          <div style={{ backgroundColor: '#ffffff', padding: '12px 16px', borderRadius: 'var(--radius-card)', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
              On Current Page
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, color: '#0b192c', marginTop: '2px' }}>
              {data.speakers.length}
            </div>
          </div>
        </div>
      )}

      {/* Search & Filters Controls */}
      <Card
        style={{
          padding: '16px',
          marginBottom: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <SpeakerSearch value={filters.search ?? ''} onChange={handleSearchChange} />
          <SpeakerFilters
            filters={filters}
            onFilterChange={handleFilterChange}
            onReset={handleResetFilters}
          />
        </div>
      </Card>

      {/* Table Card */}
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <SpeakerTable
          speakers={data?.speakers ?? []}
          isLoading={isLoading}
          isError={isError}
          error={error}
          onRetry={() => refetch()}
          filters={filters}
          onSortChange={handleSortChange}
          onCreateClick={() => setCreateDialogOpen(true)}
          canCreate={canCreate}
        />

        {data && (
          <SpeakerPaginationControls
            pagination={data.pagination}
            onPageChange={handlePageChange}
            onLimitChange={handleLimitChange}
          />
        )}
      </Card>

      {/* Create Speaker Dialog */}
      {createDialogOpen && (
        <SpeakerCreateDialog
          conferenceEditionId={activeConference.id}
          isOpen={createDialogOpen}
          onClose={() => setCreateDialogOpen(false)}
          canInviteExternal={canInviteExternal}
          canManageStatus={canManageStatus}
          canManageNotes={canManageNotes}
        />
      )}
    </div>
  );
}
