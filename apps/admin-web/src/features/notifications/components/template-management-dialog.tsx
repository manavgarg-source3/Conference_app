'use client';

import { useState } from 'react';
import { X, Plus, Trash2, Edit3, Check, FileText } from 'lucide-react';
import type { NotificationTemplateRecord, CreateTemplateInput, NotificationCategory } from '../api/notification-types';

interface TemplateManagementDialogProps {
  templates: NotificationTemplateRecord[];
  isLoading: boolean;
  onClose: () => void;
  onCreate: (input: CreateTemplateInput) => Promise<void>;
  onUpdate: (id: string, input: Partial<CreateTemplateInput>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const VARIABLE_TAGS = [
  'participantName',
  'conferenceName',
  'sessionName',
  'sessionTime',
  'venue',
  'ticketReference',
  'category',
];

export function TemplateManagementDialog({
  templates,
  isLoading,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}: TemplateManagementDialogProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<NotificationCategory>('GENERAL');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setName('');
    setDescription('');
    setCategory('GENERAL');
    setTitle('');
    setBody('');
    setEditingId(null);
    setIsCreating(false);
    setError(null);
  };

  const startEdit = (template: NotificationTemplateRecord) => {
    setEditingId(template.id);
    setName(template.name);
    setDescription(template.description || '');
    setCategory(template.category);
    setTitle(template.title);
    setBody(template.body);
    setIsCreating(false);
    setError(null);
  };

  const insertVariable = (variable: string) => {
    setBody((prev) => `${prev} {{${variable}}}`);
  };

  const handleSave = async () => {
    if (!name.trim() || !title.trim() || !body.trim()) {
      setError('Template name, title, and body are required.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      if (editingId) {
        await onUpdate(editingId, {
          name,
          description: description || undefined,
          category,
          title,
          body,
        });
      } else {
        await onCreate({
          name,
          description: description || undefined,
          category,
          title,
          body,
          variables: VARIABLE_TAGS,
        });
      }
      resetForm();
    } catch (err: any) {
      setError(err?.message || 'Failed to save template');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="relative w-full max-w-4xl rounded-2xl bg-white p-6 shadow-2xl my-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-zinc-900">Notification Templates</h2>
              <p className="text-xs text-zinc-500">Reusable content blueprints with variable interpolation</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-12">
          {/* Template List */}
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">Templates ({templates.length})</span>
              {!isCreating && !editingId && (
                <button
                  type="button"
                  onClick={() => setIsCreating(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  <Plus className="h-3.5 w-3.5" /> New Blueprint
                </button>
              )}
            </div>

            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {isLoading ? (
                <div className="p-6 text-center text-xs text-zinc-500">Loading templates...</div>
              ) : templates.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-200 p-6 text-center text-xs text-zinc-500">
                  No templates created yet.
                </div>
              ) : (
                templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className={`rounded-xl border p-3.5 transition cursor-pointer ${
                      editingId === tpl.id
                        ? 'border-indigo-600 bg-indigo-50/40 shadow-sm'
                        : 'border-zinc-200 bg-white hover:border-zinc-300'
                    }`}
                    onClick={() => startEdit(tpl)}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-bold text-sm text-zinc-900">{tpl.name}</div>
                        <div className="text-xs text-zinc-500 line-clamp-1 mt-0.5">{tpl.description || tpl.title}</div>
                      </div>
                      <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-600">
                        {tpl.category}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs pt-2 border-t border-zinc-100">
                      <span className="text-zinc-400 font-mono text-[10px]">
                        {tpl.variables?.length || 0} variables
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            startEdit(tpl);
                          }}
                          className="text-zinc-500 hover:text-indigo-600 p-1"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm(`Delete template "${tpl.name}"?`)) {
                              void onDelete(tpl.id);
                            }
                          }}
                          className="text-zinc-500 hover:text-rose-600 p-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Form Pane (Create / Edit) */}
          <div className="md:col-span-7 rounded-xl border border-zinc-200 bg-zinc-50/50 p-5">
            {isCreating || editingId ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
                  <h3 className="font-bold text-sm text-zinc-900">
                    {editingId ? 'Edit Template Blueprint' : 'New Template Blueprint'}
                  </h3>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs font-semibold text-zinc-500 hover:text-zinc-700"
                  >
                    Cancel
                  </button>
                </div>

                {error && (
                  <div className="rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-700">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Template Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Session Starting Soon Reminder"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as NotificationCategory)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    >
                      <option value="GENERAL">General</option>
                      <option value="IMPORTANT_ANNOUNCEMENT">Important Announcement</option>
                      <option value="PROGRAMME_SCHEDULE">Programme Schedule</option>
                      <option value="SESSION_REMINDER">Session Reminder</option>
                      <option value="REGISTRATION">Registration</option>
                      <option value="TRANSPORT">Transport</option>
                      <option value="HELPDESK">Helpdesk</option>
                      <option value="VENUE">Venue</option>
                      <option value="CERTIFICATE">Certificate</option>
                      <option value="EMERGENCY">Emergency</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Description (Optional)</label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Internal purpose note"
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Notification Title</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Hello {{participantName}}"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-zinc-700">Notification Body</label>
                    <span className="text-[11px] text-zinc-500">Insert variable below</span>
                  </div>
                  <textarea
                    rows={4}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Write template message body..."
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-600 font-mono text-xs"
                  />
                </div>

                {/* Variable Token Click Bar */}
                <div>
                  <span className="block text-[11px] font-semibold text-zinc-500 mb-1.5 uppercase">
                    Available Personalization Tokens:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {VARIABLE_TAGS.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => insertVariable(tag)}
                        className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-mono font-medium text-indigo-700 hover:bg-indigo-100 transition"
                      >
                        +{`{{${tag}}}`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200">
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-lg border border-zinc-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handleSave()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 shadow-sm transition disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {editingId ? 'Update Blueprint' : 'Save Blueprint'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center p-8 text-center text-zinc-500">
                <FileText className="h-10 w-10 text-zinc-300 mb-2" />
                <p className="text-sm font-semibold text-zinc-700">Select or Create a Template</p>
                <p className="text-xs text-zinc-400 mt-1 max-w-xs">
                  Choose a template from the list on the left to edit, or click “New Blueprint” to create one.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
