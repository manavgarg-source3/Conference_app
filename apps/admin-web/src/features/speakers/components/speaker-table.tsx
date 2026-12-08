'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  ArrowUpDown,
  Check,
  Copy,
  Edit2,
  Eye,
  Inbox,
  Mail,
  MoreHorizontal,
  RotateCcw,
  ShieldAlert,
  ShieldBan,
} from 'lucide-react';
import type { SpeakerRecord } from '../api/speaker-types';
import { SpeakerStatusBadge } from './speaker-status-badge';

interface SpeakerTableProps {
  speakers: SpeakerRecord[];
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  hasFilters: boolean;
  onClearFilters?: () => void;
  onRetry?: () => void;
  sortBy?: 'createdAt' | 'displayName' | 'name' | 'status';
  sortOrder?: 'asc' | 'desc';
  onSortChange?: (field: 'createdAt' | 'displayName' | 'name' | 'status') => void;
  canUpdate?: boolean;
  canInvite?: boolean;
  canRevoke?: boolean;
  onEdit?: (speaker: SpeakerRecord) => void;
  onResendInvitation?: (speaker: SpeakerRecord) => void;
  onRevokeAccount?: (speaker: SpeakerRecord) => void;
  onReactivateAccount?: (speaker: SpeakerRecord) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function InvitationPill({ status }: { status: SpeakerRecord['invitationStatus'] }) {
  if (!status) return <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Direct Account</span>;
  const palette: Record<NonNullable<typeof status>, { bg: string; fg: string; label: string }> = {
    SENT: { bg: '#e0f2fe', fg: '#0369a1', label: 'Sent' },
    ACCEPTED: { bg: '#dcfce7', fg: '#166534', label: 'Accepted' },
    PENDING: { bg: '#fef3c7', fg: '#92400e', label: 'Pending' },
    FAILED: { bg: '#fee2e2', fg: '#b91c1c', label: 'Failed' },
    EXPIRED: { bg: '#f1f5f9', fg: '#475569', label: 'Expired' },
    REVOKED: { bg: '#fee2e2', fg: '#991b1b', label: 'Revoked' },
  };
  const s = palette[status];
  return (
    <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 600, backgroundColor: s.bg, color: s.fg }}>
      {s.label}
    </span>
  );
}

function AccountPill({ status }: { status: SpeakerRecord['accountStatus'] }) {
  const palette: Record<SpeakerRecord['accountStatus'], { bg: string; fg: string }> = {
    ACTIVE: { bg: '#dcfce7', fg: '#166534' },
    PENDING: { bg: '#fef3c7', fg: '#92400e' },
    SUSPENDED: { bg: '#fee2e2', fg: '#b91c1c' },
    LOCKED: { bg: '#fee2e2', fg: '#991b1b' },
  };
  const s = palette[status] ?? { bg: '#f1f5f9', fg: '#475569' };
  return (
    <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 600, backgroundColor: s.bg, color: s.fg }}>
      {status}
    </span>
  );
}

