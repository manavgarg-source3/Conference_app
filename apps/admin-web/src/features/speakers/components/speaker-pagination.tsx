'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { SpeakerPagination } from '../api/speaker-types';

interface SpeakerPaginationProps {
  pagination: SpeakerPagination;
  onPageChange: (newPage: number) => void;
  onLimitChange: (newLimit: number) => void;
}

export function SpeakerPaginationControls({
  pagination,
  onPageChange,
  onLimitChange,
}: SpeakerPaginationProps) {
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
          Showing <strong>{from}</strong>–<strong>{to}</strong> of <strong>{total}</strong> speakers
        </span>

        <span style={{ margin: '0 4px', color: '#d1d5db' }}>|</span>

        <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span>Per page:</span>
          <select
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            aria-label="Speakers per page"
            style={{
              padding: '4px 8px',
              borderRadius: '4px',
              border: '1px solid #d1d5db',
              backgroundColor: '#ffffff',
              fontSize: '0.82rem',
              color: '#374151',
              cursor: 'pointer',
            }}
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </label>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span>
          Page <strong>{page}</strong> of <strong>{totalPages || 1}</strong>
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
            padding: '5px 8px',
            borderRadius: '4px',
            border: '1px solid #d1d5db',
            backgroundColor: page <= 1 ? '#f3f4f6' : '#ffffff',
            color: page <= 1 ? '#9ca3af' : '#374151',
            cursor: page <= 1 ? 'not-allowed' : 'pointer',
          }}
        >
          <ChevronLeft style={{ width: '16px', height: '16px' }} />
        </button>

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '5px 8px',
            borderRadius: '4px',
            border: '1px solid #d1d5db',
            backgroundColor: page >= totalPages ? '#f3f4f6' : '#ffffff',
            color: page >= totalPages ? '#9ca3af' : '#374151',
            cursor: page >= totalPages ? 'not-allowed' : 'pointer',
          }}
        >
          <ChevronRight style={{ width: '16px', height: '16px' }} />
        </button>
      </div>
    </div>
  );
}

