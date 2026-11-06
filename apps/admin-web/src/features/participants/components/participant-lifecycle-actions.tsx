'use client';

import { useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import type { ParticipantDetailRecord } from '../api/participant-types';
import { useResendParticipantInvitationMutation, useRevokeParticipantMembershipMutation } from '../hooks/use-participants';
import { ParticipantEditDialog } from './participant-edit-dialog';
import { useToast } from '@/components/providers/toast-provider';

interface ParticipantLifecycleActionsProps {
  participant: ParticipantDetailRecord;
  conferenceEditionId: string;
  canUpdate: boolean;
  canInvite: boolean;
  canRevoke: boolean;
}

export function ParticipantLifecycleActions({ participant, conferenceEditionId, canUpdate, canInvite, canRevoke }: ParticipantLifecycleActionsProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [resendOpen, setResendOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [actionError, setActionError] = useState('');
  const resend = useResendParticipantInvitationMutation(conferenceEditionId, participant.membershipId);
  const revoke = useRevokeParticipantMembershipMutation(conferenceEditionId, participant.membershipId);
  const { notify } = useToast();
  const canResend = canInvite && participant.activationStatus === 'PENDING'
    && participant.accountStatus === 'PENDING' && participant.membershipStatus !== 'CANCELLED';
  const canChange = participant.membershipStatus !== 'CANCELLED';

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

  const revokeMembership = async () => {
    setActionError('');
    try {
      await revoke.mutateAsync(reason.trim());
      notify('Conference membership revoked. The account remains on the platform.');
      setRevokeOpen(false);
      setReason('');
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'The conference membership could not be revoked.');
    }
  };

  return <>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {canUpdate && canChange && <button type="button" className="button" onClick={() => setEditOpen(true)}>Edit conference profile</button>}
      {canResend && <button type="button" className="button" onClick={() => { setActionError(''); setResendOpen(true); }}>Resend invitation</button>}
      {canRevoke && canChange && <button type="button" className="button" onClick={() => { setActionError(''); setRevokeOpen(true); }}>Revoke conference access</button>}
    </div>

    {editOpen && <ParticipantEditDialog open onClose={() => setEditOpen(false)} conferenceEditionId={conferenceEditionId} participant={participant} />}

    {resendOpen && <div role="alertdialog" aria-modal="true" aria-labelledby="resend-title" style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(15,23,42,.52)', display: 'grid', placeItems: 'center', padding: 16 }}>
      <section style={{ width: 'min(460px,100%)', background: '#fff', borderRadius: 12, padding: 24 }}>
        <h2 id="resend-title">Resend activation invitation?</h2>
        <p>This creates a fresh single-use link and revokes any earlier outstanding link for this participant.</p>
        {participant.invitation.expiresAt && <p className="muted">Current invitation expiry: {new Date(participant.invitation.expiresAt).toLocaleString()}</p>}
        {actionError && <p role="alert" className="form-error">{actionError}</p>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
          <button type="button" className="button" onClick={() => setResendOpen(false)} disabled={resend.isPending}>Cancel</button>
          <button type="button" className="button button--primary" onClick={() => void resendInvitation()} disabled={resend.isPending}>
            {resend.isPending ? <><LoaderCircle size={15} className="spin" /> Sending…</> : 'Confirm resend'}
          </button>
        </div>
      </section>
    </div>}

    {revokeOpen && <div role="alertdialog" aria-modal="true" aria-labelledby="revoke-title" style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(15,23,42,.52)', display: 'grid', placeItems: 'center', padding: 16 }}>
      <section style={{ width: 'min(500px,100%)', background: '#fff', borderRadius: 12, padding: 24 }}>
        <h2 id="revoke-title">Revoke conference membership?</h2>
        <p>This revokes access to <strong>{participant.registrationId}</strong> in this conference and keeps the person’s platform account and history.</p>
        <label className="field-label" htmlFor="revoke-reason">Reason (required)</label>
        <textarea id="revoke-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} rows={3} disabled={revoke.isPending} style={{ width: '100%', resize: 'vertical' }} />
        <p className="field-help">Enter at least 5 characters. The reason is recorded in the audit history.</p>
        {actionError && <p role="alert" className="form-error">{actionError}</p>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
          <button type="button" className="button" onClick={() => setRevokeOpen(false)} disabled={revoke.isPending}>Cancel</button>
          <button type="button" className="button button--primary" onClick={() => void revokeMembership()} disabled={revoke.isPending || reason.trim().length < 5}>
            {revoke.isPending ? <><LoaderCircle size={15} className="spin" /> Revoking…</> : 'Confirm revocation'}
          </button>
        </div>
      </section>
    </div>}
  </>;
}
