'use client';

import { useState, useRef, useEffect } from 'react';
import { Check, ChevronDown, Search, Settings2 } from 'lucide-react';
import { useParticipantCategoriesQuery } from '../hooks/use-participants';

interface ParticipantCategorySelectProps {
  conferenceEditionId: string;
  categoryId: string;
  participantCategory: string;
  onChange: (selection: { categoryId: string; participantCategory: string }) => void;
  onOpenManager?: () => void;
  disabled?: boolean;
  error?: string;
  id?: string;
}

export function ParticipantCategorySelect({
  conferenceEditionId,
  categoryId,
  participantCategory,
  onChange,
  onOpenManager,
  disabled = false,
  error,
  id = 'participant-category-select',
}: ParticipantCategorySelectProps) {
  const { data: categories = [], isLoading } = useParticipantCategoriesQuery(conferenceEditionId, {
    includeInactive: false,
  });

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filtered = categories.filter((c) =>
    !search.trim() || c.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const displayLabel = selectedCategory?.name || participantCategory || 'Select category…';

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={Boolean(error)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: '9px 12px',
          borderRadius: '8px',
          border: `1px solid ${error ? '#dc2626' : '#cbd5e1'}`,
          backgroundColor: disabled ? '#f8fafc' : '#ffffff',
          color: selectedCategory || participantCategory ? '#0f172a' : '#94a3b8',
          fontSize: '0.875rem',
          cursor: disabled ? 'not-allowed' : 'pointer',
          textAlign: 'left',
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {selectedCategory?.color && (
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: selectedCategory.color, flexShrink: 0 }} />
          )}
          {displayLabel}
        </span>
        <ChevronDown size={16} style={{ color: '#64748b', flexShrink: 0 }} />
      </button>

      {open && (
        <div
          role="listbox"
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            zIndex: 40,
            backgroundColor: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '10px',
            boxShadow: '0 12px 28px -6px rgba(15, 23, 42, 0.16)',
            overflow: 'hidden',
          }}
        >
          <div style={{ padding: '8px', borderBottom: '1px solid #f1f5f9', position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter categories…"
              autoFocus
              style={{
                width: '100%',
                padding: '6px 8px 6px 28px',
                borderRadius: '6px',
                border: '1px solid #e2e8f0',
                fontSize: '0.82rem',
              }}
            />
          </div>

          <div style={{ maxHeight: '210px', overflowY: 'auto', padding: '4px' }}>
            {isLoading ? (
              <div style={{ padding: '12px', textAlign: 'center', fontSize: '0.8rem', color: '#64748b' }}>
                Loading categories…
              </div>
            ) : filtered.length === 0 ? (
              <div style={{ padding: '14px 12px', textAlign: 'center', fontSize: '0.8rem', color: '#64748b' }}>
                {categories.length === 0
                  ? 'No active categories configured for this conference.'
                  : 'No categories match your search.'}
              </div>
            ) : (
              filtered.map((cat) => {
                const isSelected = cat.id === categoryId || (!categoryId && cat.name === participantCategory);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange({ categoryId: cat.id, participantCategory: cat.name });
                      setOpen(false);
                      setSearch('');
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 10px',
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: isSelected ? '#eef2ff' : 'transparent',
                      color: isSelected ? '#3730a3' : '#1e293b',
                      fontSize: '0.84rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span
                        style={{
                          width: '8px',
                          height: '8px',
                          borderRadius: '50%',
                          backgroundColor: cat.color || '#64748b',
                        }}
                      />
                      <span>{cat.name}</span>
                    </span>
                    {isSelected && <Check size={14} />}
                  </button>
                );
              })
            )}
          </div>

          {onOpenManager && (
            <div style={{ borderTop: '1px solid #f1f5f9', padding: '6px 8px', backgroundColor: '#f8fafc' }}>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenManager();
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '6px',
                  borderRadius: '6px',
                  border: '1px solid #e2e8f0',
                  backgroundColor: '#ffffff',
                  color: '#4338ca',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Settings2 size={13} /> Manage Participant Categories
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
