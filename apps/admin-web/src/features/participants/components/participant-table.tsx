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
import type { ParticipantDirectoryRecord } from '../api/participant-types';
import {
  AccountStatusBadge,
  MembershipStatusBadge,
  PassTypeBadge,
} from './participant-status-badge';

interface ParticipantTableProps {
  participants: ParticipantDirectoryRecord[];
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  hasFilters: boolean;
  onClearFilters?: () => void;
  onRetry?: () => void;
  sortBy?: 'createdAt' | 'name' | 'registrationId';
  sortOrder?: 'asc' | 'desc';
  onSortChange?: (field: 'createdAt' | 'name' | 'registrationId') => void;
  canUpdate?: boolean;
  canInvite?: boolean;
  canRevoke?: boolean;
  onEdit?: (participant: ParticipantDirectoryRecord) => void;
  onResendInvitation?: (participant: ParticipantDirectoryRecord) => void;
  onRevokeAccount?: (participant: ParticipantDirectoryRecord) => void;
  onReactivateAccount?: (participant: ParticipantDirectoryRecord) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function InvitationStatusPill({ status }: { status: ParticipantDirectoryRecord['invitationStatus'] }) {
  if (!status) {
    return <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Direct Account</span>;
  }
  const palette: Record<NonNullable<typeof status>, { bg: string; fg: string; label: string }> = {
    SENT: { bg: '#e0f2fe', fg: '#0369a1', label: 'Sent' },
    ACCEPTED: { bg: '#dcfce7', fg: '#166534', label: 'Accepted' },
    PENDING: { bg: '#fef3c7', fg: '#92400e', label: 'Pending' },
    FAILED: { bg: '#fee2e2', fg: '#b91c1c', label: 'Failed' },
    EXPIRED: { bg: '#f1f5f9', fg: '#475569', label: 'Expired' },
    REVOKED: { bg: '#fee2e2', fg: '#991b1b', label: 'Revoked' },
  };
  const style = palette[status];
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '2px 8px',
        borderRadius: '999px',
        fontSize: '0.72rem',
        fontWeight: 600,
        backgroundColor: style.bg,
        color: style.fg,
      }}
    >
      {style.label}
    </span>
  );
}

