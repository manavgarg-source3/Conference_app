'use client';

import React from 'react';
import Link from 'next/link';
import type { AdminTicketSummary } from '../schemas/helpdesk-types';

interface Props {
  tickets: AdminTicketSummary[];
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

export function TicketTable({ tickets, isLoading, isError, errorMessage, onRetry }: Props) {
  if (isLoading) {
    return (
      <div style={{ textAlign: 'center', padding: '40px 0', color: '#64748b' }}>
        Loading support tickets...
      </div>
    );
  }

  if (isError) {
    return (
      <div style={{ textAlign: 'center', padding: '40px 0', color: '#dc2626' }}>
        <p>{errorMessage || 'Failed to load support tickets.'}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            style={{
              marginTop: '8px',
              padding: '6px 14px',
              borderRadius: '6px',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  if (tickets.length === 0) {
    return (
      <div
        style={{
          textAlign: 'center',
          padding: '48px 16px',
          backgroundColor: '#ffffff',
          borderRadius: '8px',
          border: '1px solid #e2e8f0',
          color: '#64748b',
        }}
      >
        <div style={{ fontSize: '2rem', marginBottom: '8px' }}>🎫</div>
        <div style={{ fontSize: '1rem', fontWeight: 600, color: '#0f172a' }}>No tickets found</div>
        <div style={{ fontSize: '0.85rem', marginTop: '4px' }}>
          No support tickets match your filter criteria.
        </div>
      </div>
    );
  }

  return (
    <div style={{ overflowX: 'auto', backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
        <thead>
          <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>
            <th style={{ padding: '10px 14px', fontWeight: 600 }}>Ticket #</th>
            <th style={{ padding: '10px 14px', fontWeight: 600 }}>Subject</th>
            <th style={{ padding: '10px 14px', fontWeight: 600 }}>Participant</th>
            <th style={{ padding: '10px 14px', fontWeight: 600 }}>Category</th>
            <th style={{ padding: '10px 14px', fontWeight: 600 }}>Priority</th>
            <th style={{ padding: '10px 14px', fontWeight: 600 }}>Status</th>
            <th style={{ padding: '10px 14px', fontWeight: 600 }}>Assigned To</th>
            <th style={{ padding: '10px 14px', fontWeight: 600 }}>Updated</th>
            <th style={{ padding: '10px 14px', fontWeight: 600, textAlign: 'right' }}>Action</th>
          </tr>
        </thead>
        <tbody>
          {tickets.map((t) => (
            <tr key={t.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
              <td style={{ padding: '10px 14px', fontFamily: 'monospace', fontWeight: 600, color: '#2563eb' }}>
                {t.ticketNumber}
              </td>
              <td style={{ padding: '10px 14px', maxWidth: '240px' }}>
                <div style={{ fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {t.subject}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  {t.totalMessages} {t.totalMessages === 1 ? 'message' : 'messages'}
                </div>
              </td>
              <td style={{ padding: '10px 14px' }}>
                <div style={{ fontWeight: 500, color: '#0f172a' }}>{t.participant.name}</div>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{t.participant.email}</div>
              </td>
              <td style={{ padding: '10px 14px' }}>
                <span
                  style={{
                    display: 'inline-block',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    fontSize: '0.75rem',
                    backgroundColor: '#f1f5f9',
                    color: '#475569',
                    fontWeight: 500,
                  }}
                >
                  {t.category.replace(/_/g, ' ')}
                </span>
              </td>
              <td style={{ padding: '10px 14px' }}>
                <span
                  style={{
                    display: 'inline-block',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    backgroundColor:
                      t.priority === 'URGENT' ? '#fee2e2' : t.priority === 'HIGH' ? '#ffedd5' : '#e0f2fe',
                    color:
                      t.priority === 'URGENT' ? '#dc2626' : t.priority === 'HIGH' ? '#c2410c' : '#0284c7',
                  }}
                >
                  {t.priority}
                </span>
              </td>
              <td style={{ padding: '10px 14px' }}>
                <span
                  style={{
                    display: 'inline-block',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    backgroundColor:
                      t.status === 'RESOLVED'
                        ? '#dcfce7'
                        : t.status === 'CLOSED'
                          ? '#f1f5f9'
                          : t.status === 'WAITING_FOR_PARTICIPANT'
                            ? '#fef3c7'
                            : '#e0e7ff',
                    color:
                      t.status === 'RESOLVED'
                        ? '#15803d'
                        : t.status === 'CLOSED'
                          ? '#64748b'
                          : t.status === 'WAITING_FOR_PARTICIPANT'
                            ? '#b45309'
                            : '#4338ca',
                  }}
                >
                  {t.status.replace(/_/g, ' ')}
                </span>
              </td>
              <td style={{ padding: '10px 14px' }}>
                {t.assignedTo ? (
                  <span style={{ fontWeight: 500, color: '#0f172a' }}>{t.assignedTo.name}</span>
                ) : (
                  <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>Unassigned</span>
                )}
              </td>
              <td style={{ padding: '10px 14px', color: '#64748b', fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                {new Date(t.updatedAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </td>
              <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                <Link
                  href={`/dashboard/helpdesk/${t.id}`}
                  style={{
                    display: 'inline-block',
                    padding: '4px 10px',
                    borderRadius: '4px',
                    backgroundColor: '#f1f5f9',
                    color: '#2563eb',
                    fontWeight: 600,
                    fontSize: '0.8rem',
                    textDecoration: 'none',
                  }}
                >
                  Manage →
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
