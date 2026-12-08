'use client';

import { useState } from 'react';
import { Loader2, Plus, X } from 'lucide-react';
import type {
  CertificateRecipientType,
  CertificateTemplateSummary,
  CertificateTypeConfig,
  EligibilityRuleConfig,
  EligibilityRuleType,
} from '../api/certificate-types';

const ALL_RECIPIENT_TYPES: CertificateRecipientType[] = [
  'PARTICIPANT',
  'SPEAKER',
  'VOLUNTEER',
  'SESSION_CHAIR',
  'ORGANIZER',
];

const ALL_RULE_TYPES: Array<{ type: EligibilityRuleType; label: string; hasPercent?: boolean }> = [
  { type: 'ACTIVE_MEMBERSHIP', label: 'Active conference membership' },
  { type: 'EVENT_CHECKED_IN', label: 'Checked into event' },
  { type: 'MIN_ATTENDANCE_PERCENTAGE', label: 'Minimum session attendance %', hasPercent: true },
  { type: 'SPEAKER_CONFIRMED', label: 'Speaker status confirmed' },
  { type: 'SPEAKER_ASSIGNED_PUBLISHED_SESSION', label: 'Assigned to published session' },
  { type: 'SESSION_CHAIR_ASSIGNED', label: 'Assigned as session chair / track chair' },
  { type: 'VOLUNTEER_ACTIVE', label: 'Active volunteer assignment' },
  { type: 'VOLUNTEER_SHIFT_COMPLETED', label: 'Completed at least one volunteer shift' },
  { type: 'ORGANIZER_ROLE', label: 'Organizer / committee conference role' },
];

interface CertificateTypeDrawerProps {
  open: boolean;
  editingType: CertificateTypeConfig | null;
  templates: CertificateTemplateSummary[];
  onClose: () => void;
  onSave: (payload: {
    editingId?: string;
    code: string;
    name: string;
    description: string | null;
    applicableRecipientTypes: CertificateRecipientType[];
    defaultTemplateId: string | null;
    eligibilityPolicy: { mode: 'ALL' | 'ANY'; rules: EligibilityRuleConfig[] };
    isActive: boolean;
    allowMultipleIssuances: boolean;
    allowReissue: boolean;
  }) => Promise<void>;
}

