'use client';

import Link from 'next/link';
import { ArrowUpDown, ExternalLink, Globe, Mic } from 'lucide-react';
import type { SpeakerDirectoryFilters, SpeakerRecord } from '../api/speaker-types';
import { ExpertiseBadge, SpeakerStatusBadge } from './speaker-status-badge';

interface SpeakerTableProps {
  speakers: SpeakerRecord[];
  isLoading: boolean;
  isError: boolean;
  error?: Error | null;
  onRetry: () => void;
  filters: SpeakerDirectoryFilters;
  onSortChange: (sortBy: 'createdAt' | 'displayName' | 'name' | 'status') => void;
  onCreateClick?: () => void;
  canCreate?: boolean;
}

export function SpeakerTable({
  speakers,
  isLoading,
  isError,
  error,
  onRetry,
  filters,
  onSortChange,
  onCreateClick,
  canCreate,
}: SpeakerTableProps) {
  if (isError) {
    return (
      <div
        style={{
          padding: '48px 24px',
          textAlign: 'center',
          backgroundColor: '#fef2f2',
          border: '1px solid #fee2e2',
          borderRadius: 'var(--radius-card)',
          margin: '16px 0',
        }}
      >
        <p style={{ color: '#991b1b', fontWeight: 600, fontSize: '0.95rem', marginBottom: '8px' }}>
          Failed to load speakers
        </p>
        <p style={{ color: '#7f1d1d', fontSize: '0.85rem', marginBottom: '16px' }}>
          {error?.message || 'An unexpected error occurred while communicating with the server.'}
        </p>
        <button
          type="button"
          onClick={onRetry}
          style={{
            padding: '8px 16px',
            backgroundColor: '#dc2626',
            color: '#ffffff',
            border: 'none',
            borderRadius: 'var(--radius-control)',
            fontWeight: 500,
            cursor: 'pointer',
            fontSize: '0.85rem',
          }}
        >
          Try Again
        </button>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>
        <div
          style={{
            display: 'inline-block',
            width: '28px',
            height: '28px',
            border: '3px solid #e2e8f0',
            borderTopColor: '#0b192c',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            marginBottom: '12px',
          }}
        />
        <p style={{ fontSize: '0.875rem' }}>Loading speakers...</p>
      </div>
    );
  }

  if (speakers.length === 0) {
    const hasSearchOrFilter = Boolean(filters.search || filters.status || filters.country);

    return (
      <div
        style={{
          padding: '48px 24px',
          textAlign: 'center',
          backgroundColor: '#f8fafc',
          border: '1px dashed #cbd5e1',
          borderRadius: 'var(--radius-card)',
          margin: '16px 0',
        }}
      >
        <Mic style={{ width: '36px', height: '36px', color: '#94a3b8', margin: '0 auto 12px' }} />
        <p style={{ color: '#334155', fontWeight: 600, fontSize: '1rem', marginBottom: '6px' }}>
          {hasSearchOrFilter ? 'No matching speakers found' : 'No speakers registered yet'}
        </p>
        <p style={{ color: '#64748b', fontSize: '0.875rem', maxWidth: '420px', margin: '0 auto 16px' }}>
          {hasSearchOrFilter
            ? 'Try adjusting your search criteria or clear the filters to see more speakers.'
            : 'Get started by creating a speaker profile from an existing conference member or inviting an external speaker.'}
        </p>
        {!hasSearchOrFilter && canCreate && onCreateClick && (
          <button
            type="button"
            onClick={onCreateClick}
            style={{
              padding: '8px 16px',
              backgroundColor: '#0b192c',
              color: '#ffffff',
              border: 'none',
              borderRadius: 'var(--radius-control)',
              fontWeight: 500,
              fontSize: '0.85rem',
              cursor: 'pointer',
            }}
          >
            Add Speaker
          </button>
        )}
      </div>
    );
  }

  return (
    <div style={{ overflowX: 'auto', width: '100%' }}>
      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          textAlign: 'left',
          fontSize: '0.875rem',
        }}
      >
        <thead>
          <tr
            style={{
              borderBottom: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
              color: '#475569',
              fontSize: '0.75rem',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            }}
          >
            <th style={{ padding: '12px 16px', fontWeight: 600 }}>
              <button
                type="button"
                onClick={() => onSortChange('displayName')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 'inherit',
                  fontWeight: 'inherit',
                  color: 'inherit',
                  textTransform: 'inherit',
                  letterSpacing: 'inherit',
                  padding: 0,
                }}
              >
                Speaker
                <ArrowUpDown style={{ width: '12px', height: '12px' }} />
              </button>
            </th>
            <th style={{ padding: '12px 16px', fontWeight: 600 }}>Registration ID</th>
            <th style={{ padding: '12px 16px', fontWeight: 600 }}>Affiliation</th>
            <th style={{ padding: '12px 16px', fontWeight: 600 }}>
              <button
                type="button"
                onClick={() => onSortChange('status')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 'inherit',
                  fontWeight: 'inherit',
                  color: 'inherit',
                  textTransform: 'inherit',
                  letterSpacing: 'inherit',
                  padding: 0,
                }}
              >
                Status
                <ArrowUpDown style={{ width: '12px', height: '12px' }} />
              </button>
            </th>
            <th style={{ padding: '12px 16px', fontWeight: 600 }}>Expertise</th>
            <th style={{ padding: '12px 16px', fontWeight: 600, textAlign: 'right' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {speakers.map((speaker, index) => {
            const hasDisplayName = Boolean(speaker.displayName && speaker.displayName !== speaker.name);

            return (
              <tr
                key={speaker.id}
                style={{
                  borderBottom: '1px solid #f1f5f9',
                  backgroundColor: index % 2 === 0 ? '#ffffff' : '#fafafa',
                  transition: 'background-color 0.15s ease',
                }}
              >
                {/* Speaker Info */}
                <td style={{ padding: '12px 16px' }}>
                  <div style={{ fontWeight: 600, color: '#0b192c' }}>
                    {speaker.displayName || speaker.name}
                  </div>
                  {hasDisplayName && (
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Account: {speaker.name}</div>
                  )}
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{speaker.email}</div>
                </td>

                {/* Registration ID */}
                <td style={{ padding: '12px 16px' }}>
                  <code
                    style={{
                      fontFamily: 'monospace',
                      fontSize: '0.8rem',
                      padding: '2px 6px',
                      backgroundColor: '#f1f5f9',
                      borderRadius: '4px',
                      color: '#0f172a',
                    }}
                  >
                    {speaker.registrationId}
                  </code>
                </td>

                {/* Affiliation & Country */}
                <td style={{ padding: '12px 16px' }}>
                  <div style={{ color: '#1e293b' }}>{speaker.affiliation || '—'}</div>
                  {speaker.designation && (
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{speaker.designation}</div>
                  )}
                  {speaker.country && (
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '3px', marginTop: '2px' }}>
                      <Globe style={{ width: '11px', height: '11px' }} />
                      {speaker.country}
                    </div>
                  )}
                </td>

                {/* Status */}
                <td style={{ padding: '12px 16px' }}>
                  <SpeakerStatusBadge status={speaker.status} />
                </td>

                {/* Expertise */}
                <td style={{ padding: '12px 16px' }}>
                  {speaker.expertise && speaker.expertise.length > 0 ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', maxWidth: '240px' }}>
                      {speaker.expertise.slice(0, 2).map((exp) => (
                        <ExpertiseBadge key={exp} tag={exp} />
                      ))}
                      {speaker.expertise.length > 2 && (
                        <span style={{ fontSize: '0.7rem', color: '#64748b', alignSelf: 'center' }}>
                          +{speaker.expertise.length - 2} more
                        </span>
                      )}
                    </div>
                  ) : (
                    <span style={{ color: '#94a3b8' }}>—</span>
                  )}
                </td>

                {/* Actions */}
                <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                  <Link
                    href={`/dashboard/speakers/${speaker.id}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '5px 10px',
                      backgroundColor: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: '4px',
                      fontSize: '0.75rem',
                      fontWeight: 500,
                      color: '#0b192c',
                      textDecoration: 'none',
                    }}
                  >
                    View Details
                    <ExternalLink style={{ width: '12px', height: '12px' }} />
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

