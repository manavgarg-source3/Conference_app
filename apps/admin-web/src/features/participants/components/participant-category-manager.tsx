'use client';

import { useState, type FormEvent } from 'react';
import { Check, Edit2, LoaderCircle, Plus, Search, Tag, Trash2, X } from 'lucide-react';
import {
  useCreateCategoryMutation,
  useDeleteCategoryMutation,
  useParticipantCategoriesQuery,
  useUpdateCategoryMutation,
} from '../hooks/use-participants';
import type { ParticipantCategoryRecord } from '../api/participant-types';
import { useToast } from '@/components/providers/toast-provider';

interface ParticipantCategoryManagerProps {
  open: boolean;
  onClose: () => void;
  conferenceEditionId: string;
  canManage: boolean;
}

const PRESET_COLORS = ['#2563eb', '#059669', '#7c3aed', '#d97706', '#dc2626', '#0891b2', '#475569'];

export function ParticipantCategoryManager({
  open,
  onClose,
  conferenceEditionId,
  canManage,
}: ParticipantCategoryManagerProps) {
  const { notify } = useToast();
  const [search, setSearch] = useState('');
  const { data: categories = [], isLoading } = useParticipantCategoriesQuery(conferenceEditionId, {
    includeInactive: true,
    search: search.trim() || undefined,
  });

  const createMutation = useCreateCategoryMutation(conferenceEditionId);
  const updateMutation = useUpdateCategoryMutation(conferenceEditionId);
  const deleteMutation = useDeleteCategoryMutation(conferenceEditionId);

  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newColor, setNewColor] = useState(PRESET_COLORS[0]);
  const [newOrder, setNewOrder] = useState('0');
  const [formError, setFormError] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editColor, setEditColor] = useState(PRESET_COLORS[0]);
  const [editOrder, setEditOrder] = useState('0');

  if (!open) return null;

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!newName.trim()) {
      setFormError('Category name is required.');
      return;
    }
    try {
      await createMutation.mutateAsync({
        name: newName.trim(),
        description: newDescription.trim() || null,
        color: newColor,
        displayOrder: Number(newOrder) || 0,
      });
      setNewName('');
      setNewDescription('');
      setNewOrder('0');
      notify('Participant category created.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create category.');
    }
  };

  const startEdit = (cat: ParticipantCategoryRecord) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditDescription(cat.description ?? '');
    setEditColor(cat.color ?? PRESET_COLORS[0]);
    setEditOrder(String(cat.displayOrder));
  };

  const handleSaveEdit = async (categoryId: string) => {
    if (!editName.trim()) return;
    try {
      await updateMutation.mutateAsync({
        categoryId,
        input: {
          name: editName.trim(),
          description: editDescription.trim() || null,
          color: editColor,
          displayOrder: Number(editOrder) || 0,
        },
      });
      setEditingId(null);
      notify('Category updated.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update category.');
    }
  };

  const handleToggleActive = async (cat: ParticipantCategoryRecord) => {
    try {
      await updateMutation.mutateAsync({
        categoryId: cat.id,
        input: { isActive: !cat.isActive },
      });
      notify(cat.isActive ? `Category "${cat.name}" deactivated.` : `Category "${cat.name}" activated.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update category status.');
    }
  };

  const handleDelete = async (cat: ParticipantCategoryRecord) => {
    try {
      await deleteMutation.mutateAsync(cat.id);
      notify(`Category "${cat.name}" deleted.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not delete category.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-manager-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 75,
        backgroundColor: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(2px)',
        display: 'grid',
        placeItems: 'center',
        padding: '16px',
      }}
    >
      <section
        style={{
          width: 'min(740px, 100%)',
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          boxShadow: '0 24px 48px -12px rgba(15, 23, 42, 0.25)',
          overflow: 'hidden',
        }}
      >
        <header
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '18px 24px',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                backgroundColor: '#eef2ff',
                color: '#4338ca',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <Tag size={18} />
            </div>
            <div>
              <h2 id="category-manager-title" style={{ margin: 0, fontSize: '1.1rem', color: '#0f172a' }}>
                Participant Categories
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                Configure categories for this conference edition. Categories never grant admin roles.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close category manager"
            className="button"
            style={{ padding: '6px', borderRadius: '8px' }}
          >
            <X size={18} />
          </button>
        </header>

        <div style={{ padding: '20px 24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {canManage && (
            <form
              onSubmit={handleCreate}
              style={{
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <strong style={{ fontSize: '0.85rem', color: '#1e293b' }}>Add New Category</strong>
              {formError && <p role="alert" className="form-error" style={{ margin: 0 }}>{formError}</p>}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                <div>
                  <label className="field-label" htmlFor="new-cat-name">Category Name *</label>
                  <input
                    id="new-cat-name"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Research Scholar, VIP, Speaker"
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="new-cat-desc">Description</label>
                  <input
                    id="new-cat-desc"
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder="Optional notes"
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                  />
                </div>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-end' }}>
                  <div style={{ width: '80px' }}>
                    <label className="field-label" htmlFor="new-cat-order">Order</label>
                    <input
                      id="new-cat-order"
                      type="number"
                      min={0}
                      value={newOrder}
                      onChange={(e) => setNewOrder(e.target.value)}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <span className="field-label" style={{ display: 'block', marginBottom: '6px' }}>Badge Color</span>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', height: '34px' }}>
                      {PRESET_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setNewColor(c)}
                          aria-label={`Select color ${c}`}
                          style={{
                            width: '20px',
                            height: '20px',
                            borderRadius: '50%',
                            backgroundColor: c,
                            border: newColor === c ? '2px solid #0f172a' : '2px solid transparent',
                            cursor: 'pointer',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="button button--primary" disabled={createMutation.isPending}>
                  {createMutation.isPending ? <LoaderCircle size={15} className="spin" /> : <Plus size={15} />}
                  Add Category
                </button>
              </div>
            </form>
          )}

          {/* Search Bar */}
          <div style={{ position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search configured categories..."
              aria-label="Search participant categories"
              style={{
                width: '100%',
                padding: '8px 12px 8px 34px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                fontSize: '0.85rem',
              }}
            />
          </div>

          {/* List */}
          {isLoading ? (
            <div style={{ padding: '24px', textAlign: 'center', color: '#64748b' }}>Loading categories…</div>
          ) : categories.length === 0 ? (
            <div style={{ padding: '32px', textAlign: 'center', color: '#64748b', backgroundColor: '#f8fafc', borderRadius: '10px', border: '1px dashed #cbd5e1' }}>
              No participant categories configured yet. Add your first category above (e.g. Delegate, Student, Faculty, Speaker, VIP).
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  style={{
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '12px 14px',
                    backgroundColor: cat.isActive ? '#ffffff' : '#f8fafc',
                    opacity: cat.isActive ? 1 : 0.78,
                  }}
                >
                  {editingId === cat.id ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 70px', gap: '8px' }}>
                        <input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="Category name"
                          style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                        />
                        <input
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          placeholder="Description"
                          style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                        />
                        <input
                          type="number"
                          value={editOrder}
                          onChange={(e) => setEditOrder(e.target.value)}
                          style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
                        />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          {PRESET_COLORS.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setEditColor(c)}
                              style={{
                                width: '18px',
                                height: '18px',
                                borderRadius: '50%',
                                backgroundColor: c,
                                border: editColor === c ? '2px solid #0f172a' : '2px solid transparent',
                                cursor: 'pointer',
                              }}
                            />
                          ))}
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button type="button" className="button" onClick={() => setEditingId(null)}>Cancel</button>
                          <button type="button" className="button button--primary" onClick={() => handleSaveEdit(cat.id)}>
                            <Check size={14} /> Save
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span
                          style={{
                            width: '10px',
                            height: '10px',
                            borderRadius: '50%',
                            backgroundColor: cat.color || '#475569',
                            flexShrink: 0,
                          }}
                        />
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <strong style={{ fontSize: '0.9rem', color: '#0f172a' }}>{cat.name}</strong>
                            <span
                              style={{
                                fontSize: '0.7rem',
                                padding: '2px 7px',
                                borderRadius: '999px',
                                fontWeight: 600,
                                backgroundColor: cat.isActive ? '#dcfce7' : '#f1f5f9',
                                color: cat.isActive ? '#166534' : '#64748b',
                              }}
                            >
                              {cat.isActive ? 'Active' : 'Inactive'}
                            </span>
                            <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                              {cat.participantCount} {cat.participantCount === 1 ? 'participant' : 'participants'}
                            </span>
                          </div>
                          {cat.description && (
                            <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: '#64748b' }}>{cat.description}</p>
                          )}
                        </div>
                      </div>

                      {canManage && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <button
                            type="button"
                            className="button"
                            onClick={() => startEdit(cat)}
                            style={{ padding: '5px 9px', fontSize: '0.78rem' }}
                          >
                            <Edit2 size={13} /> Edit
                          </button>
                          <button
                            type="button"
                            className="button"
                            onClick={() => handleToggleActive(cat)}
                            style={{ padding: '5px 9px', fontSize: '0.78rem' }}
                          >
                            {cat.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          {cat.participantCount === 0 && (
                            <button
                              type="button"
                              className="button"
                              onClick={() => handleDelete(cat)}
                              aria-label={`Delete ${cat.name}`}
                              style={{ padding: '5px 8px', color: '#dc2626', borderColor: '#fecaca' }}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
