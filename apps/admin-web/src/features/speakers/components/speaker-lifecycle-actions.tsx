'use client';

import { useState } from 'react';
import { AlertTriangle, Ban, CheckCircle2, Clock, LoaderCircle, RotateCcw, Send, ShieldBan, XCircle } from 'lucide-react';
import { useToast } from '@/components/providers/toast-provider';
import { ApiError } from '@/lib/api/client';
import { VALID_SPEAKER_TRANSITIONS, type SpeakerRecord, type SpeakerStatus } from '../api/speaker-types';
import {
  useReactivateSpeakerAccountMutation,
  useResendSpeakerInvitationMutation,
  useRevokeSpeakerAccountMutation,
  useTransitionSpeakerStatusMutation,
} from '../hooks/use-speakers';

interface SpeakerLifecycleActionsProps {
  conferenceEditionId: string;
  speaker: SpeakerRecord;
  canManageStatus: boolean;
  canResendInvitation?: boolean;
  canRevokeAccount?: boolean;
}

export function SpeakerLifecycleActions({
  conferenceEditionId,
  speaker,
  canManageStatus,
  canResendInvitation = false,
  canRevokeAccount = false,
}: SpeakerLifecycleActionsProps) {
  const { notify } = useToast();
  const [targetStatus, setTargetStatus] = useState<SpeakerStatus | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendConfirmOpen, setResendConfirmOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [reactivateOpen, setReactivateOpen] = useState(false);
  const [accountReason, setAccountReason] = useState('');
  const [accountError, setAccountError] = useState<string | null>(null);

  const transitionMutation = useTransitionSpeakerStatusMutation(conferenceEditionId, speaker.id);
  const resendMutation = useResendSpeakerInvitationMutation(conferenceEditionId, speaker.id);
  const revokeMutation = useRevokeSpeakerAccountMutation(conferenceEditionId, speaker.id);
  const reactivateMutation = useReactivateSpeakerAccountMutation(conferenceEditionId, speaker.id);

  const isRevoked = speaker.accountStatus === 'SUSPENDED' || speaker.membershipStatus === 'SUSPENDED';
  const showResend = canResendInvitation && speaker.membershipStatus === 'PENDING' && speaker.accountStatus === 'PENDING' && !isRevoked;
  const showRevoke = (canRevokeAccount || canManageStatus) && !isRevoked;
  const showReactivate = (canRevokeAccount || canManageStatus) && isRevoked;

  if (!canManageStatus && !showResend && !showRevoke && !showReactivate) return null;

  const validTransitions = VALID_SPEAKER_TRANSITIONS[speaker.status] || [];

  const statusConfig: Record<
    SpeakerStatus,
    { label: string; icon: React.ComponentType<{ style?: React.CSSProperties }>; color: string; bg: string }
  > = {
    DRAFT: { label: 'Revert to Draft', icon: Clock, color: '#475569', bg: '#f1f5f9' },
    INVITED: { label: 'Send / Mark Invited', icon: Send, color: '#1d4ed8', bg: '#eff6ff' },
    CONFIRMED: { label: 'Confirm Speaker', icon: CheckCircle2, color: '#047857', bg: '#ecfdf5' },
    DECLINED: { label: 'Mark Declined', icon: XCircle, color: '#be123c', bg: '#fff1f2' },
    WITHDRAWN: { label: 'Withdraw Speaker', icon: Ban, color: '#b45309', bg: '#fffbeb' },
  };

  const handleConfirmTransition = async () => {
    if (!targetStatus) return;
    setError(null);
    try {
      await transitionMutation.mutateAsync({
        status: targetStatus,
        reason: reason.trim() || undefined,
      });
      notify(`Speaker status updated to ${targetStatus}.`);
      setTargetStatus(null);
      setReason('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update speaker status.');
    }
  };

  const handleConfirmResend = async () => {
    setResendError(null);
    try {
      await resendMutation.mutateAsync();
      notify('Speaker activation email sent.');
      setResendConfirmOpen(false);
    } catch (err) {
      setResendError(err instanceof ApiError ? err.message : 'Failed to resend speaker invitation.');
    }
  };

  const handleConfirmRevoke = async () => {
    setAccountError(null);
    try {
      await revokeMutation.mutateAsync(accountReason.trim());
      notify('Speaker account access revoked. Profile and session assignments preserved.');
      setRevokeOpen(false);
      setAccountReason('');
    } catch (err) {
      setAccountError(err instanceof ApiError ? err.message : 'Failed to revoke speaker account.');
    }
  };

  const handleConfirmReactivate = async () => {
    setAccountError(null);
    try {
      await reactivateMutation.mutateAsync(accountReason.trim() || undefined);
      notify('Speaker account reactivated.');
      setReactivateOpen(false);
      setAccountReason('');
    } catch (err) {
      setAccountError(err instanceof ApiError ? err.message : 'Failed to reactivate speaker account.');
    }
  };

  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
        {canManageStatus && validTransitions.map((nextStatus) => {
          const cfg = statusConfig[nextStatus];
          const Icon = cfg.icon;
          return (
            <button
              key={nextStatus}
              type="button"
              className="button"
              onClick={() => {
                setTargetStatus(nextStatus);
                setReason('');
                setError(null);
              }}
              style={{
                backgroundColor: cfg.bg,
                color: cfg.color,
                borderColor: 'transparent',
                fontSize: '0.8rem',
                padding: '6px 12px',
                gap: '6px',
              }}
            >
              <Icon style={{ width: '14px', height: '14px' }} />
              {cfg.label}
            </button>
          );
        })}

        {showResend && (
          <button
            type="button"
            className="button"
            onClick={() => {
              setResendError(null);
              setResendConfirmOpen(true);
            }}
            style={{ fontSize: '0.8rem', padding: '6px 12px', gap: '6px' }}
          >
            <Send style={{ width: '14px', height: '14px' }} />
            Resend Invitation
          </button>
        )}

        {showRevoke && (
          <button
            type="button"
            className="button"
            onClick={() => {
              setAccountError(null);
              setAccountReason('');
              setRevokeOpen(true);
            }}
            style={{
              fontSize: '0.8rem',
              padding: '6px 12px',
              gap: '6px',
              color: '#dc2626',
              borderColor: '#fecaca',
              backgroundColor: '#fef2f2',
            }}
          >
            <ShieldBan style={{ width: '14px', height: '14px' }} />
            Revoke Account
          </button>
        )}

        {showReactivate && (
          <button
            type="button"
            className="button"
            onClick={() => {
              setAccountError(null);
              setAccountReason('');
              setReactivateOpen(true);
            }}
            style={{
              fontSize: '0.8rem',
              padding: '6px 12px',
              gap: '6px',
              color: '#059669',
              borderColor: '#a7f3d0',
              backgroundColor: '#ecfdf5',
            }}
          >
            <RotateCcw style={{ width: '14px', height: '14px' }} />
            Reactivate Account
          </button>
        )}
      </div>

      {/* Status Transition Modal */}
      {targetStatus && (
        <div role="dialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(15,23,42,.52)', display: 'grid', placeItems: 'center', padding: 16 }}>
          <section style={{ width: 'min(460px,100%)', background: '#fff', borderRadius: 12, padding: 24 }}>
            <h3 style={{ marginTop: 0 }}>Confirm Status Change</h3>
            <p style={{ fontSize: '0.86rem', color: '#475569' }}>
              Change participation status from <strong>{speaker.status}</strong> to <strong>{targetStatus}</strong>?
            </p>
            <label className="field-label" htmlFor="spk-status-reason">Reason (optional)</label>
            <textarea
              id="spk-status-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
            />
            {error && <p role="alert" className="form-error">{error}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button type="button" className="button" onClick={() => setTargetStatus(null)} disabled={transitionMutation.isPending}>Cancel</button>
              <button type="button" className="button button--primary" onClick={() => void handleConfirmTransition()} disabled={transitionMutation.isPending}>
                {transitionMutation.isPending ? 'Updating…' : 'Confirm'}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Resend Invitation Modal */}
      {resendConfirmOpen && (
        <div role="alertdialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(15,23,42,.52)', display: 'grid', placeItems: 'center', padding: 16 }}>
          <section style={{ width: 'min(460px,100%)', background: '#fff', borderRadius: 12, padding: 24 }}>
            <h3 style={{ marginTop: 0 }}>Resend Speaker Activation Invitation?</h3>
            <p style={{ fontSize: '0.86rem', color: '#475569' }}>
              This issues a new single-use activation link for <strong>{speaker.email}</strong> and invalidates any earlier unused link.
            </p>
            {resendError && <p role="alert" className="form-error">{resendError}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button type="button" className="button" onClick={() => setResendConfirmOpen(false)} disabled={resendMutation.isPending}>Cancel</button>
              <button type="button" className="button button--primary" onClick={() => void handleConfirmResend()} disabled={resendMutation.isPending}>
                {resendMutation.isPending ? 'Sending…' : 'Confirm Resend'}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Revoke Account Modal */}
      {revokeOpen && (
        <div role="alertdialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(15,23,42,.52)', display: 'grid', placeItems: 'center', padding: 16 }}>
          <section style={{ width: 'min(520px,100%)', background: '#fff', borderRadius: 12, padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#dc2626', marginBottom: '8px' }}>
              <AlertTriangle size={20} />
              <h3 style={{ margin: 0 }}>Revoke Speaker Login Account?</h3>
            </div>
            <p style={{ fontSize: '0.86rem', color: '#334155', lineHeight: 1.5 }}>
              Revoking account access for <strong>{speaker.name}</strong> ({speaker.registrationId}) will:
            </p>
            <ul style={{ fontSize: '0.83rem', color: '#475569', paddingLeft: '20px', margin: '8px 0 14px', lineHeight: 1.5 }}>
              <li>Immediately disable login access and invalidate all active sessions.</li>
              <li>Revoke any pending invitation links.</li>
              <li><strong>Preserve</strong> their speaker profile and all assigned conference sessions.</li>
            </ul>
            <label className="field-label" htmlFor="spk-revoke-reason">Reason for revocation *</label>
            <textarea
              id="spk-revoke-reason"
              value={accountReason}
              onChange={(e) => setAccountReason(e.target.value)}
              rows={3}
              placeholder="Minimum 5 characters…"
              disabled={revokeMutation.isPending}
              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
            />
            {accountError && <p role="alert" className="form-error">{accountError}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button type="button" className="button" onClick={() => setRevokeOpen(false)} disabled={revokeMutation.isPending}>Cancel</button>
              <button
                type="button"
                className="button"
                onClick={() => void handleConfirmRevoke()}
                disabled={revokeMutation.isPending || accountReason.trim().length < 5}
                style={{ backgroundColor: '#dc2626', color: '#ffffff', borderColor: '#dc2626' }}
              >
                {revokeMutation.isPending ? <><LoaderCircle size={14} className="spin" /> Revoking…</> : 'Confirm Account Revocation'}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Reactivate Account Modal */}
      {reactivateOpen && (
        <div role="alertdialog" aria-modal="true" style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(15,23,42,.52)', display: 'grid', placeItems: 'center', padding: 16 }}>
          <section style={{ width: 'min(480px,100%)', background: '#fff', borderRadius: 12, padding: 24 }}>
            <h3 style={{ marginTop: 0 }}>Reactivate Speaker Account?</h3>
            <p style={{ fontSize: '0.86rem', color: '#475569' }}>
              Restore login access for <strong>{speaker.name}</strong> ({speaker.registrationId}).
            </p>
            <label className="field-label" htmlFor="spk-reactivate-reason">Note (optional)</label>
            <input
              id="spk-reactivate-reason"
              value={accountReason}
              onChange={(e) => setAccountReason(e.target.value)}
              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
            />
            {accountError && <p role="alert" className="form-error">{accountError}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button type="button" className="button" onClick={() => setReactivateOpen(false)} disabled={reactivateMutation.isPending}>Cancel</button>
              <button type="button" className="button button--primary" onClick={() => void handleConfirmReactivate()} disabled={reactivateMutation.isPending}>
                {reactivateMutation.isPending ? 'Reactivating…' : 'Reactivate Account'}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
