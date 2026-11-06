'use client';

import { useEffect, useState, type ChangeEvent } from 'react';
import { Search, X } from 'lucide-react';

interface ParticipantSearchProps {
  value: string;
  onChange: (search: string) => void;
  debounceMs?: number;
}

export function ParticipantSearch({
  value: initialValue,
  onChange,
  debounceMs = 300,
}: ParticipantSearchProps) {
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
      <Search size={16} color="#718096" aria-hidden="true" />
      <input
        type="search"
        value={searchTerm}
        onChange={handleChange}
        placeholder="Search name, email, or registration ID…"
        aria-label="Search participants"
        style={{
          border: 'none',
          outline: 'none',
          width: '100%',
          fontSize: '0.84rem',
          color: '#172337',
          backgroundColor: 'transparent',
        }}
      />
      {searchTerm.length > 0 && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Clear search"
          style={{
            display: 'grid',
            placeItems: 'center',
            background: 'none',
            border: 'none',
            padding: '2px',
            cursor: 'pointer',
            color: '#718096',
            borderRadius: '4px',
          }}
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
}
