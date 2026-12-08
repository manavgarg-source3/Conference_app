'use client';

import { useState } from 'react';
import { AlertCircle, Download, FileText, LoaderCircle, Plus, ShieldAlert, ShieldBan, Tags, Users } from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { useToast } from '@/components/providers/toast-provider';
import { useParticipantsQuery } from '@/features/participants/hooks/use-participants';
import { participantApi } from '@/features/participants/api/participant-api';
import { ParticipantSearch } from '@/features/participants/components/participant-search';
import { ParticipantFilters } from '@/features/participants/components/participant-filters';
import { ParticipantTable } from '@/features/participants/components/participant-table';
import { ParticipantPaginationControls } from '@/features/participants/components/participant-pagination';
import { ParticipantCreateDialog } from '@/features/participants/components/participant-create-dialog';
import { ParticipantEditDialog } from '@/features/participants/components/participant-edit-dialog';
import { ParticipantImportDialog } from '@/features/participants/components/participant-import-dialog';
import { ParticipantCategoryManager } from '@/features/participants/components/participant-category-manager';
import type {
  ParticipantDetailRecord,
  ParticipantDirectoryFilters,
  ParticipantDirectoryRecord,
} from '@/features/participants/api/participant-types';
import { Card } from '@/components/ui/card';

function toDetailRecord(p: ParticipantDirectoryRecord): ParticipantDetailRecord {
  return {
    ...p,
    avatarUrl: null,
    joinedAt: null,
    lastLoginAt: null,
    invitation: {
      status: p.invitationStatus,
      expiresAt: null,
      sentAt: null,
      lastDeliveryStatus: p.invitationStatus === 'FAILED' ? 'FAILED' : p.invitationStatus === 'SENT' ? 'SENT' : null,
    },
    attendance: {
      eventCheckedIn: false,
      eventCheckedInAt: null,
      sessionsAttendedCount: 0,
    },
  };
}

