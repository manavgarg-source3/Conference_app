'use client';

import React from 'react';
import type { SupportMetrics } from '../schemas/helpdesk-types';

interface Props {
  metrics: SupportMetrics | undefined;
  isLoading: boolean;
}

export function TicketMetricsCards({ metrics, isLoading }: Props) {
  const cards = [
    { label: 'Open Tickets', value: metrics?.openTickets ?? 0, color: '#2563eb', bg: '#eff6ff' },
    { label: 'Awaiting Support', value: metrics?.awaitingSupportTickets ?? 0, color: '#dc2626', bg: '#fef2f2' },
    { label: 'Awaiting Participant', value: metrics?.awaitingParticipantTickets ?? 0, color: '#d97706', bg: '#fffbeb' },
    { label: 'High Priority', value: metrics?.highPriorityTickets ?? 0, color: '#b91c1c', bg: '#fee2e2' },
    { label: 'Resolved', value: metrics?.resolvedTickets ?? 0, color: '#16a34a', bg: '#f0fdf4' },
    { label: 'Total Tickets', value: metrics?.totalTickets ?? 0, color: '#475569', bg: '#f8fafc' },
  ];

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
        gap: '12px',
        marginBottom: '20px',
      }}
    >
      {cards.map((card) => (
        <div
          key={card.label}
          style={{
            backgroundColor: card.bg,
            border: `1px solid ${card.color}20`,
            borderRadius: '8px',
            padding: '12px 16px',
          }}
        >
          <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600, marginBottom: '4px' }}>
            {card.label}
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: card.color }}>
            {isLoading ? '…' : card.value}
          </div>
        </div>
      ))}
    </div>
  );
}
