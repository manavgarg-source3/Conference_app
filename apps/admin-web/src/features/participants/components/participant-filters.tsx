'use client';

import { Filter, X, RotateCcw } from 'lucide-react';
import type {
  AccountStatus,
  ActivationStatus,
  MembershipStatus,
  ParticipantDirectoryFilters,
  ParticipantPassType,
} from '../api/participant-types';

interface ParticipantFiltersProps {
  filters: ParticipantDirectoryFilters;
  onChange: (updated: Partial<ParticipantDirectoryFilters>) => void;
  onReset: () => void;
}

export function ParticipantFilters({
  filters,
  onChange,
  onReset,
}: ParticipantFiltersProps) {
  const hasActiveFilters = Boolean(
    filters.membershipStatus ||
    filters.accountStatus ||
    filters.activationStatus ||
    filters.passType ||
    filters.category ||
    filters.registeredFrom ||
    filters.registeredTo
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <span
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '0.8rem',
            fontWeight: 600,
            color: '#4b5563',
          }}
        >
          <Filter size={14} aria-hidden="true" /> Filters:
        </span>

        {/* Membership Status Filter */}
        <select
          value={filters.membershipStatus ?? ''}
          onChange={(e) =>
            onChange({
              membershipStatus: (e.target.value || undefined) as MembershipStatus | undefined,
            })
          }
          aria-label="Filter by membership status"
          style={{
            padding: '6px 10px',
            borderRadius: 'var(--radius-control)',
            border: '1px solid #d8e0e9',
            backgroundColor: '#ffffff',
            fontSize: '0.8rem',
            color: '#1f2937',
            cursor: 'pointer',
          }}
        >
          <option value="">Membership: All</option>
          <option value="ACTIVE">Membership: Active</option>
          <option value="PENDING">Membership: Pending</option>
          <option value="SUSPENDED">Membership: Suspended</option>
          <option value="CANCELLED">Membership: Cancelled</option>
        </select>

        {/* Account Status Filter */}
        <select
          value={filters.accountStatus ?? ''}
          onChange={(e) =>
            onChange({
              accountStatus: (e.target.value || undefined) as AccountStatus | undefined,
            })
          }
          aria-label="Filter by account status"
          style={{
            padding: '6px 10px',
            borderRadius: 'var(--radius-control)',
            border: '1px solid #d8e0e9',
            backgroundColor: '#ffffff',
            fontSize: '0.8rem',
            color: '#1f2937',
            cursor: 'pointer',
          }}
        >
          <option value="">Account: All</option>
          <option value="ACTIVE">Account: Active</option>
          <option value="PENDING">Account: Pending</option>
          <option value="SUSPENDED">Account: Suspended</option>
          <option value="LOCKED">Account: Locked</option>
        </select>

        {/* Activation Status Filter */}
        <select
          value={filters.activationStatus ?? ''}
          onChange={(e) =>
            onChange({
              activationStatus: (e.target.value || undefined) as ActivationStatus | undefined,
            })
          }
          aria-label="Filter by activation status"
          style={{
            padding: '6px 10px',
            borderRadius: 'var(--radius-control)',
            border: '1px solid #d8e0e9',
            backgroundColor: '#ffffff',
            fontSize: '0.8rem',
            color: '#1f2937',
            cursor: 'pointer',
          }}
        >
          <option value="">Activation: All</option>
          <option value="ACTIVATED">Activation: Activated</option>
          <option value="PENDING">Activation: Pending</option>
        </select>

        {/* Pass Type Filter */}
        <select
          value={filters.passType ?? ''}
          onChange={(e) =>
            onChange({
              passType: (e.target.value || undefined) as ParticipantPassType | undefined,
            })
          }
          aria-label="Filter by pass type"
          style={{
            padding: '6px 10px',
            borderRadius: 'var(--radius-control)',
            border: '1px solid #d8e0e9',
            backgroundColor: '#ffffff',
            fontSize: '0.8rem',
            color: '#1f2937',
            cursor: 'pointer',
          }}
        >
          <option value="">Pass: All</option>
          <option value="BOTH">Pass: Conference + Workshop</option>
          <option value="CONFERENCE_ONLY">Pass: Conference Only</option>
          <option value="WORKSHOP_ONLY">Pass: Workshop Only</option>
        </select>

        {/* Category input */}
        <input
          type="text"
          value={filters.category ?? ''}
          placeholder="Filter category…"
          aria-label="Filter by participant category"
          onChange={(e) => onChange({ category: e.target.value || undefined })}
          style={{
            padding: '6px 10px',
            borderRadius: 'var(--radius-control)',
            border: '1px solid #d8e0e9',
            backgroundColor: '#ffffff',
            fontSize: '0.8rem',
            color: '#1f2937',
            width: '140px',
          }}
        />

        <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.76rem', color: '#4b5563' }}>
          <span>Registered from</span>
          <input type="date" aria-label="Registered from" value={filters.registeredFrom ?? ''} onChange={(event) => onChange({ registeredFrom: event.target.value || undefined })} style={{ padding: '6px 8px', borderRadius: 'var(--radius-control)', border: '1px solid #d8e0e9', fontSize: '0.8rem' }} />
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.76rem', color: '#4b5563' }}>
          <span>Registered to</span>
          <input type="date" aria-label="Registered to" value={filters.registeredTo ?? ''} onChange={(event) => onChange({ registeredTo: event.target.value || undefined })} style={{ padding: '6px 8px', borderRadius: 'var(--radius-control)', border: '1px solid #d8e0e9', fontSize: '0.8rem' }} />
        </label>

        {/* Reset / Clear all */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '6px 10px',
              borderRadius: 'var(--radius-control)',
              border: '1px solid #e5e7eb',
              backgroundColor: '#f9fafb',
              fontSize: '0.78rem',
              color: '#4b5563',
              cursor: 'pointer',
              fontWeight: 500,
            }}
          >
            <RotateCcw size={12} /> Clear all
          </button>
        )}
      </div>

      {/* Active filter pills */}
      {hasActiveFilters && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
          {filters.membershipStatus && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '2px 8px',
                borderRadius: '12px',
                backgroundColor: '#eff6ff',
                color: '#1e40af',
                fontSize: '0.74rem',
                border: '1px solid #bfdbfe',
              }}
            >
              Membership: {filters.membershipStatus}
              <button
                type="button"
                onClick={() => onChange({ membershipStatus: undefined })}
                aria-label="Remove membership status filter"
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#1e40af', display: 'flex' }}
              >
                <X size={12} />
              </button>
            </span>
          )}

          {filters.accountStatus && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '2px 8px',
                borderRadius: '12px',
                backgroundColor: '#eff6ff',
                color: '#1e40af',
                fontSize: '0.74rem',
                border: '1px solid #bfdbfe',
              }}
            >
              Account: {filters.accountStatus}
              <button
                type="button"
                onClick={() => onChange({ accountStatus: undefined })}
                aria-label="Remove account status filter"
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#1e40af', display: 'flex' }}
              >
                <X size={12} />
              </button>
            </span>
          )}

          {filters.activationStatus && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '2px 8px',
                borderRadius: '12px',
                backgroundColor: '#eff6ff',
                color: '#1e40af',
                fontSize: '0.74rem',
                border: '1px solid #bfdbfe',
              }}
            >
              Activation: {filters.activationStatus}
              <button
                type="button"
                onClick={() => onChange({ activationStatus: undefined })}
                aria-label="Remove activation status filter"
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#1e40af', display: 'flex' }}
              >
                <X size={12} />
              </button>
            </span>
          )}

          {filters.category && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '2px 8px',
                borderRadius: '12px',
                backgroundColor: '#eff6ff',
                color: '#1e40af',
                fontSize: '0.74rem',
                border: '1px solid #bfdbfe',
              }}
            >
              Category: {filters.category}
              <button
                type="button"
                onClick={() => onChange({ category: undefined })}
                aria-label="Remove category filter"
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#1e40af', display: 'flex' }}
              >
                <X size={12} />
              </button>
            </span>
          )}
          {filters.registeredFrom && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 12, background: '#eff6ff', color: '#1e40af', fontSize: '0.74rem', border: '1px solid #bfdbfe' }}>Registered from: {filters.registeredFrom}<button type="button" aria-label="Remove registered from filter" onClick={() => onChange({ registeredFrom: undefined })} style={{ display: 'flex', background: 'none', border: 0, padding: 0, cursor: 'pointer', color: 'inherit' }}><X size={12} /></button></span>}
          {filters.registeredTo && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 12, background: '#eff6ff', color: '#1e40af', fontSize: '0.74rem', border: '1px solid #bfdbfe' }}>Registered to: {filters.registeredTo}<button type="button" aria-label="Remove registered to filter" onClick={() => onChange({ registeredTo: undefined })} style={{ display: 'flex', background: 'none', border: 0, padding: 0, cursor: 'pointer', color: 'inherit' }}><X size={12} /></button></span>}
        </div>
      )}
    </div>
  );
}

