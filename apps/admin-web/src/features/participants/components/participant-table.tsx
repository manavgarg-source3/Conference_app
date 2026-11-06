'use client';

import Link from 'next/link';
import { ArrowUpDown, Eye, Inbox, LoaderCircle, ShieldAlert } from 'lucide-react';
import type { ParticipantDirectoryRecord } from '../api/participant-types';
import {
  AccountStatusBadge,
  ActivationStatusBadge,
  MembershipStatusBadge,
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
}: ParticipantTableProps) {
  if (isLoading) {
    return (
      <div
        style={{
          display: 'grid',
          placeItems: 'center',
          minHeight: '260px',
          color: '#6b7280',
          gap: '12px',
        }}
      >
        <LoaderCircle className="spin" size={28} style={{ color: 'var(--color-brand-700)' }} />
        <span style={{ fontSize: '0.85rem' }}>Loading participants…</span>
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
    if (hasFilters) {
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
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              backgroundColor: '#f3f4f6',
              display: 'grid',
              placeItems: 'center',
              color: '#9ca3af',
            }}
          >
            <Inbox size={22} />
          </div>
          <div>
            <strong style={{ display: 'block', color: '#374151', fontSize: '0.95rem' }}>
              No matching participants found
            </strong>
            <p style={{ margin: '4px 0 0', fontSize: '0.82rem' }}>
              No records match your active search or filter criteria. Try adjusting your query.
            </p>
          </div>
          {onClearFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              style={{
                marginTop: '4px',
                padding: '6px 12px',
                borderRadius: '6px',
                border: '1px solid #d1d5db',
                backgroundColor: '#ffffff',
                fontSize: '0.8rem',
                cursor: 'pointer',
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      );
    }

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
        <div
          style={{
            width: '42px',
            height: '42px',
            borderRadius: '12px',
            backgroundColor: '#f3f4f6',
            display: 'grid',
            placeItems: 'center',
            color: '#9ca3af',
          }}
        >
          <Inbox size={22} />
        </div>
        <div>
          <strong style={{ display: 'block', color: '#374151', fontSize: '0.95rem' }}>
            No participants registered
          </strong>
          <p style={{ margin: '4px 0 0', fontSize: '0.82rem' }}>
            There are currently no participants registered in this conference edition.
          </p>
        </div>
      </div>
    );
  }

  const renderSortIndicator = (field: 'createdAt' | 'name' | 'registrationId') => {
    if (sortBy !== field) {
      return <ArrowUpDown size={12} style={{ color: '#9ca3af', marginLeft: '4px' }} />;
    }
    return (
      <span style={{ marginLeft: '4px', color: 'var(--color-brand-700)', fontWeight: 700 }}>
        {sortOrder === 'asc' ? '↑' : '↓'}
      </span>
    );
  };

  return (
    <div style={{ overflowX: 'auto', width: '100%' }}>
      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          textAlign: 'left',
          fontSize: '0.83rem',
        }}
        aria-label="Conference participants directory"
      >
        <thead>
          <tr
            style={{
              backgroundColor: '#f8fafc',
              borderBottom: '1px solid #e2e8f0',
              color: '#475569',
              fontSize: '0.74rem',
              fontWeight: 700,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
            }}
          >
            <th
              scope="col"
              style={{ padding: '12px 16px', cursor: onSortChange ? 'pointer' : 'default' }}
              onClick={() => onSortChange?.('name')}
            >
              <div style={{ display: 'flex', alignItems: 'center' }}>
                Participant {renderSortIndicator('name')}
              </div>
            </th>
            <th
              scope="col"
              style={{ padding: '12px 16px', cursor: onSortChange ? 'pointer' : 'default' }}
              onClick={() => onSortChange?.('registrationId')}
            >
              <div style={{ display: 'flex', alignItems: 'center' }}>
                Reg ID {renderSortIndicator('registrationId')}
              </div>
            </th>
            <th scope="col" style={{ padding: '12px 16px' }}>
              Category
            </th>
            <th scope="col" style={{ padding: '12px 16px' }}>
              Membership
            </th>
            <th scope="col" style={{ padding: '12px 16px' }}>
              Account
            </th>
            <th scope="col" style={{ padding: '12px 16px' }}>
              Activation
            </th>
            <th
              scope="col"
              style={{ padding: '12px 16px', cursor: onSortChange ? 'pointer' : 'default' }}
              onClick={() => onSortChange?.('createdAt')}
            >
              <div style={{ display: 'flex', alignItems: 'center' }}>
                Registered {renderSortIndicator('createdAt')}
              </div>
            </th>
            <th scope="col" style={{ padding: '12px 16px', textAlign: 'right' }}>
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {participants.map((p) => {
            const formattedDate = new Date(p.createdAt).toLocaleDateString('en-GB', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            });

            return (
              <tr
                key={p.membershipId}
                style={{
                  borderBottom: '1px solid #f1f5f9',
                  transition: 'background-color 100ms ease',
                }}
                className="table-row-hover"
              >
                <td style={{ padding: '12px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        backgroundColor: '#e8eef5',
                        color: 'var(--color-brand-900)',
                        fontWeight: 700,
                        fontSize: '0.78rem',
                        display: 'grid',
                        placeItems: 'center',
                        flexShrink: 0,
                      }}
                      aria-hidden="true"
                    >
                      {p.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <strong style={{ display: 'block', color: 'var(--color-brand-950)' }}>
                        {p.name}
                      </strong>
                      <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                        {p.email}
                      </span>
                    </div>
                  </div>
                </td>

                <td style={{ padding: '12px 16px' }}>
                  <code
                    style={{
                      fontFamily: 'monospace',
                      fontSize: '0.78rem',
                      backgroundColor: '#f1f5f9',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      color: '#334155',
                      fontWeight: 600,
                    }}
                  >
                    {p.registrationId}
                  </code>
                </td>

                <td style={{ padding: '12px 16px', color: '#475569', fontSize: '0.8rem' }}>
                  {p.participantCategory || '—'}
                </td>

                <td style={{ padding: '12px 16px' }}>
                  <MembershipStatusBadge status={p.membershipStatus} />
                </td>

                <td style={{ padding: '12px 16px' }}>
                  <AccountStatusBadge status={p.accountStatus} />
                </td>

                <td style={{ padding: '12px 16px' }}>
                  <ActivationStatusBadge status={p.activationStatus} />
                </td>

                <td style={{ padding: '12px 16px', color: '#64748b', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
                  {formattedDate}
                </td>

                <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                  <Link
                    href={`/dashboard/participants/${p.membershipId}`}
                    aria-label={`View details for ${p.name}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      color: 'var(--color-brand-700)',
                      fontWeight: 600,
                      fontSize: '0.78rem',
                      padding: '4px 8px',
                      borderRadius: '4px',
                      textDecoration: 'none',
                    }}
                  >
                    <Eye size={14} /> View
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
