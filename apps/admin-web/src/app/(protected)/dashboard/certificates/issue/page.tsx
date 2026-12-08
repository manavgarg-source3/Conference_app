'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  FileSearch,
  Layers,
  Loader2,
  Plus,
  Settings2,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { useToast } from '@/components/providers/toast-provider';
import { certificateApi } from '@/features/certificates/api/certificate-api';
import type {
  CertificatePdfPreviewMetadata,
  CertificateRecipientType,
  CertificateTypeConfig,
  DiscoveredRecipientRecord,
  EligibilityOutcome,
  SelectionSnapshotResult,
} from '@/features/certificates/api/certificate-types';
import { CertificateTypeDrawer } from '@/features/certificates/components/certificate-type-drawer';
import { IssuanceReviewStep } from '@/features/certificates/components/issuance-review-step';
import { RecipientDiscoveryStep } from '@/features/certificates/components/recipient-discovery-step';
import {
  useCertificateIssuanceMutations,
  useCertificateTemplates,
  useCertificateTypes,
} from '@/features/certificates/hooks/use-certificates';

type WizardStep = 1 | 2 | 3;

export default function IssueCertificatesPage() {
  const router = useRouter();
  const { accessToken, activeConference, hasPermission } = useSession();
  const { notify } = useToast();

  const editionId = activeConference?.id;
  const canIssue = hasPermission('certificate.issue');
  const canManageTypes = hasPermission('certificate.template.manage');
  const canReissue = hasPermission('certificate.reissue');

  const { data: types = [], isLoading: loadingTypes } = useCertificateTypes(editionId, false);
  const { data: templatePage, isLoading: loadingTemplates } = useCertificateTemplates(editionId, {
    limit: 100,
    status: 'ACTIVE',
  });
  const mutations = useCertificateIssuanceMutations(editionId);

  const activeTemplates = templatePage?.items ?? [];
  const activeTypes = useMemo(() => types.filter((t) => t.isActive), [types]);

  const [step, setStep] = useState<WizardStep>(1);
  const [selectedTypeId, setSelectedTypeId] = useState<string>('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [recipientTypeFilter, setRecipientTypeFilter] = useState<CertificateRecipientType | 'ALL'>(
    'ALL'
  );
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());
  const [snapshot, setSnapshot] = useState<SelectionSnapshotResult | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>('');

  // Certificate Type drawer state
  const [typeDrawerOpen, setTypeDrawerOpen] = useState(false);
  const [editingType, setEditingType] = useState<CertificateTypeConfig | null>(null);

  // Recipient PDF Preview modal state
  const [previewTarget, setPreviewTarget] = useState<DiscoveredRecipientRecord | null>(null);
  const [previewMeta, setPreviewMeta] = useState<CertificatePdfPreviewMetadata | null>(null);
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);
  const [previewWarnings, setPreviewWarnings] = useState<string[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);

  const selectedType = useMemo(
    () => activeTypes.find((t) => t.id === selectedTypeId) ?? activeTypes[0] ?? null,
    [activeTypes, selectedTypeId]
  );

  // Auto-select default certificate type & active template when loaded
  useEffect(() => {
    if (!selectedTypeId && activeTypes.length > 0) {
      const first = activeTypes[0];
      setSelectedTypeId(first.id);
      if (first.defaultTemplateId) {
        setSelectedTemplateId(first.defaultTemplateId);
      }
    }
  }, [activeTypes, selectedTypeId]);

  useEffect(() => {
    if (!selectedTemplateId && activeTemplates.length > 0) {
      setSelectedTemplateId(activeTemplates[0].id);
    }
  }, [activeTemplates, selectedTemplateId]);

  useEffect(() => {
    return () => {
      if (previewPdfUrl) {
        URL.revokeObjectURL(previewPdfUrl);
      }
    };
  }, [previewPdfUrl]);

  if (!canIssue) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-rose-500" />
        <h2 className="mt-3 text-lg font-semibold text-zinc-900">Access Restricted</h2>
        <p className="mt-1 text-sm text-zinc-600">
          You need the <code className="font-mono">certificate.issue</code> permission to issue certificates.
        </p>
      </div>
    );
  }

  const handleToggleKey = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSelectPageKeys = (keys: string[], select: boolean) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      for (const k of keys) {
        if (select) next.add(k);
        else next.delete(k);
      }
      return next;
    });
  };

  const handleOpenRecipientPreview = async (recipient: DiscoveredRecipientRecord) => {
    if (!accessToken || !editionId || !selectedType || !selectedTemplateId) return;
    if (previewPdfUrl) {
      URL.revokeObjectURL(previewPdfUrl);
      setPreviewPdfUrl(null);
    }
    setPreviewTarget(recipient);
    setPreviewMeta(null);
    setPreviewWarnings([]);
    setPreviewLoading(true);
    try {
      const [meta, pdfResult] = await Promise.all([
        certificateApi.previewRecipientPdfMetadata(accessToken, editionId, {
          certificateTypeId: selectedType.id,
          templateId: selectedTemplateId,
          recipientKey: recipient.recipientKey,
        }),
        certificateApi.downloadRecipientPreviewPdf(accessToken, editionId, {
          certificateTypeId: selectedType.id,
          templateId: selectedTemplateId,
          recipientKey: recipient.recipientKey,
        }),
      ]);
      setPreviewMeta(meta);
      setPreviewWarnings(pdfResult.warnings);
      setPreviewPdfUrl(URL.createObjectURL(pdfResult.blob));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to preview recipient PDF.');
      setPreviewTarget(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleProceedExplicit = async () => {
    if (!selectedType || !selectedTemplateId || selectedKeys.size === 0) return;
    try {
      const result = await mutations.createSelectionSnapshot.mutateAsync({
        certificateTypeId: selectedType.id,
        templateId: selectedTemplateId,
        mode: 'EXPLICIT',
        recipientKeys: Array.from(selectedKeys),
        recipientType: recipientTypeFilter === 'ALL' ? undefined : recipientTypeFilter,
      });
      setSnapshot(result);
      setIdempotencyKey(`issuance-${result.snapshotId}-${Date.now()}`);
      setStep(3);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to prepare selection snapshot.');
    }
  };

  const handleSelectAllMatching = async (filters: {
    recipientType?: CertificateRecipientType;
    q?: string;
    category?: string;
    eligibilityStatus?: EligibilityOutcome;
    excludeAlreadyIssued: boolean;
  }) => {
    if (!selectedType || !selectedTemplateId) return;
    try {
      const result = await mutations.createSelectionSnapshot.mutateAsync({
        certificateTypeId: selectedType.id,
        templateId: selectedTemplateId,
        mode: 'ALL_MATCHING',
        ...filters,
      });
      setSnapshot(result);
      setIdempotencyKey(`issuance-${result.snapshotId}-${Date.now()}`);
      setStep(3);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'No matching recipients available.');
    }
  };

  const handleConfirmBatch = async (options: {
    allowReissueForDuplicates: boolean;
    reissueReason: string | null;
    enableInAppAvailability: boolean;
    enablePushNotification: boolean;
    enableEmailDelivery: boolean;
  }) => {
    if (!snapshot) return;
    try {
      const res = await mutations.confirmIssuanceBatch.mutateAsync({
        certificateTypeId: snapshot.certificateType.id,
        templateId: snapshot.template.id,
        selectionSnapshotId: snapshot.snapshotId,
        idempotencyKey,
        allowReissueForDuplicates: options.allowReissueForDuplicates,
        reissueReason: options.reissueReason,
        enableInAppAvailability: options.enableInAppAvailability,
        enablePushNotification: options.enablePushNotification,
        enableEmailDelivery: options.enableEmailDelivery,
      });
      notify(
        res.deduplicated
          ? 'Existing batch matched idempotency key.'
          : `Batch queued for ${res.batch.eligibleRecipients} certificate(s).`
      );
      router.push(`/dashboard/certificates/batches?batchId=${encodeURIComponent(res.batch.id)}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to confirm issuance batch.');
    }
  };

  return (
    <div className="page-stack" data-testid="certificate-issue-wizard">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/dashboard/certificates"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-900 mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Certificates
          </Link>
          <p className="eyebrow">
            CERTIFICATES {activeConference ? <>&middot; {activeConference.editionCode}</> : null}
          </p>
          <h1>Issue Certificates</h1>
          <p className="muted mt-1">
            Select a certificate policy and active template, discover eligible recipients, and preview real PDF output before queuing background issuance.
          </p>
        </div>

        <Link
          href="/dashboard/certificates/batches"
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 shadow-sm"
        >
          <Layers className="h-4 w-4 text-zinc-500" />
          Batches & Issued History
        </Link>
      </header>

      {/* Stepper */}
      <nav aria-label="Issuance steps" className="grid gap-3 sm:grid-cols-3">
        {[
          { num: 1 as const, label: '1. Certificate Type & Template' },
          { num: 2 as const, label: '2. Discover & Select Recipients' },
          { num: 3 as const, label: '3. Preflight Review & Issue' },
        ].map((item) => {
          const active = step === item.num;
          const completed = step > item.num;
          return (
            <div
              key={item.num}
              className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold ${
                active
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-800 shadow-sm'
                  : completed
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-zinc-200 bg-white text-zinc-500'
              }`}
            >
              {completed ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              ) : (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-current/10 text-[11px]">
                  {item.num}
                </span>
              )}
              <span>{item.label}</span>
            </div>
          );
        })}
      </nav>

      {/* Step 1: Configuration */}
      {step === 1 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-zinc-900">
                Select Certificate Type & Template
              </h2>
              <p className="text-xs text-zinc-500">
                Only active templates with a published active version can issue official PDFs.
              </p>
            </div>
            {canManageTypes ? (
              <button
                type="button"
                onClick={() => {
                  setEditingType(null);
                  setTypeDrawerOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
              >
                <Plus className="h-3.5 w-3.5" />
                New Certificate Type
              </button>
            ) : null}
          </div>

          {loadingTypes || loadingTemplates ? (
            <div className="py-8 text-center text-sm text-zinc-500">
              Loading certificate types and active templates...
            </div>
          ) : activeTemplates.length === 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
              No active certificate templates found for this conference edition.{' '}
              <Link href="/dashboard/certificates" className="font-semibold underline">
                Create and activate a template first.
              </Link>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {/* Certificate Type */}
              <div className="space-y-3">
                <label className="block text-xs font-semibold uppercase tracking-wide text-zinc-600">
                  Certificate Type
                </label>
                <div className="space-y-2">
                  {types.map((t) => {
                    const selected = selectedType?.id === t.id;
                    return (
                      <div
                        key={t.id}
                        className={`rounded-xl border p-3.5 transition ${
                          selected
                            ? 'border-indigo-500 bg-indigo-50/50'
                            : 'border-zinc-200 bg-white hover:border-zinc-300'
                        } ${!t.isActive ? 'opacity-60' : ''}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <label className="flex flex-1 cursor-pointer items-start gap-2.5">
                            <input
                              type="radio"
                              name="certificateType"
                              disabled={!t.isActive}
                              checked={selected}
                              onChange={() => {
                                setSelectedTypeId(t.id);
                                setRecipientTypeFilter('ALL');
                                setSelectedKeys(new Set());
                                if (t.defaultTemplateId) {
                                  setSelectedTemplateId(t.defaultTemplateId);
                                }
                              }}
                              className="mt-1 text-indigo-600"
                            />
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-zinc-900">
                                  {t.name}
                                </span>
                                <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600">
                                  {t.code}
                                </span>
                              </div>
                              {t.description ? (
                                <p className="mt-0.5 text-xs text-zinc-500">{t.description}</p>
                              ) : null}
                              <p className="mt-1 text-[11px] text-zinc-600">
                                Roles:{' '}
                                {t.applicableRecipientTypes
                                  .map((r) => r.replace('_', ' '))
                                  .join(', ')}{' '}
                                • Policy: {t.eligibilityPolicy.mode} (
                                {t.eligibilityPolicy.rules.map((r) => r.type).join(', ')})
                              </p>
                            </div>
                          </label>
                          {canManageTypes ? (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingType(t);
                                setTypeDrawerOpen(true);
                              }}
                              aria-label={`Configure ${t.name}`}
                              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                            >
                              <Settings2 className="h-4 w-4" />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Active Template + Recipient Role */}
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-zinc-600 mb-2">
                    Active Template
                  </label>
                  <select
                    value={selectedTemplateId}
                    onChange={(e) => setSelectedTemplateId(e.target.value)}
                    aria-label="Active certificate template"
                    className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900"
                  >
                    {activeTemplates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.title} (v{tpl.latestVersionNumber})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedType ? (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-zinc-600 mb-2">
                      Recipient Scope Filter
                    </label>
                    <select
                      value={recipientTypeFilter}
                      onChange={(e) => {
                        setRecipientTypeFilter(
                          e.target.value as CertificateRecipientType | 'ALL'
                        );
                        setSelectedKeys(new Set());
                      }}
                      aria-label="Recipient scope filter"
                      className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900"
                    >
                      <option value="ALL">
                        All applicable roles ({selectedType.applicableRecipientTypes.join(', ')})
                      </option>
                      {selectedType.applicableRecipientTypes.map((rt) => (
                        <option key={rt} value={rt}>
                          {rt.replace('_', ' ')} only
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-4 text-xs text-indigo-900 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Award className="h-4 w-4 text-indigo-600" />
                    Deterministic Issuance Guarantee
                  </div>
                  <p className="text-indigo-800">
                    Each batch pins the current active template version so future template edits never alter already-issued certificate PDFs.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end border-t border-zinc-100 pt-4">
            <button
              type="button"
              disabled={!selectedType || !selectedTemplateId}
              onClick={() => setStep(2)}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 shadow-sm"
            >
              Continue to Recipient Discovery
            </button>
          </div>
        </div>
      ) : null}

      {/* Step 2: Recipient Discovery */}
      {step === 2 && editionId && selectedType ? (
        <RecipientDiscoveryStep
          editionId={editionId}
          certificateType={selectedType}
          selectedRecipientTypeFilter={recipientTypeFilter}
          selectedKeys={selectedKeys}
          onToggleKey={handleToggleKey}
          onSelectPageKeys={handleSelectPageKeys}
          onSelectAllMatching={handleSelectAllMatching}
          onProceedExplicit={handleProceedExplicit}
          onBack={() => setStep(1)}
          onQuickPreview={handleOpenRecipientPreview}
          isCreatingSnapshot={mutations.createSelectionSnapshot.isPending}
        />
      ) : null}

      {/* Step 3: Review & Confirm */}
      {step === 3 && snapshot ? (
        <IssuanceReviewStep
          snapshot={snapshot}
          canReissuePermission={canReissue}
          isSubmitting={mutations.confirmIssuanceBatch.isPending}
          onPreviewRecipient={handleOpenRecipientPreview}
          onConfirmIssue={handleConfirmBatch}
          onBack={() => setStep(2)}
        />
      ) : null}

      {/* Certificate Type Drawer */}
      <CertificateTypeDrawer
        key={editingType?.id ?? (typeDrawerOpen ? 'new' : 'closed')}
        open={typeDrawerOpen}
        editingType={editingType}
        templates={activeTemplates}
        onClose={() => setTypeDrawerOpen(false)}
        onSave={async (payload) => {
          if (payload.editingId) {
            await mutations.updateCertificateType.mutateAsync({
              typeId: payload.editingId,
              input: {
                name: payload.name,
                description: payload.description,
                applicableRecipientTypes: payload.applicableRecipientTypes,
                defaultTemplateId: payload.defaultTemplateId,
                eligibilityPolicy: payload.eligibilityPolicy,
                isActive: payload.isActive,
                allowMultipleIssuances: payload.allowMultipleIssuances,
                allowReissue: payload.allowReissue,
              },
            });
            notify(`Updated certificate type "${payload.name}".`);
          } else {
            const created = await mutations.createCertificateType.mutateAsync(payload);
            setSelectedTypeId(created.id);
            notify(`Created certificate type "${created.name}".`);
          }
        }}
      />

      {/* Recipient PDF Preview Modal */}
      {previewTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-zinc-900">
                  <FileSearch className="h-4 w-4 text-indigo-600" />
                  Recipient PDF Preview: {previewTarget.name}
                </h3>
                <p className="text-xs text-zinc-500">
                  {previewTarget.recipientType.replace('_', ' ')} • {previewTarget.registrationId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTarget(null)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-zinc-50">
              {previewLoading ? (
                <div className="flex h-80 items-center justify-center gap-2 text-sm text-zinc-500">
                  <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                  Generating real PDF preview...
                </div>
              ) : (
                <>
                  {previewWarnings.length > 0 ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      <strong>Rendering warnings:</strong> {previewWarnings.join(' | ')}
                    </div>
                  ) : null}

                  {previewPdfUrl ? (
                    <iframe
                      title={`Certificate preview for ${previewTarget.name}`}
                      src={previewPdfUrl}
                      className="h-[520px] w-full rounded-xl border border-zinc-200 bg-white"
                    />
                  ) : null}

                  {previewMeta ? (
                    <div className="rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-600">
                      Page: {Math.round(previewMeta.pageWidthPt)} x{' '}
                      {Math.round(previewMeta.pageHeightPt)} pt • Size:{' '}
                      {(previewMeta.pdfByteLength / 1024).toFixed(1)} KB • Fields rendered:{' '}
                      {previewMeta.fieldDiagnostics.length}
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
