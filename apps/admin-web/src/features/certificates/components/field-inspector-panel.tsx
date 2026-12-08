'use client';

import { useEffect, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Copy,
  Eye,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  CertificateFieldConfig,
  CertificateFieldSource,
  CertificateFontDefinition,
  CertificateFontFamilyKey,
  CertificateFontWeight,
  CertificateOverflowPolicy,
  CertificateTextAlign,
  CertificateVerticalAlign,
} from '../api/certificate-types';

interface FieldInspectorPanelProps {
  selectedField: CertificateFieldConfig | null;
  fieldRegistry: CertificateFieldSource[];
  fonts: CertificateFontDefinition[];
  readOnly?: boolean;
  onAddDefaultField: (sourceKey?: string) => void;
  onUpdateField: (fieldId: string, patch: Partial<CertificateFieldConfig>, commitHistory?: boolean) => void;
  onDuplicateField: (fieldId: string) => void;
  onRequestDeleteField: (fieldId: string) => void;
}

export function FieldInspectorPanel({
  selectedField,
  fieldRegistry,
  fonts,
  readOnly = false,
  onAddDefaultField,
  onUpdateField,
  onDuplicateField,
  onRequestDeleteField,
}: FieldInspectorPanelProps) {
  const [snapshotOnSelect, setSnapshotOnSelect] = useState<CertificateFieldConfig | null>(null);
  const [longPreview, setLongPreview] = useState(false);

  useEffect(() => {
    setSnapshotOnSelect(selectedField ? { ...selectedField } : null);
    setLongPreview(false);
    // Only reset snapshot when switching which field is selected
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedField?.id]);

  if (!selectedField) {
    return (
      <aside className="w-full lg:w-80 shrink-0 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm space-y-4">
        <div>
          <h2 className="text-sm font-bold text-zinc-900">Field Inspector</h2>
          <p className="text-xs text-zinc-500 mt-1">
            Select a field on the certificate canvas to edit typography, position, and data binding, or add a new dynamic field below.
          </p>
        </div>

        {!readOnly && (
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Quick Add Field
            </div>
            <div className="grid grid-cols-1 gap-1.5 max-h-96 overflow-y-auto pr-1">
              {fieldRegistry.map((source) => (
                <button
                  key={source.sourceKey}
                  type="button"
                  onClick={() => onAddDefaultField(source.sourceKey)}
                  className="flex items-center justify-between rounded-lg border border-zinc-200 px-3 py-2 text-left text-xs hover:border-indigo-300 hover:bg-indigo-50/40 transition"
                >
                  <div>
                    <div className="font-semibold text-zinc-800">{source.label}</div>
                    <div className="text-[11px] text-zinc-500 font-mono">{source.sourceKey}</div>
                  </div>
                  <Plus className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>
    );
  }

  const activeFontDef = fonts.find((f) => f.key === selectedField.fontFamily) ?? fonts[0];
  const activeSource = fieldRegistry.find((s) => s.sourceKey === selectedField.sourceKey);
  const previewString =
    selectedField.fieldType === 'STATIC_TEXT' || selectedField.sourceKey === 'custom.staticText'
      ? selectedField.staticText || 'Custom Static Text'
      : longPreview
        ? activeSource?.longSampleValue ?? 'Long Sample Name Preview'
        : activeSource?.sampleValue ?? 'Sample Preview';

  const update = (patch: Partial<CertificateFieldConfig>, commit = true) => {
    if (readOnly) return;
    onUpdateField(selectedField.id, patch, commit);
  };

  return (
    <aside className="w-full lg:w-84 shrink-0 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm space-y-5 max-h-[82vh] overflow-y-auto">
      <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
        <div>
          <h2 className="text-sm font-bold text-zinc-900">Field Properties</h2>
          <p className="text-[11px] text-zinc-500 font-mono">{selectedField.id}</p>
        </div>
        {!readOnly && (
          <div className="flex items-center gap-1">
            {snapshotOnSelect && (
              <button
                type="button"
                title="Revert changes to this field"
                onClick={() => update(snapshotOnSelect, true)}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              title="Duplicate field"
              onClick={() => onDuplicateField(selectedField.id)}
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Delete field"
              onClick={() => onRequestDeleteField(selectedField.id)}
              className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* SECTION: CONTENT */}
      <section className="space-y-3">
        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
          Content
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-700 mb-1">
            Data Source
          </label>
          <select
            disabled={readOnly}
            value={selectedField.sourceKey}
            onChange={(e) => {
              const key = e.target.value;
              const def = fieldRegistry.find((f) => f.sourceKey === key);
              update({
                sourceKey: key,
                fieldType: key === 'custom.staticText' ? 'STATIC_TEXT' : 'DYNAMIC',
                label: def?.label ?? selectedField.label,
              });
            }}
            className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900"
          >
            {fieldRegistry.map((src) => (
              <option key={src.sourceKey} value={src.sourceKey}>
                [{src.category}] {src.label}
              </option>
            ))}
          </select>
          {activeSource && (
            <p className="mt-1 text-[11px] text-zinc-500">{activeSource.description}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-700 mb-1">
            Admin Label
          </label>
          <input
            type="text"
            disabled={readOnly}
            value={selectedField.label}
            maxLength={120}
            onChange={(e) => update({ label: e.target.value })}
            className="w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs text-zinc-900"
          />
        </div>

        {selectedField.sourceKey === 'custom.staticText' && (
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Static Text
            </label>
            <textarea
              rows={2}
              disabled={readOnly}
              maxLength={500}
              value={selectedField.staticText ?? ''}
              onChange={(e) => update({ staticText: e.target.value })}
              className="w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs text-zinc-900"
            />
          </div>
        )}

        <div className="flex items-center justify-between text-xs">
          <label className="flex items-center gap-2 text-zinc-700">
            <input
              type="checkbox"
              disabled={readOnly}
              checked={selectedField.visible}
              onChange={(e) => update({ visible: e.target.checked })}
            />
            Visible on certificate
          </label>
          <label className="flex items-center gap-2 text-zinc-700">
            <input
              type="checkbox"
              disabled={readOnly}
              checked={selectedField.optional}
              onChange={(e) => update({ optional: e.target.checked })}
            />
            Optional value
          </label>
        </div>
      </section>

      {/* SECTION: TYPOGRAPHY */}
      <section className="space-y-3 border-t border-zinc-100 pt-4">
        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
          Typography (Bundled Fonts)
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-700 mb-1">
            Font Family
          </label>
          <select
            disabled={readOnly}
            value={selectedField.fontFamily}
            onChange={(e) => {
              const nextKey = e.target.value as CertificateFontFamilyKey;
              const def = fonts.find((f) => f.key === nextKey);
              const supported = def?.weights.some((w) => w.weight === selectedField.fontWeight);
              update({
                fontFamily: nextKey,
                fontWeight: supported ? selectedField.fontWeight : 400,
              });
            }}
            className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900"
          >
            {fonts.map((font) => (
              <option key={font.key} value={font.key}>
                {font.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
              Size (pt)
            </label>
            <input
              type="number"
              min={6}
              max={200}
              disabled={readOnly}
              value={selectedField.fontSize}
              onChange={(e) =>
                update({ fontSize: Math.min(200, Math.max(6, Number(e.target.value) || 12)) })
              }
              className="w-full rounded-lg border border-zinc-200 px-2 py-1.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
              Weight
            </label>
            <select
              disabled={readOnly}
              value={selectedField.fontWeight}
              onChange={(e) => update({ fontWeight: Number(e.target.value) as CertificateFontWeight })}
              className="w-full rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs"
            >
              {(activeFontDef?.weights ?? []).map((w) => (
                <option key={w.weight} value={w.weight}>
                  {w.weight}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
              Line Ht
            </label>
            <input
              type="number"
              step="0.05"
              min={0.8}
              max={3.0}
              disabled={readOnly}
              value={selectedField.lineHeight}
              onChange={(e) =>
                update({
                  lineHeight: Math.min(3, Math.max(0.8, Number(e.target.value) || 1.25)),
                })
              }
              className="w-full rounded-lg border border-zinc-200 px-2 py-1.5 text-xs"
            />
          </div>
        </div>
      </section>

      {/* SECTION: COLOR AND ALIGNMENT */}
      <section className="space-y-3 border-t border-zinc-100 pt-4">
        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
          Color &amp; Alignment
        </div>

        <div className="flex items-center gap-2">
          <input
            type="color"
            disabled={readOnly}
            value={selectedField.color}
            onChange={(e) => update({ color: e.target.value.toUpperCase() })}
            className="h-8 w-10 cursor-pointer rounded border border-zinc-200 bg-white p-0.5"
          />
          <input
            type="text"
            disabled={readOnly}
            value={selectedField.color}
            maxLength={7}
            onChange={(e) => {
              const val = e.target.value.toUpperCase();
              if (/^#[0-9A-F]{0,6}$/.test(val)) {
                update({ color: val.length === 7 ? val : selectedField.color });
              }
            }}
            className="flex-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-mono"
          />
        </div>
        <p className="text-[11px] text-zinc-500">
          Solid color rendering enforced for exact PDF parity (gradient text fills disabled).
        </p>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="text-[11px] font-semibold text-zinc-700 mb-1">Horizontal</div>
            <div className="inline-flex rounded-lg border border-zinc-200 p-0.5">
              {(['LEFT', 'CENTER', 'RIGHT'] as CertificateTextAlign[]).map((align) => {
                const Icon =
                  align === 'LEFT' ? AlignLeft : align === 'RIGHT' ? AlignRight : AlignCenter;
                return (
                  <button
                    key={align}
                    type="button"
                    disabled={readOnly}
                    onClick={() => update({ textAlign: align })}
                    className={`rounded-md p-1.5 ${
                      selectedField.textAlign === align
                        ? 'bg-indigo-600 text-white'
                        : 'text-zinc-600 hover:bg-zinc-100'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold text-zinc-700 mb-1">Vertical</div>
            <select
              disabled={readOnly}
              value={selectedField.verticalAlign}
              onChange={(e) => update({ verticalAlign: e.target.value as CertificateVerticalAlign })}
              className="w-full rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-xs"
            >
              <option value="TOP">Top</option>
              <option value="MIDDLE">Middle</option>
              <option value="BOTTOM">Bottom</option>
            </select>
          </div>
        </div>
      </section>

      {/* SECTION: LAYOUT */}
      <section className="space-y-3 border-t border-zinc-100 pt-4">
        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
          Normalized Layout (0–100%)
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <label className="block text-[11px] text-zinc-600 mb-0.5">X (%)</label>
            <input
              type="number"
              step="0.5"
              min={0}
              max={100}
              disabled={readOnly}
              value={Number((selectedField.x * 100).toFixed(2))}
              onChange={(e) => {
                const x = Math.min(1 - selectedField.width, Math.max(0, (Number(e.target.value) || 0) / 100));
                update({ x: Number(x.toFixed(4)) });
              }}
              className="w-full rounded-lg border border-zinc-200 px-2 py-1"
            />
          </div>
          <div>
            <label className="block text-[11px] text-zinc-600 mb-0.5">Y (%)</label>
            <input
              type="number"
              step="0.5"
              min={0}
              max={100}
              disabled={readOnly}
              value={Number((selectedField.y * 100).toFixed(2))}
              onChange={(e) => {
                const y = Math.min(1 - selectedField.height, Math.max(0, (Number(e.target.value) || 0) / 100));
                update({ y: Number(y.toFixed(4)) });
              }}
              className="w-full rounded-lg border border-zinc-200 px-2 py-1"
            />
          </div>
          <div>
            <label className="block text-[11px] text-zinc-600 mb-0.5">Width (%)</label>
            <input
              type="number"
              step="0.5"
              min={5}
              max={100}
              disabled={readOnly}
              value={Number((selectedField.width * 100).toFixed(2))}
              onChange={(e) => {
                const w = Math.min(1 - selectedField.x, Math.max(0.05, (Number(e.target.value) || 5) / 100));
                update({ width: Number(w.toFixed(4)), maxWidth: Number(w.toFixed(4)) });
              }}
              className="w-full rounded-lg border border-zinc-200 px-2 py-1"
            />
          </div>
          <div>
            <label className="block text-[11px] text-zinc-600 mb-0.5">Height (%)</label>
            <input
              type="number"
              step="0.5"
              min={3}
              max={100}
              disabled={readOnly}
              value={Number((selectedField.height * 100).toFixed(2))}
              onChange={(e) => {
                const h = Math.min(1 - selectedField.y, Math.max(0.03, (Number(e.target.value) || 3) / 100));
                update({ height: Number(h.toFixed(4)) });
              }}
              className="w-full rounded-lg border border-zinc-200 px-2 py-1"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-700 mb-1">
            Overflow Policy
          </label>
          <select
            disabled={readOnly}
            value={selectedField.overflowPolicy}
            onChange={(e) =>
              update({ overflowPolicy: e.target.value as CertificateOverflowPolicy })
            }
            className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="WRAP_AND_SHRINK">Wrap &amp; Auto-shrink (Recommended)</option>
            <option value="AUTO_SHRINK">Single-line Auto-shrink</option>
            <option value="WRAP">Wrap only</option>
          </select>
        </div>
      </section>

      {/* SECTION: PREVIEW */}
      <section className="space-y-2 border-t border-zinc-100 pt-4">
        <div className="flex items-center justify-between">
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1">
            <Eye className="h-3.5 w-3.5" /> Field Preview
          </div>
          <button
            type="button"
            onClick={() => setLongPreview((v) => !v)}
            className="text-[11px] font-semibold text-indigo-600 hover:underline"
          >
            {longPreview ? 'Standard sample' : 'Test long name'}
          </button>
        </div>

        <div
          style={{
            fontFamily: activeFontDef?.cssFamily ?? 'CertDejaVuSerif, serif',
            fontWeight: selectedField.fontWeight,
            color: selectedField.color,
            textAlign: selectedField.textAlign.toLowerCase() as 'left' | 'center' | 'right',
          }}
          className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-sm break-words"
        >
          {previewString}
        </div>
      </section>
    </aside>
  );
}
