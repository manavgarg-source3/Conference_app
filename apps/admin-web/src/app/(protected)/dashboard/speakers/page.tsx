'use client';

import { useState } from 'react';
import { AlertCircle, LoaderCircle, Plus, ShieldAlert, ShieldBan, Users } from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { useToast } from '@/components/providers/toast-provider';
import { Card } from '@/components/ui/card';
import { speakerApi } from '@/features/speakers/api/speaker-api';
import type { SpeakerDirectoryFilters, SpeakerRecord } from '@/features/speakers/api/speaker-types';
import { SpeakerCreateDialog } from '@/features/speakers/components/speaker-create-dialog';
import { SpeakerEditDialog } from '@/features/speakers/components/speaker-edit-dialog';
import { SpeakerFilters } from '@/features/speakers/components/speaker-filters';
import { SpeakerOverviewDashboard } from '@/features/speakers/components/speaker-overview-dashboard';
import { SpeakerPaginationControls } from '@/features/speakers/components/speaker-pagination';
import { SpeakerSearch } from '@/features/speakers/components/speaker-search';
import { SpeakerTable } from '@/features/speakers/components/speaker-table';
import { useSpeakerOverviewQuery, useSpeakersQuery } from '@/features/speakers/hooks/use-speakers';

export default function SpeakersDirectoryPage() {
  const { activeConference, accessToken, hasPermission } = useSession();
  const { notify } = useToast();

  const canRead = hasPermission('speaker.read') || hasPermission('speaker.manage');
  const canCreate = hasPermission('speaker.create') || hasPermission('speaker.manage');
  const canUpdate = hasPermission('speaker.update') || hasPermission('speaker.manage');
  const canInviteExternal = canCreate && hasPermission('invitation.create');
  const canInvite = (hasPermission('speaker.read') || hasPermission('speaker.manage')) && hasPermission('invitation.create');
  const canManageStatus = hasPermission('speaker.status.manage') || hasPermission('speaker.manage');
  const canRevoke = canManageStatus || hasPermission('participant.revoke');
  const canManageNotes = canUpdate || canManageStatus;

  const [filters, setFilters] = useState<SpeakerDirectoryFilters>({
    page: 1,
    limit: 25,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editingSpeaker, setEditingSpeaker] = useState<SpeakerRecord | null>(null);
  const [revokingSpeaker, setRevokingSpeaker] = useState<SpeakerRecord | null>(null);
  const [reactivatingSpeaker, setReactivatingSpeaker] = useState<SpeakerRecord | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [actionPending, setActionPending] = useState(false);
  const [actionError, setActionError] = useState('');

  const {
    data: overviewData,
    isLoading: isOverviewLoading,
    refetch: refetchOverview,
  } = useSpeakerOverviewQuery(activeConference?.id);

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

  const handleApplyQuickFilter = (quick: Partial<SpeakerDirectoryFilters>) => {
    setFilters((prev) => ({
      ...prev,
      ...quick,
      page: 1,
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

  const handleSortChange = (sortBy: 'createdAt' | 'displayName' | 'name' | 'status') => {
    setFilters((prev) => ({
      ...prev,
      sortBy,
      sortOrder: prev.sortBy === sortBy && prev.sortOrder === 'desc' ? 'asc' : 'desc',
    }));
  };

  const handleResendInvitation = async (speaker: SpeakerRecord) => {
    if (!accessToken || !activeConference) return;
    try {
      await speakerApi.resendInvitation(accessToken, activeConference.id, speaker.id);
      notify(`Activation invitation resent to ${speaker.email}.`);
      void refetch();
      void refetchOverview();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not resend speaker invitation.');
    }
  };

  const handleConfirmRevoke = async () => {
    if (!accessToken || !activeConference || !revokingSpeaker) return;
    setActionPending(true);
    setActionError('');
    try {
      await speakerApi.revokeAccount(accessToken, activeConference.id, revokingSpeaker.id, revokeReason.trim());
      notify(`Account access revoked for ${revokingSpeaker.name}.`);
      setRevokingSpeaker(null);
      setRevokeReason('');
      void refetch();
      void refetchOverview();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to revoke speaker account.');
    } finally {
      setActionPending(false);
    }
  };

  const handleConfirmReactivate = async () => {
    if (!accessToken || !activeConference || !reactivatingSpeaker) return;
    setActionPending(true);
    setActionError('');
    try {
      await speakerApi.reactivateAccount(accessToken, activeConference.id, reactivatingSpeaker.id);
      notify(`Account reactivated for ${reactivatingSpeaker.name}.`);
      setReactivatingSpeaker(null);
      void refetch();
      void refetchOverview();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to reactivate speaker account.');
    } finally {
      setActionPending(false);
    }
  };

  if (!activeConference) {
    return (
      <div className="page-stack">
        <div>
          <p className="eyebrow">SPEAKERS</p>
          <h1>Speaker Directory</h1>
        </div>
        <Card className="empty-module" style={{ minHeight: '220px' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '12px', backgroundColor: 'var(--color-brand-100)', color: 'var(--color-brand-900)', display: 'grid', placeItems: 'center' }}>
            <AlertCircle size={22} />
          </div>
          <h2>No Conference Edition Selected</h2>
          <p className="muted">Please select an active conference edition from the navigation bar to manage speakers.</p>
        </Card>
      </div>
    );
  }

  if (!canRead) {
    return (
      <div className="page-stack">
        <div>
          <p className="eyebrow">ACCESS RESTRICTED</p>
          <h1>Speaker Directory</h1>
        </div>
        <Card className="empty-module" style={{ minHeight: '220px' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '12px', backgroundColor: '#fee2e2', color: '#dc2626', display: 'grid', placeItems: 'center' }}>
            <ShieldAlert size={22} />
          </div>
          <h2>Permission Denied</h2>
          <p className="muted">
            Your role does not grant permission (<code>speaker.read</code>) to view speakers for{' '}
            <strong>{activeConference.name}</strong>.
          </p>
        </Card>
      </div>
    );
  }

  const hasActiveFilters = Boolean(
    filters.search ||
    filters.status ||
    filters.speakerType ||
    filters.country ||
    filters.invitationStatus ||
    filters.sessionFilter ||
    filters.accountStatus ||
    filters.missingProfile,
  );

  return (
    <div className="page-stack">
      {/* Header */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <p className="eyebrow">WORKSPACE &middot; {activeConference.editionCode}</p>
          <h1>Speakers</h1>
          <p className="muted" style={{ marginTop: '4px' }}>
            Invite external speakers, track onboarding &amp; session assignments for{' '}
            <strong>{activeConference.name}</strong>.
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            className="button button--primary"
            onClick={() => setCreateDialogOpen(true)}
            style={{ minHeight: '38px', padding: '0 16px', gap: '6px' }}
          >
            <Plus size={16} /> Invite Speaker
          </button>
        )}
      </div>

      {/* Speaker Overview Analytics */}
      <SpeakerOverviewDashboard
        analytics={overviewData}
        isLoading={isOverviewLoading}
        onApplyQuickFilter={handleApplyQuickFilter}
      />

      {/* Result Count */}
      {data?.pagination && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', fontSize: '0.82rem', color: '#4b5563' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <Users size={16} style={{ color: 'var(--color-brand-700)' }} />
            Total matching speakers: <strong>{data.pagination.total}</strong>
          </span>
          {hasActiveFilters && (
            <button type="button" className="button" onClick={handleResetFilters} style={{ padding: '4px 10px', fontSize: '0.76rem' }}>
              Clear Active Filters
            </button>
          )}
        </div>
      )}

      {/* Main Directory Card */}
      <Card style={{ padding: 0, overflow: 'hidden' }}>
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
          <SpeakerSearch
            value={filters.search ?? ''}
            onChange={handleSearchChange}
          />
          <SpeakerFilters
            filters={filters}
            onFilterChange={handleFilterChange}
            onReset={handleResetFilters}
          />
        </div>

        <SpeakerTable
          speakers={data?.speakers ?? []}
          isLoading={isLoading}
          isError={isError}
          errorMessage={error?.message}
          hasFilters={hasActiveFilters}
          onClearFilters={handleResetFilters}
          onRetry={() => void refetch()}
          sortBy={filters.sortBy}
          sortOrder={filters.sortOrder}
          onSortChange={handleSortChange}
          canUpdate={canUpdate}
          canInvite={canInvite}
          canRevoke={canRevoke}
          onEdit={(s) => setEditingSpeaker(s)}
          onResendInvitation={(s) => void handleResendInvitation(s)}
          onRevokeAccount={(s) => {
            setActionError('');
            setRevokeReason('');
            setRevokingSpeaker(s);
          }}
          onReactivateAccount={(s) => {
            setActionError('');
            setReactivatingSpeaker(s);
          }}
        />

        {data?.pagination && data.pagination.total > 0 && (
          <SpeakerPaginationControls
            pagination={data.pagination}
            onPageChange={handlePageChange}
            onLimitChange={handleLimitChange}
          />
        )}
      </Card>

      {/* Invite Speaker Modal */}
      {canCreate && (
        <SpeakerCreateDialog
          conferenceEditionId={activeConference.id}
          isOpen={createDialogOpen}
          onClose={() => setCreateDialogOpen(false)}
          canInviteExternal={canInviteExternal}
          canManageStatus={canManageStatus}
          canManageNotes={canManageNotes}
        />
      )}

      {/* Edit Speaker Modal */}
      {editingSpeaker && (
        <SpeakerEditDialog
          open
          onClose={() => setEditingSpeaker(null)}
          conferenceEditionId={activeConference.id}
          speaker={editingSpeaker}
          canManageNotes={canManageNotes}
        />
      )}

      {/* Row Revoke Account Modal */}
      {revokingSpeaker && (
        <div role="alertdialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(15,23,42,.52)', display: 'grid', placeItems: 'center', padding: 16 }}>
          <section style={{ width: 'min(500px,100%)', background: '#fff', borderRadius: 12, padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#dc2626', marginBottom: '8px' }}>
              <ShieldBan size={20} />
              <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Revoke Speaker Login Account?</h2>
            </div>
            <p style={{ fontSize: '0.86rem', color: '#334155', lineHeight: 1.5 }}>
              This will disable login access and invalidate active sessions for <strong>{revokingSpeaker.name}</strong> ({revokingSpeaker.registrationId}), while preserving their speaker profile and scheduled sessions.
            </p>
            <label className="field-label" htmlFor="row-spk-revoke-reason">Reason (required) *</label>
            <textarea
              id="row-spk-revoke-reason"
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              rows={3}
              placeholder="Minimum 5 characters…"
              disabled={actionPending}
              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
            />
            {actionError && <p role="alert" className="form-error">{actionError}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '18px' }}>
              <button type="button" className="button" onClick={() => setRevokingSpeaker(null)} disabled={actionPending}>Cancel</button>
              <button
                type="button"
                className="button"
                onClick={() => void handleConfirmRevoke()}
                disabled={actionPending || revokeReason.trim().length < 5}
                style={{ backgroundColor: '#dc2626', color: '#ffffff', borderColor: '#dc2626' }}
              >
                {actionPending ? <><LoaderCircle size={15} className="spin" /> Revoking…</> : 'Confirm Revocation'}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Row Reactivate Account Modal */}
      {reactivatingSpeaker && (
        <div role="alertdialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(15,23,42,.52)', display: 'grid', placeItems: 'center', padding: 16 }}>
          <section style={{ width: 'min(460px,100%)', background: '#fff', borderRadius: 12, padding: 24 }}>
            <h2 style={{ marginTop: 0 }}>Reactivate Speaker Account?</h2>
            <p style={{ fontSize: '0.86rem', color: '#475569' }}>
              Restore login access for <strong>{reactivatingSpeaker.name}</strong> ({reactivatingSpeaker.registrationId}).
            </p>
            {actionError && <p role="alert" className="form-error">{actionError}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '18px' }}>
              <button type="button" className="button" onClick={() => setReactivatingSpeaker(null)} disabled={actionPending}>Cancel</button>
              <button type="button" className="button button--primary" onClick={() => void handleConfirmReactivate()} disabled={actionPending}>
                {actionPending ? <><LoaderCircle size={15} className="spin" /> Reactivating…</> : 'Reactivate'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