export default function ParticipantsDirectoryPage() {
  const { activeConference, accessToken, hasPermission } = useSession();
  const { notify } = useToast();

  const canRead = hasPermission('participant.read');
  const canCreate = hasPermission('participant.create');
  const canUpdate = hasPermission('participant.update');
  const canExport = hasPermission('participant.export');
  const [exportingFormat, setExportingFormat] = useState<'csv' | 'pdf' | null>(null);
  const canInvite = hasPermission('invitation.create');
  const canRevoke = hasPermission('participant.revoke');

  const [filters, setFilters] = useState<ParticipantDirectoryFilters>({
    page: 1,
    limit: 25,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);

  const [editingParticipant, setEditingParticipant] = useState<ParticipantDirectoryRecord | null>(null);
  const [revokingParticipant, setRevokingParticipant] = useState<ParticipantDirectoryRecord | null>(null);
  const [reactivatingParticipant, setReactivatingParticipant] = useState<ParticipantDirectoryRecord | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [actionPending, setActionPending] = useState(false);
  const [actionError, setActionError] = useState('');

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
      page: 1,
    }));
  };

  const handleFilterChange = (updated: Partial<ParticipantDirectoryFilters>) => {
    setFilters((prev) => ({
      ...prev,
      ...updated,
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

  const handleResendInvitation = async (participant: ParticipantDirectoryRecord) => {
    if (!accessToken || !activeConference) return;
    try {
      await participantApi.resendInvitation(accessToken, activeConference.id, participant.membershipId);
      notify(`Activation invitation resent to ${participant.email}.`);
      void refetch();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to resend invitation.');
    }
  };

  const handleConfirmRevoke = async () => {
    if (!accessToken || !activeConference || !revokingParticipant) return;
    setActionPending(true);
    setActionError('');
    try {
      await participantApi.revokeAccount(accessToken, activeConference.id, revokingParticipant.membershipId, revokeReason.trim());
      notify(`Account access revoked for ${revokingParticipant.name}.`);
      setRevokingParticipant(null);
      setRevokeReason('');
      void refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not revoke account.');
    } finally {
      setActionPending(false);
    }
  };

  const handleConfirmReactivate = async () => {
    if (!accessToken || !activeConference || !reactivatingParticipant) return;
    setActionPending(true);
    setActionError('');
    try {
      await participantApi.reactivateAccount(accessToken, activeConference.id, reactivatingParticipant.membershipId);
      notify(`Account reactivated for ${reactivatingParticipant.name}.`);
      setReactivatingParticipant(null);
      void refetch();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not reactivate account.');
    } finally {
      setActionPending(false);
    }
  };

  const handleExport = async (format: 'csv' | 'pdf') => {
    if (!accessToken || !activeConference || exportingFormat !== null) return;
    setExportingFormat(format);
    try {
      const { blob, filename } = format === 'csv'
        ? await participantApi.exportCsv(accessToken, activeConference.id, filters)
        : await participantApi.exportPdf(accessToken, activeConference.id, filters);

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      notify(`Exported participants as ${format.toUpperCase()}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : `Failed to export participants as ${format.toUpperCase()}.`);
    } finally {
      setExportingFormat(null);
    }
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
      {/* Header with Title and Actions */}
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
            Manage conference delegates, categories, credentials, and activation invitations for{' '}
            <strong>{activeConference.name}</strong>.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {canExport && (
            <>
              <button
                type="button"
                className="button"
                onClick={() => void handleExport('csv')}
                disabled={exportingFormat !== null}
                style={{ minHeight: '38px', padding: '0 14px', gap: '6px' }}
              >
                {exportingFormat === 'csv' ? <LoaderCircle size={15} className="spin" /> : <Download size={15} />}
                {exportingFormat === 'csv' ? 'Exporting CSV...' : 'Export CSV'}
              </button>
              <button
                type="button"
                className="button"
                onClick={() => void handleExport('pdf')}
                disabled={exportingFormat !== null}
                style={{ minHeight: '38px', padding: '0 14px', gap: '6px' }}
              >
                {exportingFormat === 'pdf' ? <LoaderCircle size={15} className="spin" /> : <FileText size={15} />}
                {exportingFormat === 'pdf' ? 'Exporting PDF...' : 'Export PDF'}
              </button>
            </>
          )}
          <button
            type="button"
            className="button"
            onClick={() => setCategoryManagerOpen(true)}
            style={{ minHeight: '38px', padding: '0 14px', gap: '6px' }}
          >
            <Tags size={15} /> Categories
          </button>
          {canCreate && canInvite && (
            <button
              type="button"
              className="button"
              onClick={() => setImportDialogOpen(true)}
              style={{ minHeight: '38px', padding: '0 14px', gap: 6 }}
            >
              Import CSV
            </button>
          )}
          {canCreate && (
            <button
              type="button"
              className="button button--primary"
              onClick={() => setCreateDialogOpen(true)}
              style={{ minHeight: '38px', padding: '0 16px', gap: '6px' }}
            >
              <Plus size={16} /> Create Participant
            </button>
          )}
        </div>
      </div>

      {/* Summary count indicator */}
      {data?.pagination && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', color: '#4b5563' }}>
          <Users size={16} style={{ color: 'var(--color-brand-700)' }} />
          <span>
            Total matching participants: <strong>{data.pagination.total}</strong>
          </span>
        </div>
      )}

      {/* Main Content Card */}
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
          canUpdate={canUpdate}
          canInvite={canInvite}
          canRevoke={canRevoke}
          onEdit={(p) => setEditingParticipant(p)}
          onResendInvitation={(p) => void handleResendInvitation(p)}
          onRevokeAccount={(p) => {
            setActionError('');
            setRevokeReason('');
            setRevokingParticipant(p);
          }}
          onReactivateAccount={(p) => {
            setActionError('');
            setReactivatingParticipant(p);
          }}
        />

        {data?.pagination && data.pagination.total > 0 && (
          <ParticipantPaginationControls
            pagination={data.pagination}
            onPageChange={handlePageChange}
            onLimitChange={handleLimitChange}
          />
        )}
      </Card>

      {/* Modals */}
      {canCreate && (
        <ParticipantCreateDialog
          open={createDialogOpen}
          onClose={() => setCreateDialogOpen(false)}
          conferenceEditionId={activeConference.id}
          conferenceName={activeConference.name}
          conferenceEditionCode={activeConference.editionCode}
          onOpenCategoryManager={() => setCategoryManagerOpen(true)}
        />
      )}

      {canCreate && canInvite && (
        <ParticipantImportDialog
          open={importDialogOpen}
          onClose={() => setImportDialogOpen(false)}
          conferenceEditionId={activeConference.id}
          conferenceName={activeConference.name}
          conferenceEditionCode={activeConference.editionCode}
        />
      )}

      <ParticipantCategoryManager
        open={categoryManagerOpen}
        onClose={() => setCategoryManagerOpen(false)}
        conferenceEditionId={activeConference.id}
        canManage={canUpdate}
      />

      {editingParticipant && (
        <ParticipantEditDialog
          open
          onClose={() => setEditingParticipant(null)}
          conferenceEditionId={activeConference.id}
          participant={toDetailRecord(editingParticipant)}
          onOpenCategoryManager={() => setCategoryManagerOpen(true)}
        />
      )}

      {revokingParticipant && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="row-revoke-title"
          style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(15,23,42,.52)', display: 'grid', placeItems: 'center', padding: 16 }}
        >
          <section style={{ width: 'min(500px,100%)', background: '#fff', borderRadius: 12, padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#dc2626', marginBottom: '8px' }}>
              <ShieldBan size={20} />
              <h2 id="row-revoke-title" style={{ margin: 0, fontSize: '1.1rem' }}>Revoke Participant Account?</h2>
            </div>
            <p style={{ fontSize: '0.86rem', color: '#334155', lineHeight: 1.5 }}>
              This will disable login access and invalidate active sessions for <strong>{revokingParticipant.name}</strong> ({revokingParticipant.registrationId}), while preserving their registration and attendance history.
            </p>
            <label className="field-label" htmlFor="row-revoke-reason">Reason (required) *</label>
            <textarea
              id="row-revoke-reason"
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Minimum 5 characters…"
              disabled={actionPending}
              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
            />
            {actionError && <p role="alert" className="form-error">{actionError}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '18px' }}>
              <button type="button" className="button" onClick={() => setRevokingParticipant(null)} disabled={actionPending}>Cancel</button>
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

      {reactivatingParticipant && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="row-reactivate-title"
          style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(15,23,42,.52)', display: 'grid', placeItems: 'center', padding: 16 }}
        >
          <section style={{ width: 'min(460px,100%)', background: '#fff', borderRadius: 12, padding: 24 }}>
            <h2 id="row-reactivate-title" style={{ marginTop: 0 }}>Reactivate Account?</h2>
            <p style={{ fontSize: '0.86rem', color: '#475569' }}>
              Restore conference login access for <strong>{reactivatingParticipant.name}</strong> ({reactivatingParticipant.registrationId}).
            </p>
            {actionError && <p role="alert" className="form-error">{actionError}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '18px' }}>
              <button type="button" className="button" onClick={() => setReactivatingParticipant(null)} disabled={actionPending}>Cancel</button>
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
