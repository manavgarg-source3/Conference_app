'use client';

import { X } from 'lucide-react';
import type { SpeakerDirectoryFilters, SpeakerStatus } from '../api/speaker-types';

interface SpeakerFiltersProps {
  filters: SpeakerDirectoryFilters;
  onFilterChange: (filters: SpeakerDirectoryFilters) => void;
  onReset: () => void;
}

const SPEAKER_STATUSES: { value: SpeakerStatus; label: string }[] = [
  { value: 'DRAFT', label: 'Draft' },
  { value: 'INVITED', label: 'Invited' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'DECLINED', label: 'Declined' },
  { value: 'WITHDRAWN', label: 'Withdrawn' },
];

export function SpeakerFilters({
  filters,
  onFilterChange,
  onReset,
}: SpeakerFiltersProps) {
  const hasActiveFilters = Boolean(filters.status || filters.country);

  const handleStatusChange = (status: string) => {
    onFilterChange({
      ...filters,
      status: (status as SpeakerStatus) || undefined,
      page: 1,
    });
  };

  const handleCountryChange = (country: string) => {
    onFilterChange({
      ...filters,
      country: country.trim() || undefined,
      page: 1,
    });
  };

  const clearFilter = (key: keyof SpeakerDirectoryFilters) => {
    const updated = { ...filters };
    delete updated[key];
    onFilterChange({ ...updated, page: 1 });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        {/* Status Dropdown */}
        <select
          value={filters.status ?? ''}
          onChange={(e) => handleStatusChange(e.target.value)}
          aria-label="Filter by speaker status"
          style={{
            height: '40px',
            padding: '0 10px',
            borderRadius: 'var(--radius-control)',
            border: '1px solid #d8e0e9',
            backgroundColor: '#ffffff',
            fontSize: '0.875rem',
            color: '#101d35',
            cursor: 'pointer',
          }}
        >
          <option value="">All Statuses</option>
          {SPEAKER_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>

        {/* Country input */}
        <input
          type="text"
          placeholder="Filter country..."
          value={filters.country ?? ''}
          onChange={(e) => handleCountryChange(e.target.value)}
          aria-label="Filter by country"
          style={{
            height: '40px',
            padding: '0 12px',
            borderRadius: 'var(--radius-control)',
            border: '1px solid #d8e0e9',
            backgroundColor: '#ffffff',
            fontSize: '0.875rem',
            color: '#101d35',
            maxWidth: '160px',
          }}
        />

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            style={{
              height: '40px',
              padding: '0 12px',
              border: '1px dashed #cbd5e1',
              borderRadius: 'var(--radius-control)',
              backgroundColor: 'transparent',
              fontSize: '0.8125rem',
              color: '#475569',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            Reset filters
          </button>
        )}
      </div>

      {/* Active Filter Tags */}
      {hasActiveFilters && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
          <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Active filters:</span>
          {filters.status && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '2px 8px',
                borderRadius: '4px',
                backgroundColor: '#f1f5f9',
                color: '#1e293b',
                fontSize: '0.75rem',
                border: '1px solid #e2e8f0',
              }}
            >
              Status: {filters.status}
              <button
                type="button"
                onClick={() => clearFilter('status')}
                aria-label="Remove status filter"
                style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 0 }}
              >
                <X style={{ width: '12px', height: '12px', color: '#64748b' }} />
              </button>
            </span>
          )}
          {filters.country && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '2px 8px',
                borderRadius: '4px',
                backgroundColor: '#f1f5f9',
                color: '#1e293b',
                fontSize: '0.75rem',
                border: '1px solid #e2e8f0',
              }}
            >
              Country: {filters.country}
              <button
                type="button"
                onClick={() => clearFilter('country')}
                aria-label="Remove country filter"
                style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 0 }}
              >
                <X style={{ width: '12px', height: '12px', color: '#64748b' }} />
              </button>
            </span>
          )}
        </div>
      )}
    </div>
  );
}

