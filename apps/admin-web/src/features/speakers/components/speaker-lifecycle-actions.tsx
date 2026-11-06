'use client';

import { useState } from 'react';
import { AlertTriangle, Ban, CheckCircle2, Clock, Send, XCircle } from 'lucide-react';
import { useToast } from '@/components/providers/toast-provider';
import { ApiError } from '@/lib/api/client';
import { VALID_SPEAKER_TRANSITIONS, type SpeakerRecord, type SpeakerStatus } from '../api/speaker-types';
import { useResendSpeakerInvitationMutation, useTransitionSpeakerStatusMutation } from '../hooks/use-speakers';

interface SpeakerLifecycleActionsProps {
  conferenceEditionId: string;
  speaker: SpeakerRecord;
  canManageStatus: boolean;
  canResendInvitation?: boolean;
}

export function SpeakerLifecycleActions({
  conferenceEditionId,
  speaker,
  canManageStatus,
  canResendInvitation = false,
}: SpeakerLifecycleActionsProps) {
  const { notify } = useToast();
  const [targetStatus, setTargetStatus] = useState<SpeakerStatus | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendConfirmOpen, setResendConfirmOpen] = useState(false);

  const transitionMutation = useTransitionSpeakerStatusMutation(conferenceEditionId, speaker.id);
  const resendMutation = useResendSpeakerInvitationMutation(conferenceEditionId, speaker.id);

  if (!canManageStatus && !(canResendInvitation && speaker.membershipStatus === 'PENDING')) return null;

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

  const handleOpenConfirm = (status: SpeakerStatus) => {
    setTargetStatus(status);
    setReason('');
    setError(null);
  };

  const handleCloseConfirm = () => {
    setTargetStatus(null);
    setReason('');
    setError(null);
  };

  const handleConfirmTransition = async () => {
    if (!targetStatus) return;
    setError(null);

    try {
      await transitionMutation.mutateAsync({
        status: targetStatus,
        reason: reason.trim() || undefined,
      });

      notify(`Speaker status changed to ${targetStatus}.`);
      handleCloseConfirm();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Failed to transition speaker status.');
      }
    }
  };

  const handleResendInvitation = async () => {
    setResendError(null);
    try {
      await resendMutation.mutateAsync();
      notify('A new activation email was sent to the speaker.');
      setResendConfirmOpen(false);
    } catch (err) {
      setResendError(err instanceof ApiError ? err.message : 'The activation email could not be sent.');
    }
  };

  const isPending = transitionMutation.isPending;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        {canManageStatus && validTransitions.length > 0 && <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 500 }}>Lifecycle actions:</span>}
        {canManageStatus && validTransitions.map((target) => {
          const cfg = statusConfig[target];
          const Icon = cfg.icon;

          return (
            <button
              key={target}
              type="button"
              onClick={() => handleOpenConfirm(target)}
              disabled={isPending}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 12px',
                backgroundColor: cfg.bg,
                color: cfg.color,
                border: `1px solid ${cfg.color}30`,
                borderRadius: 'var(--radius-control)',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: isPending ? 'not-allowed' : 'pointer',
              }}
            >
              <Icon style={{ width: '13px', height: '13px' }} />
              {cfg.label}
            </button>
          );
        })}
        {canResendInvitation && speaker.membershipStatus === 'PENDING' && (
          <button
            type="button"
            onClick={() => { setResendError(null); setResendConfirmOpen(true); }}
            disabled={resendMutation.isPending}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 12px', border: '1px solid #bfdbfe', borderRadius: 'var(--radius-control)', background: '#eff6ff', color: '#1d4ed8', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}
          >
            <Send style={{ width: 13, height: 13 }} /> Resend activation email
          </button>
        )}
      </div>

      {resendConfirmOpen && (
        <div role="alertdialog" aria-modal="true" aria-labelledby="speaker-resend-title" style={{ position: 'fixed', inset: 0, zIndex: 61, background: 'rgba(11,25,44,.45)', display: 'grid', placeItems: 'center', padding: 16 }}>
          <section style={{ width: 'min(440px,100%)', padding: 24, borderRadius: 'var(--radius-card)', background: '#fff', boxShadow: '0 20px 25px -5px rgba(0,0,0,.15)' }}>
            <h2 id="speaker-resend-title" style={{ margin: '0 0 10px', fontSize: '1rem' }}>Resend activation email?</h2>
            <p style={{ color: '#475569', fontSize: '.875rem' }}>A new one-time activation link will be sent to {speaker.email}. Any older unused link will be revoked.</p>
            {resendError && <p role="alert" className="form-error">{resendError}</p>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="button" onClick={() => setResendConfirmOpen(false)} disabled={resendMutation.isPending}>Cancel</button>
              <button type="button" className="button button--primary" onClick={handleResendInvitation} disabled={resendMutation.isPending}>
                {resendMutation.isPending ? 'Sending…' : 'Send new link'}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Confirmation Modal */}
      {targetStatus && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(11, 25, 44, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 60,
            padding: '16px',
            backdropFilter: 'blur(2px)',
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: 'var(--radius-card)',
              width: '100%',
              maxWidth: '460px',
              padding: '24px',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              <AlertTriangle style={{ width: '22px', height: '22px', color: '#b45309' }} />
              <h3 style={{ fontSize: '1rem', fontWeight: 600, color: '#0b192c', margin: 0 }}>
                Confirm Speaker Status Change
              </h3>
            </div>

            <p style={{ fontSize: '0.85rem', color: '#475569', marginBottom: '16px', lineHeight: 1.5 }}>
              Are you sure you want to transition <strong>{speaker.displayName || speaker.name}</strong> from{' '}
              <strong>{speaker.status}</strong> to <strong>{targetStatus}</strong>?
            </p>

            {error && (
              <div
                style={{
                  padding: '10px 12px',
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fee2e2',
                  borderRadius: 'var(--radius-control)',
                  marginBottom: '14px',
                  color: '#991b1b',
                  fontSize: '0.8rem',
                }}
              >
                {error}
              </div>
            )}

            <div style={{ marginBottom: '18px' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Reason for change (Optional)
              </label>
              <textarea
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Confirmed via email, scheduling conflict, etc."
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  border: '1px solid #d8e0e9',
                  borderRadius: 'var(--radius-control)',
                  fontSize: '0.825rem',
                  fontFamily: 'inherit',
                }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={handleCloseConfirm}
                disabled={isPending}
                style={{
                  padding: '7px 14px',
                  border: '1px solid #d1d5db',
                  backgroundColor: '#ffffff',
                  borderRadius: 'var(--radius-control)',
                  fontSize: '0.85rem',
                  color: '#374151',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmTransition}
                disabled={isPending}
                style={{
                  padding: '7px 16px',
                  backgroundColor: '#0b192c',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 'var(--radius-control)',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: isPending ? 'not-allowed' : 'pointer',
                }}
              >
                {isPending ? 'Updating...' : `Confirm: ${targetStatus}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
