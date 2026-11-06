'use client';

import { useState, useEffect } from 'react';
import { Search, X } from 'lucide-react';

interface SessionSearchProps {
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export function SessionSearch({ value = '', onChange, placeholder = 'Search sessions by title, abstract or keywords...' }: SessionSearchProps) {
  const [searchTerm, setSearchTerm] = useState(value);
  const [prevInitialValue, setPrevInitialValue] = useState(value);

  if (value !== prevInitialValue) {
    setPrevInitialValue(value);
    setSearchTerm(value);
  }

  useEffect(() => {
    if (searchTerm === value) return;
    const handler = setTimeout(() => {
      onChange(searchTerm);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchTerm, value, onChange]);

  return (
    <div className="relative min-w-[240px] flex-1">
      <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
      <input
        type="text"
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        placeholder={placeholder}
        className="min-h-11 w-full rounded-lg border border-zinc-200 bg-white py-2 pl-10 pr-9 text-sm text-zinc-900 shadow-sm outline-none transition placeholder:text-zinc-400 focus:border-slate-500 focus:ring-2 focus:ring-slate-900/10"
        data-testid="session-search-input"
      />
      {searchTerm && (
        <button
          type="button"
          onClick={() => {
            setSearchTerm('');
            onChange('');
          }}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
          aria-label="Clear search"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
