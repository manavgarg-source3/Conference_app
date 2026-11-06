'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ParticipantPagination } from '../api/participant-types';

interface ParticipantPaginationProps {
  pagination: ParticipantPagination;
  onPageChange: (newPage: number) => void;
  onLimitChange: (newLimit: number) => void;
}

export function ParticipantPaginationControls({
  pagination,
  onPageChange,
  onLimitChange,
}: ParticipantPaginationProps) {
  const { page, limit, total, totalPages } = pagination;

  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        padding: '12px 16px',
        borderTop: '1px solid #e5e7eb',
        fontSize: '0.82rem',
        color: '#4b5563',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span>
          Showing <strong>{from}</strong>–<strong>{to}</strong> of <strong>{total}</strong> participants
        </span>

        <span style={{ margin: '0 4px', color: '#d1d5db' }}>|</span>

        <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span>Per page:</span>
          <select
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            aria-label="Participants per page"
            style={{
              padding: '4px 8px',
              borderRadius: 'var(--radius-control)',
              border: '1px solid #d8e0e9',
              backgroundColor: '#ffffff',
              fontSize: '0.8rem',
              color: '#1f2937',
              cursor: 'pointer',
            }}
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </label>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <span style={{ marginRight: '6px' }}>
          Page <strong>{page}</strong> of <strong>{Math.max(1, totalPages)}</strong>
        </span>

        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '32px',
            height: '32px',
            borderRadius: 'var(--radius-control)',
            border: '1px solid #d8e0e9',
            backgroundColor: '#ffffff',
            color: page <= 1 ? '#9ca3af' : '#1f2937',
            cursor: page <= 1 ? 'not-allowed' : 'pointer',
          }}
        >
          <ChevronLeft size={16} />
        </button>

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages || total === 0}
          aria-label="Next page"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '32px',
            height: '32px',
            borderRadius: 'var(--radius-control)',
            border: '1px solid #d8e0e9',
            backgroundColor: '#ffffff',
            color: page >= totalPages || total === 0 ? '#9ca3af' : '#1f2937',
            cursor: page >= totalPages || total === 0 ? 'not-allowed' : 'pointer',
          }}
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