export function CertificateTypeDrawer({
  open,
  editingType,
  templates,
  onClose,
  onSave,
}: CertificateTypeDrawerProps) {
  const [code, setCode] = useState(editingType?.code ?? '');
  const [name, setName] = useState(editingType?.name ?? '');
  const [description, setDescription] = useState(editingType?.description ?? '');
  const [recipientTypes, setRecipientTypes] = useState<CertificateRecipientType[]>(
    editingType?.applicableRecipientTypes ?? ['PARTICIPANT']
  );
  const [defaultTemplateId, setDefaultTemplateId] = useState<string>(
    editingType?.defaultTemplateId ?? ''
  );
  const [mode, setMode] = useState<'ALL' | 'ANY'>(
    editingType?.eligibilityPolicy.mode ?? 'ALL'
  );
  const [rules, setRules] = useState<EligibilityRuleConfig[]>(
    editingType?.eligibilityPolicy.rules ?? [{ type: 'ACTIVE_MEMBERSHIP' }]
  );
  const [isActive, setIsActive] = useState(editingType?.isActive ?? true);
  const [allowMultipleIssuances, setAllowMultipleIssuances] = useState(
    editingType?.allowMultipleIssuances ?? false
  );
  const [allowReissue, setAllowReissue] = useState(editingType?.allowReissue ?? true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const toggleRecipientType = (rt: CertificateRecipientType) => {
    setRecipientTypes((prev) =>
      prev.includes(rt)
        ? prev.length > 1
          ? prev.filter((item) => item !== rt)
          : prev
        : [...prev, rt]
    );
  };

  const toggleRule = (type: EligibilityRuleType) => {
    setRules((prev) => {
      const exists = prev.some((r) => r.type === type);
      if (exists) {
        return prev.length > 1 ? prev.filter((r) => r.type !== type) : prev;
      }
      return type === 'MIN_ATTENDANCE_PERCENTAGE'
        ? [...prev, { type, minPercent: 75 }]
        : [...prev, { type }];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      await onSave({
        editingId: editingType?.id,
        code: code.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_'),
        name: name.trim(),
        description: description.trim() || null,
        applicableRecipientTypes: recipientTypes,
        defaultTemplateId: defaultTemplateId || null,
        eligibilityPolicy: { mode, rules },
        isActive,
        allowMultipleIssuances,
        allowReissue,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save certificate type.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-zinc-900">
              {editingType ? `Edit ${editingType.name}` : 'Create Custom Certificate Type'}
            </h2>
            <p className="text-xs text-zinc-500">
              Configure recipient roles, default template, and eligibility policy.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {errorMsg ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {errorMsg}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Code
              </label>
              <input
                type="text"
                required
                disabled={Boolean(editingType)}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="BEST_PAPER"
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm font-mono disabled:bg-zinc-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Display Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Best Paper Award"
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Applicable Recipient Types
            </label>
            <div className="flex flex-wrap gap-2">
              {ALL_RECIPIENT_TYPES.map((rt) => {
                const active = recipientTypes.includes(rt);
                return (
                  <button
                    key={rt}
                    type="button"
                    onClick={() => toggleRecipientType(rt)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      active
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                        : 'border-zinc-200 bg-white text-zinc-600'
                    }`}
                  >
                    {rt.replace('_', ' ')}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Default Active Template (optional)
            </label>
            <select
              value={defaultTemplateId}
              onChange={(e) => setDefaultTemplateId(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
            >
              <option value="">None (choose manually per batch)</option>
              {templates
                .filter((t) => t.status === 'ACTIVE')
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
            </select>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-800">Eligibility Rules</span>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as 'ALL' | 'ANY')}
                className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium"
              >
                <option value="ALL">Require ALL selected rules</option>
                <option value="ANY">Require ANY selected rule</option>
              </select>
            </div>

            <div className="space-y-2">
              {ALL_RULE_TYPES.map((ruleMeta) => {
                const current = rules.find((r) => r.type === ruleMeta.type);
                return (
                  <div key={ruleMeta.type} className="flex items-center justify-between gap-2 text-xs">
                    <label className="inline-flex items-center gap-2 text-zinc-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(current)}
                        onChange={() => toggleRule(ruleMeta.type)}
                        className="rounded border-zinc-300 text-indigo-600"
                      />
                      {ruleMeta.label}
                    </label>
                    {current && ruleMeta.hasPercent ? (
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={current.minPercent ?? 75}
                        onChange={(e) => {
                          const val = Math.max(1, Math.min(100, Number(e.target.value) || 1));
                          setRules((prev) =>
                            prev.map((r) =>
                              r.type === ruleMeta.type ? { ...r, minPercent: val } : r
                            )
                          );
                        }}
                        className="w-16 rounded-lg border border-zinc-200 bg-white px-2 py-0.5 text-right text-xs"
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 border-t border-zinc-200 pt-3 text-xs">
            <label className="flex items-center gap-2 text-zinc-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="rounded border-zinc-300 text-indigo-600"
              />
              Active for issuance
            </label>
            <label className="flex items-center gap-2 text-zinc-700 cursor-pointer">
              <input
                type="checkbox"
                checked={allowReissue}
                onChange={(e) => setAllowReissue(e.target.checked)}
                className="rounded border-zinc-300 text-indigo-600"
              />
              Permit authorized reissue (superseding active certificate)
            </label>
            <label className="flex items-center gap-2 text-zinc-700 cursor-pointer">
              <input
                type="checkbox"
                checked={allowMultipleIssuances}
                onChange={(e) => setAllowMultipleIssuances(e.target.checked)}
                className="rounded border-zinc-300 text-indigo-600"
              />
              Allow multiple concurrent issuances per person (special awards)
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              {editingType ? 'Save Changes' : 'Create Certificate Type'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