export function ParticipantTable({
  participants,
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
}: ParticipantTableProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCopyRegId = async (regId: string) => {
    try {
      await navigator.clipboard.writeText(regId);
      setCopiedId(regId);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  if (isLoading) {
    return (
      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }} aria-busy="true" aria-label="Loading participants">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            style={{
              height: '52px',
              borderRadius: '8px',
              backgroundColor: '#f1f5f9',
              opacity: 1 - idx * 0.1,
            }}
          />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div
        style={{
          display: 'grid',
          placeItems: 'center',
          minHeight: '240px',
          textAlign: 'center',
          padding: '24px',
          gap: '12px',
        }}
      >
        <div
          style={{
            width: '44px',
            height: '44px',
            borderRadius: '50%',
            backgroundColor: '#fee2e2',
            color: '#dc2626',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <ShieldAlert size={22} />
        </div>
        <div>
          <strong style={{ display: 'block', color: '#111827', fontSize: '0.95rem' }}>
            Failed to load participants
          </strong>
          <p style={{ margin: '4px 0 0', color: '#6b7280', fontSize: '0.82rem' }}>
            {errorMessage || 'A network error or permission issue occurred while requesting participant records.'}
          </p>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="button"
            style={{
              backgroundColor: '#ffffff',
              border: '1px solid #d1d5db',
              padding: '6px 14px',
              borderRadius: '6px',
              fontSize: '0.8rem',
            }}
          >
            Try Again
          </button>
        )}
      </div>
    );
  }

  if (participants.length === 0) {
    return (
      <div
        style={{
          display: 'grid',
          placeItems: 'center',
          minHeight: '240px',
          textAlign: 'center',
          padding: '24px',
          gap: '10px',
          color: '#6b7280',
        }}
      >
        <Inbox size={32} style={{ color: '#94a3b8' }} />
        <div>
          <strong style={{ display: 'block', color: '#0f172a', fontSize: '0.95rem' }}>
            {hasFilters ? 'No matching participants found' : 'No participants registered yet'}
          </strong>
          <p style={{ margin: '4px 0 0', fontSize: '0.82rem' }}>
            {hasFilters
              ? 'Try adjusting your search query or clearing active filters.'
              : 'Add your first participant or import a CSV batch to get started.'}
          </p>
        </div>
        {hasFilters && onClearFilters && (
          <button type="button" className="button" onClick={onClearFilters}>
            Clear Filters
          </button>
        )}
      </div>
    );
  }

  const sortIcon = (field: 'createdAt' | 'name' | 'registrationId') => (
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
    <div ref={menuContainerRef} style={{ width: '100%', overflowX: 'auto', position: 'relative' }}>
      <table
        style={{
          width: '100%',
          minWidth: '1120px',
          borderCollapse: 'separate',
          borderSpacing: 0,
          fontSize: '0.83rem',
        }}
      >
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
                Participant {sortIcon('name')}
              </button>
            </th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>
              <button
                type="button"
                onClick={() => onSortChange?.('registrationId')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', padding: 0, font: 'inherit', fontWeight: 600, color: 'inherit', cursor: 'pointer' }}
              >
                Registration ID {sortIcon('registrationId')}
              </button>
            </th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0' }}>Email</th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>Phone</th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0' }}>Organization</th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>Category</th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>Pass Type</th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>Reg. Status</th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>Account</th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>Invitation</th>
            <th style={{ padding: '12px 14px', fontWeight: 600, borderBottom: '1px solid #e2e8f0', whiteSpace: 'nowrap' }}>
              <button
                type="button"
                onClick={() => onSortChange?.('createdAt')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', padding: 0, font: 'inherit', fontWeight: 600, color: 'inherit', cursor: 'pointer' }}
              >
                Registered {sortIcon('createdAt')}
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
          {participants.map((p) => {
            const isRevoked = p.membershipStatus === 'SUSPENDED' || p.accountStatus === 'SUSPENDED';
            const canResend = canInvite && p.activationStatus === 'PENDING' && p.accountStatus === 'PENDING' && p.membershipStatus !== 'CANCELLED' && !isRevoked;
            const registeredDate = new Date(p.createdAt).toLocaleDateString('en-GB', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            });

            return (
              <tr
                key={p.membershipId}
                style={{
                  backgroundColor: '#ffffff',
                  transition: 'background-color 120ms ease',
                }}
              >
                {/* Sticky Participant Column */}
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
                  <Link
                    href={`/dashboard/participants/${p.membershipId}`}
                    style={{ display: 'flex', alignItems: 'center', gap: '10px', textDecoration: 'none', color: '#0f172a' }}
                  >
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '8px',
                        backgroundColor: '#eef2ff',
                        color: '#3730a3',
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        flexShrink: 0,
                      }}
                    >
                      {getInitials(p.name)}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '165px' }}>
                        {p.name}
                      </div>
                      {p.designation && (
                        <div style={{ fontSize: '0.74rem', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '165px' }}>
                          {p.designation}
                        </div>
                      )}
                    </div>
                  </Link>
                </td>

                {/* Registration ID */}
                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', whiteSpace: 'nowrap' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <code style={{ backgroundColor: '#f1f5f9', padding: '2px 7px', borderRadius: '5px', fontFamily: 'monospace', color: '#1e293b', fontWeight: 600 }}>
                      {p.registrationId}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopyRegId(p.registrationId)}
                      aria-label={`Copy ${p.registrationId}`}
                      style={{ border: 'none', background: 'none', padding: '2px', cursor: 'pointer', color: '#94a3b8' }}
                    >
                      {copiedId === p.registrationId ? <Check size={13} style={{ color: '#059669' }} /> : <Copy size={13} />}
                    </button>
                  </div>
                </td>

                {/* Email */}
                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', color: '#334155', maxWidth: '220px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {p.email}
                </td>

                {/* Phone */}
                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', color: '#475569', whiteSpace: 'nowrap' }}>
                  {p.phone || <span style={{ color: '#cbd5e1' }}>—</span>}
                </td>

                {/* Organization */}
                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', color: '#334155', maxWidth: '190px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {p.affiliation || <span style={{ color: '#cbd5e1' }}>—</span>}
                </td>

                {/* Category */}
                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', whiteSpace: 'nowrap' }}>
                  {p.participantCategory ? (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '2px 9px',
                        borderRadius: '999px',
                        fontSize: '0.74rem',
                        fontWeight: 600,
                        backgroundColor: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        color: '#1e293b',
                      }}
                    >
                      <span
                        style={{
                          width: '7px',
                          height: '7px',
                          borderRadius: '50%',
                          backgroundColor: p.categoryColor || '#475569',
                        }}
                      />
                      {p.participantCategory}
                    </span>
                  ) : (
                    <span style={{ color: '#cbd5e1' }}>—</span>
                  )}
                </td>

                {/* Pass Type */}
                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', whiteSpace: 'nowrap' }}>
                  <PassTypeBadge passType={p.passType} />
                </td>

                {/* Registration Status */}
                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', whiteSpace: 'nowrap' }}>
                  <MembershipStatusBadge status={p.membershipStatus} />
                </td>

                {/* Account Status */}
                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', whiteSpace: 'nowrap' }}>
                  <AccountStatusBadge status={p.accountStatus} />
                </td>

                {/* Invitation Status */}
                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', whiteSpace: 'nowrap' }}>
                  <InvitationStatusPill status={p.invitationStatus} />
                </td>

                {/* Registered Date */}
                <td style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', color: '#64748b', whiteSpace: 'nowrap' }}>
                  {registeredDate}
                </td>

                {/* Sticky Actions Column */}
                <td
                  style={{
                    position: 'sticky',
                    right: 0,
                    zIndex: openMenuId === p.membershipId ? 15 : 2,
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
                      href={`/dashboard/participants/${p.membershipId}`}
                      aria-label={`View ${p.name}`}
                      className="button"
                      style={{ padding: '5px 9px', fontSize: '0.76rem', gap: '4px', textDecoration: 'none' }}
                    >
                      <Eye size={13} /> View
                    </Link>

                    {(canUpdate || canResend || canRevoke) && (
                      <button
                        type="button"
                        aria-label={`More actions for ${p.name}`}
                        aria-expanded={openMenuId === p.membershipId}
                        onClick={() => setOpenMenuId((prev) => (prev === p.membershipId ? null : p.membershipId))}
                        className="button"
                        style={{ padding: '5px 7px' }}
                      >
                        <MoreHorizontal size={15} />
                      </button>
                    )}

                    {openMenuId === p.membershipId && (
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
                              onEdit(p);
                            }}
                            style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 10px', border: 'none', background: 'none', borderRadius: '6px', fontSize: '0.8rem', color: '#0f172a', cursor: 'pointer', width: '100%' }}
                          >
                            <Edit2 size={14} /> Edit Participant
                          </button>
                        )}
                        {canResend && onResendInvitation && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuId(null);
                              onResendInvitation(p);
                            }}
                            style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 10px', border: 'none', background: 'none', borderRadius: '6px', fontSize: '0.8rem', color: '#0f172a', cursor: 'pointer', width: '100%' }}
                          >
                            <Mail size={14} /> Resend Invitation
                          </button>
                        )}
                        {canRevoke && !isRevoked && p.membershipStatus !== 'CANCELLED' && onRevokeAccount && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenMenuId(null);
                              onRevokeAccount(p);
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
                              onReactivateAccount(p);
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