export function SpeakerTable({
  speakers,
  isLoading,
  isError,
  errorMessage,
  hasFilters,
  onClearFilters,
  onRetry,
  sortBy,
  sortOrder,
  onSortChange,
  canUpdate = false,
  canInvite = false,
  canRevoke = false,
  onEdit,
  onResendInvitation,
  onRevokeAccount,
  onReactivateAccount,
}: SpeakerTableProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleCopyId = async (regId: string) => {
    try {
      await navigator.clipboard.writeText(regId);
      setCopiedId(regId);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore
    }
  };

  if (isLoading) {
    return (
      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }} aria-busy="true" aria-label="Loading speakers">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} style={{ height: '52px', borderRadius: '8px', backgroundColor: '#f1f5f9', opacity: 1 - idx * 0.1 }} />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: '240px', textAlign: 'center', padding: '24px', gap: '12px' }}>
        <div style={{ width: '44px', height: '44px', borderRadius: '50%', backgroundColor: '#fee2e2', color: '#dc2626', display: 'grid', placeItems: 'center' }}>
          <ShieldAlert size={22} />
        </div>
        <div>
          <strong style={{ display: 'block', color: '#111827', fontSize: '0.95rem' }}>Failed to load speakers</strong>
          <p style={{ margin: '4px 0 0', color: '#6b7280', fontSize: '0.82rem' }}>
            {errorMessage || 'An error occurred while loading speakers.'}
          </p>
        </div>
        {onRetry && (
          <button type="button" onClick={onRetry} className="button">Try Again</button>
        )}
      </div>
    );
  }

  if (speakers.length === 0) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: '240px', textAlign: 'center', padding: '24px', gap: '10px', color: '#6b7280' }}>
        <Inbox size={32} style={{ color: '#94a3b8' }} />
        <div>
          <strong style={{ display: 'block', color: '#0f172a', fontSize: '0.95rem' }}>
            {hasFilters ? 'No matching speakers found' : 'No speakers added yet'}
          </strong>
          <p style={{ margin: '4px 0 0', fontSize: '0.82rem' }}>
            {hasFilters ? 'Try clearing filters or broadening your search.' : 'Click "Invite Speaker" to onboard your first conference speaker.'}
          </p>
        </div>
        {hasFilters && onClearFilters && (
          <button type="button" className="button" onClick={onClearFilters}>Clear Filters</button>
        )}
      </div>
    );
  }

  const sortIcon = (field: 'createdAt' | 'displayName' | 'name' | 'status') => (
    <ArrowUpDown
      size={13}
      style={{
        opacity: sortBy === field ? 1 : 0.4,
        color: sortBy === field ? 'var(--color-brand-700)' : 'currentColor',
        transform: sortBy === field && sortOrder === 'asc' ? 'rotate(180deg)' : undefined,
      }}
    />
  );

  return (
    <div ref={containerRef} style={{ width: '100%', overflowX: 'auto', position: 'relative' }}>
      <table style={{ width: '100%', minWidth: '1160px', borderCollapse: 'separate', borderSpacing: 0, fontSize: '0.83rem' }}>
        <thead>
          <tr style={{ backgroundColor: '#f8fafc', color: '#475569', textAlign: 'left' }}>
            <th
              style={{
                position: 'sticky',
                left: 0,
                zIndex: 3,
                backgroundColor: '#f8fafc',
                padding: '12px 16px',
                fontWeight: 600,
                borderBottom: '1px solid #e2e8f0',
                minWidth: '220px',
                boxShadow: '2px 0 6px -4px rgba(15, 23, 42, 0.12)',
              }}
            >
              <button
                type="button"
                onClick={() => onSortChange?.('name')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', padding: 0, font: 'inherit', fontWeight: 600, color: 'inherit', cursor: 'pointer' }}
              >
                Speaker {sortIcon('name')}
              </button>
            </th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>Speaker ID</th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0' }}>Email</th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0' }}>Organization</th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0' }}>Designation</th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>Type</th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>Sessions</th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>Invitation</th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>Account</th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>
              <button
                type="button"
                onClick={() => onSortChange?.('status')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', padding: 0, font: 'inherit', fontWeight: 600, color: 'inherit', cursor: 'pointer' }}
              >
                Participation {sortIcon('status')}
              </button>
            </th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>
              <button
                type="button"
                onClick={() => onSortChange?.('createdAt')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', padding: 0, font: 'inherit', fontWeight: 600, color: 'inherit', cursor: 'pointer' }}
              >
                Added {sortIcon('createdAt')}
              </button>
            </th>
            <th
              style={{
                position: 'sticky',
                right: 0,
                zIndex: 3,
                backgroundColor: '#f8fafc',
                padding: '12px 16px',
                fontWeight: 600,
                borderBottom: '1px solid #e2e8f0',
                textAlign: 'right',
                boxShadow: '-2px 0 6px -4px rgba(15, 23, 42, 0.12)',
              }}
            >
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {speakers.map((s) => {
            const isRevoked = s.accountStatus === 'SUSPENDED' || s.membershipStatus === 'SUSPENDED';
            const canResend = canInvite && s.activationStatus === 'PENDING' && s.accountStatus === 'PENDING' && !isRevoked;
            const addedDate = new Date(s.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

            return (
              <tr key={s.id} style={{ backgroundColor: '#ffffff' }}>
                <td
                  style={{
                    position: 'sticky',
                    left: 0,
                    zIndex: 2,
                    backgroundColor: '#ffffff',
                    padding: '12px 16px',
                    borderBottom: '1px solid #f1f5f9',
                    boxShadow: '2px 0 6px -4px rgba(15, 23, 42, 0.1)',
                  }}
                >
                  <Link href={`/dashboard/speakers/${s.id}`} style={{ display: 'flex', alignItems: 'center', gap: '10px', textDecoration: 'none', color: '#0f172a' }}>
                    {s.photoUrl ? (
                      <img src={s.photoUrl} alt={s.name} style={{ width: '32px', height: '32px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0 }} />
                    ) : (
                      <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: '#eef2ff', color: '#3730a3', display: 'grid', placeItems: 'center', fontSize: '0.75rem', fontWeight: 700, flexShrink: 0 }}>
                        {getInitials(s.displayName || s.name)}
                      </div>
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '165px' }}>
                        {s.displayName || s.name}
                      </div>
                      {s.displayName && s.displayName !== s.name && (
                        <div style={{ fontSize: '0.73rem', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '165px' }}>
                          {s.name}
                        </div>
                      )}
                    </div>
                  </Link>
                </td>

                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', whiteSpace: 'nowrap' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <code style={{ backgroundColor: '#f1f5f9', padding: '2px 7px', borderRadius: '5px', fontFamily: 'monospace', color: '#1e293b', fontWeight: 600 }}>
                      {s.registrationId}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopyId(s.registrationId)}
                      aria-label={`Copy ${s.registrationId}`}
                      style={{ border: 'none', background: 'none', padding: '2px', cursor: 'pointer', color: '#94a3b8' }}
                    >
                      {copiedId === s.registrationId ? <Check size={13} style={{ color: '#059669' }} /> : <Copy size={13} />}
                    </button>
                  </div>
                </td>

                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', color: '#334155', maxWidth: '210px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {s.email}
                </td>
                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', color: '#334155', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {s.affiliation || <span style={{ color: '#cbd5e1' }}>—</span>}
                </td>
                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', color: '#475569', maxWidth: '170px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {s.designation || <span style={{ color: '#cbd5e1' }}>—</span>}
                </td>
                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', whiteSpace: 'nowrap' }}>
                  {s.speakerType ? (
                    <span style={{ fontSize: '0.73rem', fontWeight: 600, padding: '2px 8px', borderRadius: '999px', backgroundColor: '#eef2ff', color: '#4338ca' }}>
                      {s.speakerType}
                    </span>
                  ) : (
                    <span style={{ color: '#cbd5e1' }}>—</span>
                  )}
                </td>
                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', whiteSpace: 'nowrap', fontWeight: 600, color: '#0f172a' }}>
                  {s.assignedSessionsCount}
                </td>
                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', whiteSpace: 'nowrap' }}>
                  <InvitationPill status={s.invitationStatus} />
                </td>
                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', whiteSpace: 'nowrap' }}>
                  <AccountPill status={s.accountStatus} />
                </td>
                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', whiteSpace: 'nowrap' }}>
                  <SpeakerStatusBadge status={s.status} />
                </td>
                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', color: '#64748b', whiteSpace: 'nowrap' }}>
                  {addedDate}
                </td>

                <td
                  style={{
                    position: 'sticky',
                    right: 0,
                    zIndex: openMenuId === s.id ? 15 : 2,
                    backgroundColor: '#ffffff',
                    padding: '10px 16px',
                    borderBottom: '1px solid #f1f5f9',
                    textAlign: 'right',
                    whiteSpace: 'nowrap',
                    boxShadow: '-2px 0 6px -4px rgba(15, 23, 42, 0.1)',
                  }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', position: 'relative' }}>
                    <Link
                      href={`/dashboard/speakers/${s.id}`}
                      aria-label={`View ${s.name}`}
                      className="button"
                      style={{ padding: '5px 9px', fontSize: '0.76rem', gap: '4px', textDecoration: 'none' }}
                    >
                      <Eye size={13} /> View
                    </Link>

                    {(canUpdate || canResend || canRevoke) && (
                      <button
                        type="button"
                        aria-label={`More actions for ${s.name}`}
                        onClick={() => setOpenMenuId((prev) => (prev === s.id ? null : s.id))}
                        className="button"
                        style={{ padding: '5px 7px' }}
                      >
                        <MoreHorizontal size={15} />
                      </button>
                    )}

                    {openMenuId === s.id && (
                      <div
                        role="menu"
                        style={{
                          position: 'absolute',
                          top: 'calc(100% + 4px)',
                          right: 0,
                          width: '190px',
                          backgroundColor: '#ffffff',
                          border: '1px solid #e2e8f0',
                          borderRadius: '10px',
                          boxShadow: '0 12px 24px -6px rgba(15, 23, 42, 0.18)',
                          padding: '6px',
                          zIndex: 30,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '2px',
                          textAlign: 'left',
                        }}
                      >
                        {canUpdate && onEdit && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuId(null);
                              onEdit(s);
                            }}
                            style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 10px', border: 'none', background: 'none', borderRadius: '6px', fontSize: '0.8rem', color: '#0f172a', cursor: 'pointer', width: '100%' }}
                          >
                            <Edit2 size={14} /> Edit Profile
                          </button>
                        )}
                        {canResend && onResendInvitation && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuId(null);
                              onResendInvitation(s);
                            }}
                            style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 10px', border: 'none', background: 'none', borderRadius: '6px', fontSize: '0.8rem', color: '#0f172a', cursor: 'pointer', width: '100%' }}
                          >
                            <Mail size={14} /> Resend Invitation
                          </button>
                        )}
                        {canRevoke && !isRevoked && onRevokeAccount && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuId(null);
                              onRevokeAccount(s);
                            }}
                            style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 10px', border: 'none', background: 'none', borderRadius: '6px', fontSize: '0.8rem', color: '#dc2626', cursor: 'pointer', width: '100%' }}
                          >
                            <ShieldBan size={14} /> Revoke Account
                          </button>
                        )}
                        {canRevoke && isRevoked && onReactivateAccount && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuId(null);
                              onReactivateAccount(s);
                            }}
                            style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 10px', border: 'none', background: 'none', borderRadius: '6px', fontSize: '0.8rem', color: '#059669', cursor: 'pointer', width: '100%' }}
                          >
                            <RotateCcw size={14} /> Reactivate Account
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
