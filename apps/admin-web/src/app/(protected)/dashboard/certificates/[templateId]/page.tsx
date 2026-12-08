'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  FileDown,
  MousePointerClick,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { useToast } from '@/components/providers/toast-provider';
import { certificateApi } from '@/features/certificates/api/certificate-api';
import type {
  CertificateFieldConfig,
  CertificatePdfPreviewMetadata,
} from '@/features/certificates/api/certificate-types';
import {
  CertificateCanvas,
  type DesignerPreviewMode,
} from '@/features/certificates/components/certificate-canvas';
import { CertificateStatusBadge } from '@/features/certificates/components/certificate-status-badge';
import { FieldInspectorPanel } from '@/features/certificates/components/field-inspector-panel';
import {
  useCertificateFieldRegistry,
  useCertificateFonts,
  useCertificateMutations,
  useCertificateTemplate,
} from '@/features/certificates/hooks/use-certificates';
import { ApiError } from '@/lib/api/client';

interface EditorSnapshot {
  title: string;
  description: string;
  backgroundAssetId: string | null;
  canvasWidthPx: number;
  canvasHeightPx: number;
  fields: CertificateFieldConfig[];
}

export default function CertificateDesignerPage() {
  const params = useParams<{ templateId: string }>();
  const templateId = params?.templateId;
  const router = useRouter();
  const { activeConference, accessToken, hasPermission } = useSession();
  const { notify } = useToast();

  const editionId = activeConference?.id;
  const canRead =
    hasPermission('certificate.template.read') || hasPermission('certificate.template.manage');
  const canManage = hasPermission('certificate.template.manage');

  const templateQuery = useCertificateTemplate(editionId, templateId);
  const registryQuery = useCertificateFieldRegistry(editionId);
  const fontsQuery = useCertificateFonts(editionId);
  const mutations = useCertificateMutations(editionId);

  const [draft, setDraft] = useState<EditorSnapshot | null>(null);
  const [loadedRevision, setLoadedRevision] = useState<number>(1);
  const [history, setHistory] = useState<CertificateFieldConfig[][]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [dirty, setDirty] = useState(false);
  const [revisionConflict, setRevisionConflict] = useState(false);

  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [showOverlays, setShowOverlays] = useState(true);
  const [previewMode, setPreviewMode] = useState<DesignerPreviewMode>('SAMPLE');
  const [clickToAddMode, setClickToAddMode] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [pdfMeta, setPdfMeta] = useState<CertificatePdfPreviewMetadata | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  const template = templateQuery.data;
  const fieldRegistry = registryQuery.data ?? [];
  const fonts = fontsQuery.data ?? [];
  const readOnly = !canManage || template?.status === 'ARCHIVED';

  // Hydrate designer state when template loads (only if not dirty)
  useEffect(() => {
    if (!template || !template.currentVersion) return;
    if (dirty && loadedRevision === template.revision) return;

    const initialFields = Array.isArray(template.currentVersion.fields)
      ? template.currentVersion.fields
      : [];

    setDraft({
      title: template.title,
      description: template.description ?? '',
      backgroundAssetId: template.currentVersion.backgroundAssetId,
      canvasWidthPx: template.currentVersion.canvasWidthPx,
      canvasHeightPx: template.currentVersion.canvasHeightPx,
      fields: initialFields,
    });
    setLoadedRevision(template.revision);
    setHistory([initialFields]);
    setHistoryIndex(0);
    setDirty(false);
    setRevisionConflict(false);
  }, [template, dirty, loadedRevision]);

  // Warn before closing/reloading tab with unsaved changes
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const resolvedSampleValues = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of fieldRegistry) map[item.sourceKey] = item.sampleValue;
    if (activeConference) {
      map['conference.name'] = activeConference.name;
      map['conference.edition'] = activeConference.editionCode;
    }
    return map;
  }, [fieldRegistry, activeConference]);

  const resolvedLongValues = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of fieldRegistry) map[item.sourceKey] = item.longSampleValue;
    if (activeConference) {
      map['conference.name'] = activeConference.name;
      map['conference.edition'] = activeConference.editionCode;
    }
    return map;
  }, [fieldRegistry, activeConference]);

  if (!canRead) {
    return (
      <div className="p-8 text-center">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-rose-500" />
        <p className="text-sm text-zinc-600">You lack permission to view certificate templates.</p>
      </div>
    );
  }

  if (templateQuery.isLoading || !draft || !template) {
    return (
      <div className="p-8 text-center text-sm text-zinc-500">
        Loading visual certificate designer...
      </div>
    );
  }

  const pushHistory = (nextFields: CertificateFieldConfig[]) => {
    const sliced = history.slice(0, historyIndex + 1);
    const updated = [...sliced, nextFields].slice(-50);
    setHistory(updated);
    setHistoryIndex(updated.length - 1);
  };

  const handleUndo = () => {
    if (historyIndex <= 0) return;
    const nextIdx = historyIndex - 1;
    setHistoryIndex(nextIdx);
    setDraft((prev) => (prev ? { ...prev, fields: history[nextIdx] ?? [] } : prev));
    setDirty(true);
  };

  const handleRedo = () => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    setHistoryIndex(nextIdx);
    setDraft((prev) => (prev ? { ...prev, fields: history[nextIdx] ?? [] } : prev));
    setDirty(true);
  };

  const createFieldFromSource = (
    sourceKey = 'recipient.fullName',
    xNorm = 0.2,
    yNorm = 0.42
  ): CertificateFieldConfig => {
    const def = fieldRegistry.find((f) => f.sourceKey === sourceKey);
    return {
      id: `fld_${Math.random().toString(36).slice(2, 10)}`,
      sourceKey,
      label: def?.label ?? 'Certificate Field',
      fieldType: sourceKey === 'custom.staticText' ? 'STATIC_TEXT' : 'DYNAMIC',
      staticText: sourceKey === 'custom.staticText' ? 'Awarded with distinction' : null,
      x: xNorm,
      y: yNorm,
      width: 0.6,
      height: 0.08,
      maxWidth: 0.6,
      zIndex: draft.fields.length + 1,
      fontFamily: sourceKey.includes('number') || sourceKey.includes('registrationId') ? 'DEJAVU_MONO' : 'DEJAVU_SERIF',
      fontSize: sourceKey === 'recipient.fullName' ? 42 : 24,
      fontWeight: sourceKey === 'recipient.fullName' ? 700 : 400,
      lineHeight: 1.25,
      textAlign: 'CENTER',
      verticalAlign: 'MIDDLE',
      color: '#172337',
      gradient: null,
      overflowPolicy: 'WRAP_AND_SHRINK',
      autoShrink: true,
      visible: true,
      optional: false,
    };
  };

  const handleAddField = (sourceKey = 'recipient.fullName', xNorm = 0.2, yNorm = 0.42) => {
    if (readOnly) return;
    const newField = createFieldFromSource(sourceKey, xNorm, yNorm);
    const nextFields = [...draft.fields, newField];
    setDraft({ ...draft, fields: nextFields });
    pushHistory(nextFields);
    setSelectedFieldId(newField.id);
    setClickToAddMode(false);
    setDirty(true);
  };

  const handleUpdateField = (
    fieldId: string,
    patch: Partial<CertificateFieldConfig>,
    commitHistory = true
  ) => {
    if (readOnly) return;
    const nextFields = draft.fields.map((f) => (f.id === fieldId ? { ...f, ...patch } : f));
    setDraft({ ...draft, fields: nextFields });
    setDirty(true);
    if (commitHistory) pushHistory(nextFields);
  };

  const handleDuplicateField = (fieldId: string) => {
    if (readOnly) return;
    const src = draft.fields.find((f) => f.id === fieldId);
    if (!src) return;
    const copy: CertificateFieldConfig = {
      ...src,
      id: `fld_${Math.random().toString(36).slice(2, 10)}`,
      label: `${src.label} (Copy)`,
      x: Math.min(1 - src.width, Number((src.x + 0.02).toFixed(4))),
      y: Math.min(1 - src.height, Number((src.y + 0.02).toFixed(4))),
      zIndex: draft.fields.length + 1,
    };
    const nextFields = [...draft.fields, copy];
    setDraft({ ...draft, fields: nextFields });
    pushHistory(nextFields);
    setSelectedFieldId(copy.id);
    setDirty(true);
  };

  const handleDeleteField = (fieldId: string) => {
    if (readOnly) return;
    const nextFields = draft.fields.filter((f) => f.id !== fieldId);
    setDraft({ ...draft, fields: nextFields });
    pushHistory(nextFields);
    if (selectedFieldId === fieldId) setSelectedFieldId(null);
    setDeleteConfirmId(null);
    setDirty(true);
  };

  const handleReplaceBackground = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || readOnly || !editionId) return;
    try {
      const asset = await mutations.uploadAsset.mutateAsync({ kind: 'BACKGROUND', file });
      setDraft({
        ...draft,
        backgroundAssetId: asset.id,
        canvasWidthPx: asset.widthPx,
        canvasHeightPx: asset.heightPx,
      });
      setDirty(true);
      notify(`Background replaced (${asset.widthPx}x${asset.heightPx}px). Click Save to persist.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Background upload failed.');
    }
  };

  const handleSave = async (): Promise<boolean> => {
    if (!templateId || readOnly) return false;
    try {
      const updated = await mutations.updateTemplate.mutateAsync({
        templateId,
        input: {
          title: draft.title.trim(),
          description: draft.description.trim() || null,
          backgroundAssetId: draft.backgroundAssetId,
          fields: draft.fields,
          expectedRevision: loadedRevision,
        },
      });
      setLoadedRevision(updated.revision);
      setDirty(false);
      setRevisionConflict(false);
      notify(`Template saved (v${updated.latestVersionNumber}, rev ${updated.revision}).`);
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.code === 'REVISION_CONFLICT') {
        setRevisionConflict(true);
      }
      notify(err instanceof Error ? err.message : 'Failed to save template.');
      return false;
    }
  };

  const handleActivate = async () => {
    if (!templateId || readOnly) return;
    if (dirty) {
      const saved = await handleSave();
      if (!saved) return;
    }
    try {
      const activated = await mutations.activateTemplate.mutateAsync(templateId);
      setLoadedRevision(activated.revision);
      setDirty(false);
      notify(`Template "${activated.title}" activated.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Cannot activate template.');
    }
  };

  const handlePdfProof = async () => {
    if (!accessToken || !editionId || !templateId) return;
    if (dirty) {
      const saved = await handleSave();
      if (!saved) return;
    }
    setExportingPdf(true);
    try {
      const longNameMode = previewMode === 'LONG_NAME';
      const [meta, { blob }] = await Promise.all([
        certificateApi.previewPdfMetadata(accessToken, editionId, templateId, { longNameMode }),
        certificateApi.downloadPreviewPdf(accessToken, editionId, templateId, { longNameMode }),
      ]);
      setPdfMeta(meta);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      notify(`PDF proof rendered (${meta.pdfByteLength} bytes, v${meta.versionNumber}).`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'PDF proof failed.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleBack = () => {
    if (dirty && !window.confirm('You have unsaved template changes. Leave without saving?')) {
      return;
    }
    router.push('/dashboard/certificates');
  };

  const selectedField = draft.fields.find((f) => f.id === selectedFieldId) ?? null;

  return (
    <div className="space-y-4" data-testid="certificate-designer-page">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>

          <input
            type="text"
            disabled={readOnly}
            value={draft.title}
            onChange={(e) => {
              setDraft({ ...draft, title: e.target.value });
              setDirty(true);
            }}
            aria-label="Template Title"
            className="min-w-[200px] max-w-xs rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-bold text-zinc-900 hover:border-zinc-200 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />

          <CertificateStatusBadge status={template.status} />

          <span className="text-xs font-medium text-zinc-500">
            v{template.latestVersionNumber} ·{' '}
            {mutations.updateTemplate.isPending ? (
              <span className="text-indigo-600">Saving...</span>
            ) : revisionConflict ? (
              <span className="text-rose-600 font-semibold">Conflict</span>
            ) : dirty ? (
              <span className="text-amber-700 font-semibold">Unsaved changes</span>
            ) : (
              <span className="text-emerald-700">Saved</span>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!readOnly && (
            <>
              <button
                type="button"
                title="Undo"
                disabled={historyIndex <= 0}
                onClick={handleUndo}
                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-700 hover:bg-zinc-50 disabled:opacity-40"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Redo"
                disabled={historyIndex >= history.length - 1}
                onClick={handleRedo}
                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-700 hover:bg-zinc-50 disabled:opacity-40"
              >
                <Redo2 className="h-4 w-4" />
              </button>
            </>
          )}

          <div className="inline-flex items-center rounded-lg border border-zinc-200 bg-zinc-50 px-1 py-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))}
              className="p-1 text-zinc-600 hover:text-zinc-900"
              title="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 min-w-[48px] text-center">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
              className="p-1 text-zinc-600 hover:text-zinc-900"
              title="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="p-1 text-zinc-500 hover:text-zinc-900"
              title="Reset zoom"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowOverlays((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            {showOverlays ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            Overlays
          </button>

          <select
            aria-label="Preview mode"
            value={previewMode}
            onChange={(e) => setPreviewMode(e.target.value as DesignerPreviewMode)}
            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-700"
          >
            <option value="DESIGN">Field Keys</option>
            <option value="SAMPLE">Live Sample</option>
            <option value="LONG_NAME">Long Name Stress Test</option>
          </select>

          <button
            type="button"
            disabled={exportingPdf || !draft.backgroundAssetId}
            onClick={() => void handlePdfProof()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
          >
            <FileDown className="h-3.5 w-3.5" />
            {exportingPdf ? 'Rendering PDF...' : 'PDF Proof'}
          </button>

          {!readOnly && (
            <>
              <button
                type="button"
                disabled={mutations.updateTemplate.isPending}
                onClick={() => void handleSave()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 shadow-sm"
              >
                <Save className="h-3.5 w-3.5" />
                Save Draft
              </button>

              <button
                type="button"
                disabled={mutations.activateTemplate.isPending || mutations.updateTemplate.isPending}
                onClick={() => void handleActivate()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 shadow-sm"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Activate
              </button>
            </>
          )}
        </div>
      </div>

      {/* Sub-toolbar for quick field insertion & background swap */}
      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleAddField('recipient.fullName')}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" /> Add Field
            </button>
            <button
              type="button"
              onClick={() => setClickToAddMode((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold ${
                clickToAddMode
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              <MousePointerClick className="h-3.5 w-3.5" />
              {clickToAddMode ? 'Click canvas to place...' : 'Click-to-Place'}
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 font-semibold text-zinc-700 hover:bg-zinc-50">
              <Upload className="h-3.5 w-3.5" />
              Replace Background
              <input
                type="file"
                accept="image/png,image/jpeg"
                className="sr-only"
                onChange={(e) => void handleReplaceBackground(e)}
              />
            </label>
          </div>
          <div className="text-[11px] text-zinc-500">
            Canvas: {draft.canvasWidthPx}×{draft.canvasHeightPx}px (
            {draft.canvasWidthPx >= draft.canvasHeightPx ? 'Landscape' : 'Portrait'}) · Drag to move · Arrow keys to nudge
          </div>
        </div>
      )}

      {/* Optimistic Concurrency Conflict Banner */}
      {revisionConflict && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 text-rose-600" />
            Another administrator modified this template since you opened it. Reload the latest version before saving.
          </div>
          <button
            type="button"
            onClick={() => {
              setDirty(false);
              setRevisionConflict(false);
              void templateQuery.refetch();
            }}
            className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700"
          >
            Reload Latest Version
          </button>
        </div>
      )}

      {/* PDF Diagnostics Banner */}
      {pdfMeta && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 px-4 py-2.5 text-xs text-indigo-900 space-y-1">
          <div className="font-semibold">
            PDF Parity Proof Rendered — {pdfMeta.pageWidthPt.toFixed(0)}×{pdfMeta.pageHeightPt.toFixed(0)}pt ({pdfMeta.fieldDiagnostics.length} field(s), {pdfMeta.pdfByteLength} bytes)
          </div>
          {pdfMeta.warnings.length > 0 && (
            <ul className="list-disc pl-5 text-amber-800">
              {pdfMeta.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Main Workspace + Side Inspector */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <CertificateCanvas
          editionId={editionId!}
          backgroundAssetId={draft.backgroundAssetId}
          canvasWidthPx={draft.canvasWidthPx}
          canvasHeightPx={draft.canvasHeightPx}
          fields={draft.fields}
          selectedFieldId={selectedFieldId}
          zoom={zoom}
          showOverlays={showOverlays}
          previewMode={previewMode}
          clickToAddMode={clickToAddMode}
          fieldRegistry={fieldRegistry}
          fonts={fonts}
          resolvedSampleValues={resolvedSampleValues}
          resolvedLongValues={resolvedLongValues}
          readOnly={readOnly}
          onSelectField={setSelectedFieldId}
          onAddFieldAt={(x, y) => handleAddField('recipient.fullName', x, y)}
          onUpdateField={handleUpdateField}
          onRequestDeleteField={(id) => setDeleteConfirmId(id)}
        />

        <FieldInspectorPanel
          selectedField={selectedField}
          fieldRegistry={fieldRegistry}
          fonts={fonts}
          readOnly={readOnly}
          onAddDefaultField={(sourceKey) => handleAddField(sourceKey)}
          onUpdateField={handleUpdateField}
          onDuplicateField={handleDuplicateField}
          onRequestDeleteField={(id) => setDeleteConfirmId(id)}
        />
      </div>

      {/* Delete Field Confirmation */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-zinc-900">Remove Field?</h3>
            <p className="text-sm text-zinc-600">
              Are you sure you want to remove this field from the certificate template?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeleteField(deleteConfirmId)}
                className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
