'use client';

import { useState } from 'react';
import { Edit2, LoaderCircle, Mail, RotateCcw, ShieldBan } from 'lucide-react';
import type { ParticipantDetailRecord } from '../api/participant-types';
import {
  useReactivateAccountMutation,
  useResendParticipantInvitationMutation,
  useRevokeAccountMutation,
} from '../hooks/use-participants';
import { ParticipantEditDialog } from './participant-edit-dialog';
import { useToast } from '@/components/providers/toast-provider';

interface ParticipantLifecycleActionsProps {
  participant: ParticipantDetailRecord;
  conferenceEditionId: string;
  canUpdate: boolean;
  canInvite: boolean;
  canRevoke: boolean;
  onOpenCategoryManager?: () => void;
}

export function ParticipantLifecycleActions({
  participant,
  conferenceEditionId,
  canUpdate,
  canInvite,
  canRevoke,
  onOpenCategoryManager,
}: ParticipantLifecycleActionsProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [resendOpen, setResendOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [reactivateOpen, setReactivateOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [actionError, setActionError] = useState('');

  const resend = useResendParticipantInvitationMutation(conferenceEditionId, participant.membershipId);
  const revokeAccount = useRevokeAccountMutation(conferenceEditionId, participant.membershipId);
  const reactivateAccount = useReactivateAccountMutation(conferenceEditionId, participant.membershipId);
  const { notify } = useToast();

  const isRevoked = participant.membershipStatus === 'SUSPENDED' || participant.accountStatus === 'SUSPENDED';
  const canResend = canInvite && participant.activationStatus === 'PENDING'
    && participant.accountStatus === 'PENDING' && participant.membershipStatus !== 'CANCELLED' && !isRevoked;

  const resendInvitation = async () => {
    setActionError('');
    try {
      await resend.mutateAsync();
      notify('Activation invitation sent.');
      setResendOpen(false);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'The invitation could not be resent.');
    }
  };

  const handleRevokeAccount = async () => {
    setActionError('');
    try {
      await revokeAccount.mutateAsync(reason.trim());
      notify('Participant account access revoked. Historical registration and attendance records were preserved.');
      setRevokeOpen(false);
      setReason('');
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'The participant account could not be revoked.');
    }
  };

  const handleReactivateAccount = async () => {
    setActionError('');
    try {
      await reactivateAccount.mutateAsync(reason.trim() || undefined);
      notify('Participant account reactivated.');
      setReactivateOpen(false);
      setReason('');
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'The participant account could not be reactivated.');
    }
  };

  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
        {canUpdate && (
          <button type="button" className="button" onClick={() => setEditOpen(true)} style={{ gap: '6px' }}>
            <Edit2 size={14} /> Edit Participant
          </button>
        )}
        {canResend && (
          <button
            type="button"
            className="button"
            onClick={() => {
              setActionError('');
              setResendOpen(true);
            }}
            style={{ gap: '6px' }}
          >
            <Mail size={14} /> Resend Invitation
          </button>
        )}
        {canRevoke && !isRevoked && participant.membershipStatus !== 'CANCELLED' && (
          <button
            type="button"
            className="button"
            onClick={() => {
              setActionError('');
              setReason('');
              setRevokeOpen(true);
            }}
            style={{ gap: '6px', color: '#dc2626', borderColor: '#fecaca', backgroundColor: '#fef2f2' }}
          >
            <ShieldBan size={14} /> Revoke Account
          </button>
        )}
        {canRevoke && isRevoked && (
          <button
            type="button"
            className="button"
            onClick={() => {
              setActionError('');
              setReason('');
              setReactivateOpen(true);
            }}
            style={{ gap: '6px', color: '#059669', borderColor: '#a7f3d0', backgroundColor: '#ecfdf5' }}
          >
            <RotateCcw size={14} /> Reactivate Account
          </button>
        )}
      </div>

      {editOpen && (
        <ParticipantEditDialog
          open
          onClose={() => setEditOpen(false)}
          conferenceEditionId={conferenceEditionId}
          participant={participant}
          onOpenCategoryManager={onOpenCategoryManager}
        />
      )}

      {resendOpen && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="resend-title"
          style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(15,23,42,.52)', display: 'grid', placeItems: 'center', padding: 16 }}
        >
          <section style={{ width: 'min(460px,100%)', background: '#fff', borderRadius: 12, padding: 24 }}>
            <h2 id="resend-title" style={{ marginTop: 0 }}>Resend activation invitation?</h2>
            <p style={{ fontSize: '0.88rem', color: '#475569' }}>
              This creates a fresh single-use link and revokes any earlier outstanding link for <strong>{participant.email}</strong>.
            </p>
            {participant.invitation.expiresAt && (
              <p className="muted" style={{ fontSize: '0.8rem' }}>
                Current invitation expiry: {new Date(participant.invitation.expiresAt).toLocaleString()}
              </p>
            )}
            {actionError && <p role="alert" className="form-error">{actionError}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
              <button type="button" className="button" onClick={() => setResendOpen(false)} disabled={resend.isPending}>
                Cancel
              </button>
              <button type="button" className="button button--primary" onClick={() => void resendInvitation()} disabled={resend.isPending}>
                {resend.isPending ? <><LoaderCircle size={15} className="spin" /> Sending…</> : 'Confirm Resend'}
              </button>
            </div>
          </section>
        </div>
      )}

      {revokeOpen && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="revoke-title"
          style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(15,23,42,.52)', display: 'grid', placeItems: 'center', padding: 16 }}
        >
          <section style={{ width: 'min(520px,100%)', background: '#fff', borderRadius: 12, padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#dc2626', marginBottom: '8px' }}>
              <ShieldBan size={20} />
              <h2 id="revoke-title" style={{ margin: 0, fontSize: '1.1rem' }}>Revoke Participant Account Access?</h2>
            </div>
            <p style={{ fontSize: '0.86rem', color: '#334155', lineHeight: 1.5 }}>
              Revoking access for <strong>{participant.name}</strong> ({participant.registrationId}) will:
            </p>
            <ul style={{ fontSize: '0.83rem', color: '#475569', paddingLeft: '20px', margin: '8px 0 14px', lineHeight: 1.5 }}>
              <li>Immediately disable login access and invalidate all active mobile/web sessions.</li>
              <li>Revoke any pending activation invitations.</li>
              <li><strong>Preserve</strong> their conference registration and historical attendance records for audit compliance.</li>
            </ul>
            <label className="field-label" htmlFor="revoke-reason">Reason for revocation *</label>
            <textarea
              id="revoke-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Enter reason (minimum 5 characters)…"
              disabled={revokeAccount.isPending}
              style={{ width: '100%', resize: 'vertical', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
            />
            <p className="field-help">Recorded permanently in the conference audit log.</p>
            {actionError && <p role="alert" className="form-error">{actionError}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
              <button type="button" className="button" onClick={() => setRevokeOpen(false)} disabled={revokeAccount.isPending}>
                Cancel
              </button>
              <button
                type="button"
                className="button"
                onClick={() => void handleRevokeAccount()}
                disabled={revokeAccount.isPending || reason.trim().length < 5}
                style={{ backgroundColor: '#dc2626', color: '#ffffff', borderColor: '#dc2626' }}
              >
                {revokeAccount.isPending ? <><LoaderCircle size={15} className="spin" /> Revoking…</> : 'Confirm Account Revocation'}
              </button>
            </div>
          </section>
        </div>
      )}

      {reactivateOpen && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="reactivate-title"
          style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(15,23,42,.52)', display: 'grid', placeItems: 'center', padding: 16 }}
        >
          <section style={{ width: 'min(480px,100%)', background: '#fff', borderRadius: 12, padding: 24 }}>
            <h2 id="reactivate-title" style={{ marginTop: 0 }}>Reactivate Participant Account?</h2>
            <p style={{ fontSize: '0.86rem', color: '#475569' }}>
              This will restore conference access for <strong>{participant.name}</strong> ({participant.registrationId}) and allow them to sign in again.
            </p>
            <label className="field-label" htmlFor="reactivate-reason">Note (optional)</label>
            <input
              id="reactivate-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="e.g. Verified identity / cleared review"
              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
            />
            {actionError && <p role="alert" className="form-error">{actionError}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
              <button type="button" className="button" onClick={() => setReactivateOpen(false)} disabled={reactivateAccount.isPending}>
                Cancel
              </button>
              <button
                type="button"
                className="button button--primary"
                onClick={() => void handleReactivateAccount()}
                disabled={reactivateAccount.isPending}
              >
                {reactivateAccount.isPending ? <><LoaderCircle size={15} className="spin" /> Reactivating…</> : 'Reactivate Account'}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
