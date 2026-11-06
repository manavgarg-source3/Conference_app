'use client';

import { useEffect, useState, type ChangeEvent } from 'react';
import { Search, X } from 'lucide-react';

interface SpeakerSearchProps {
  value: string;
  onChange: (search: string) => void;
  debounceMs?: number;
}

export function SpeakerSearch({
  value: initialValue,
  onChange,
  debounceMs = 300,
}: SpeakerSearchProps) {
  const [searchTerm, setSearchTerm] = useState(initialValue);
  const [prevInitialValue, setPrevInitialValue] = useState(initialValue);

  // Adjust state during render when prop changes (recommended by React)
  if (initialValue !== prevInitialValue) {
    setPrevInitialValue(initialValue);
    setSearchTerm(initialValue);
  }

  // Debounce changes
  useEffect(() => {
    if (searchTerm === initialValue) return;

    const timer = setTimeout(() => {
      onChange(searchTerm);
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [searchTerm, initialValue, onChange, debounceMs]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
  };

  const handleClear = () => {
    setSearchTerm('');
    onChange('');
  };

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        backgroundColor: '#ffffff',
        border: '1px solid #d8e0e9',
        borderRadius: 'var(--radius-control)',
        padding: '0 12px',
        minHeight: '40px',
        width: '100%',
        maxWidth: '380px',
        boxShadow: '0 1px 2px rgb(16 29 53 / 3%)',
      }}
    >
      <Search style={{ width: '16px', height: '16px', color: '#64748b', flexShrink: 0 }} />
      <input
        type="text"
        placeholder="Search by name, affiliation, expertise..."
        value={searchTerm}
        onChange={handleChange}
        style={{
          border: 'none',
          outline: 'none',
          backgroundColor: 'transparent',
          fontSize: '0.875rem',
          color: '#101d35',
          width: '100%',
        }}
        aria-label="Search speakers"
      />
      {searchTerm && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Clear search"
          style={{
            border: 'none',
            background: 'none',
            padding: '2px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#94a3b8',
            borderRadius: '4px',
          }}
        >
          <X style={{ width: '14px', height: '14px' }} />
        </button>
      )}
    </div>
  );
}

