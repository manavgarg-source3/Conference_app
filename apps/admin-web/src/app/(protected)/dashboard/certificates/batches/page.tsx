'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck2,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { useToast } from '@/components/providers/toast-provider';
import { certificateApi } from '@/features/certificates/api/certificate-api';
import type {
  CertificateBatchItemStatus,
  CertificateBatchStatus,
  CertificateIssuanceStatus,
  IssuedCertificate,
} from '@/features/certificates/api/certificate-types';
import {
  useCertificateBatchDetail,
  useCertificateBatches,
  useCertificateIssuanceMutations,
  useCertificateRealtimeUpdates,
  useIssuedCertificates,
} from '@/features/certificates/hooks/use-certificates';

function BatchStatusBadge({ status }: { status: CertificateBatchStatus }) {
  const map: Record<CertificateBatchStatus, { label: string; className: string }> = {
    QUEUED: { label: 'Queued', className: 'border-amber-200 bg-amber-50 text-amber-800' },
    PROCESSING: { label: 'Processing', className: 'border-indigo-200 bg-indigo-50 text-indigo-700' },
    COMPLETED: { label: 'Completed', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
    COMPLETED_WITH_ERRORS: {
      label: 'Partial Errors',
      className: 'border-orange-200 bg-orange-50 text-orange-800',
    },
    FAILED: { label: 'Failed', className: 'border-rose-200 bg-rose-50 text-rose-700' },
    CANCELLED: { label: 'Cancelled', className: 'border-zinc-200 bg-zinc-100 text-zinc-600' },
  };
  const meta = map[status] ?? {
    label: status,
    className: 'border-zinc-200 bg-zinc-100 text-zinc-700',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}>
      {meta.label}
    </span>
  );
}

function IssuedStatusBadge({ status }: { status: CertificateIssuanceStatus }) {
  const map: Record<CertificateIssuanceStatus, { label: string; className: string }> = {
    ISSUED: { label: 'Issued', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
    SUPERSEDED: { label: 'Superseded', className: 'border-amber-200 bg-amber-50 text-amber-800' },
    REVOKED: { label: 'Revoked', className: 'border-rose-200 bg-rose-50 text-rose-700' },
  };
  const meta = map[status] ?? {
    label: status,
    className: 'border-zinc-200 bg-zinc-100 text-zinc-700',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}>
      {meta.label}
    </span>
  );
}

export default function CertificateBatchesAndIssuedPage() {
  const searchParams = useSearchParams();
  const initialBatchId = searchParams.get('batchId');

  const { accessToken, activeConference, hasPermission } = useSession();
  const { notify } = useToast();

  const editionId = activeConference?.id;
  const canIssue = hasPermission('certificate.issue');
  const canReissue = hasPermission('certificate.reissue');
  const canRead =
    canIssue ||
    hasPermission('certificate.template.read') ||
    hasPermission('certificate.template.manage');

  useCertificateRealtimeUpdates(editionId);
  const mutations = useCertificateIssuanceMutations(editionId);

  const [activeTab, setActiveTab] = useState<'batches' | 'issued'>('batches');

  // Batch filters & detail state
  const [batchPage, setBatchPage] = useState(1);
  const [batchStatusFilter, setBatchStatusFilter] = useState<CertificateBatchStatus | ''>('');
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(initialBatchId);
  const [itemStatusFilter, setItemStatusFilter] = useState<CertificateBatchItemStatus | ''>('');
  const [itemPage, setItemPage] = useState(1);

  // Issued directory filters
  const [issuedPage, setIssuedPage] = useState(1);
  const [issuedStatusFilter, setIssuedStatusFilter] = useState<CertificateIssuanceStatus | ''>('');
  const [issuedSearch, setIssuedSearch] = useState('');
  const [debouncedIssuedSearch, setDebouncedIssuedSearch] = useState('');
  const [inspectCert, setInspectCert] = useState<IssuedCertificate | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<IssuedCertificate | null>(null);
  const [revokeReason, setRevokeReason] = useState('');

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedIssuedSearch(issuedSearch.trim());
      setIssuedPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [issuedSearch]);

  useEffect(() => {
    if (initialBatchId) {
      setSelectedBatchId(initialBatchId);
    }
  }, [initialBatchId]);

  const batchesQuery = useCertificateBatches(editionId, {
    page: batchPage,
    limit: 20,
    status: batchStatusFilter || undefined,
  });

  const batchDetailQuery = useCertificateBatchDetail(
    editionId,
    selectedBatchId ?? undefined,
    {
      page: itemPage,
      limit: 25,
      itemStatus: itemStatusFilter || undefined,
    }
  );

  const issuedQuery = useIssuedCertificates(editionId, {
    page: issuedPage,
    limit: 20,
    status: issuedStatusFilter || undefined,
    q: debouncedIssuedSearch || undefined,
  });

  if (!canRead) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-rose-500" />
        <h2 className="mt-3 text-lg font-semibold text-zinc-900">Access Restricted</h2>
        <p className="mt-1 text-sm text-zinc-600">
          You do not have permission to view certificate batches or issued records.
        </p>
      </div>
    );
  }

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = async (cert: IssuedCertificate) => {
    if (!accessToken || !editionId) return;
    try {
      const blob = await certificateApi.downloadIssuedCertificatePdf(
        accessToken,
        editionId,
        cert.id
      );
      triggerBlobDownload(blob, `${cert.certificateNumber}.pdf`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to download certificate PDF.');
    }
  };

  const handleExportCsv = async (batchId: string) => {
    if (!accessToken || !editionId) return;
    try {
      const blob = await certificateApi.downloadBatchCsv(accessToken, editionId, batchId);
      triggerBlobDownload(blob, `certificate-batch-${batchId}.csv`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to export batch CSV.');
    }
  };

  return (
    <div className="page-stack" data-testid="certificate-batches-page">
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
          <h1>Issuance Batches & Issued Certificates</h1>
          <p className="muted mt-1">
            Monitor background PDF batch processing, retry failures, download generated certificates, and manage certificate lifecycle.
          </p>
        </div>

        {canIssue ? (
          <Link
            href="/dashboard/certificates/issue"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Issue Certificates
          </Link>
        ) : null}
      </header>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-zinc-200">
        <button
          type="button"
          onClick={() => setActiveTab('batches')}
          className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
            activeTab === 'batches'
              ? 'border-indigo-600 text-indigo-700'
              : 'border-transparent text-zinc-500 hover:text-zinc-800'
          }`}
        >
          <Layers className="h-4 w-4" />
          Issuance Batches
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('issued')}
          className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
            activeTab === 'issued'
              ? 'border-indigo-600 text-indigo-700'
              : 'border-transparent text-zinc-500 hover:text-zinc-800'
          }`}
        >
          <FileCheck2 className="h-4 w-4" />
          Issued Certificates
        </button>
      </div>

      {/* TAB 1: BATCH JOBS */}
      {activeTab === 'batches' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={batchStatusFilter}
              onChange={(e) => {
                setBatchStatusFilter(e.target.value as CertificateBatchStatus | '');
                setBatchPage(1);
              }}
              aria-label="Filter batches by status"
              className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700"
            >
              <option value="">All Batch Statuses</option>
              <option value="QUEUED">Queued</option>
              <option value="PROCESSING">Processing</option>
              <option value="COMPLETED">Completed</option>
              <option value="COMPLETED_WITH_ERRORS">Completed With Errors</option>
              <option value="FAILED">Failed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>

            <button
              type="button"
              onClick={() => void batchesQuery.refetch()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
            {batchesQuery.isLoading ? (
              <div className="p-10 text-center text-sm text-zinc-500">Loading batches...</div>
            ) : !batchesQuery.data || batchesQuery.data.items.length === 0 ? (
              <div className="p-10 text-center text-sm text-zinc-500">
                No issuance batches have been queued for this conference edition yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    <tr>
                      <th className="px-4 py-3">Certificate Type & Template</th>
                      <th className="px-4 py-3">Progress</th>
                      <th className="px-4 py-3">Counts</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Created</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {batchesQuery.data.items.map((batch) => {
                      const pct =
                        batch.totalRecipients > 0
                          ? Math.round((batch.processedCount / batch.totalRecipients) * 100)
                          : 100;
                      return (
                        <tr key={batch.id} className="hover:bg-zinc-50/70">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-zinc-900">
                              {batch.certificateType.name}
                            </div>
                            <div className="text-xs text-zinc-500">{batch.template.title}</div>
                            <div className="text-[11px] font-mono text-zinc-400">
                              {batch.id}
                            </div>
                          </td>
                          <td className="px-4 py-3 min-w-[160px]">
                            <div className="flex justify-between text-[11px] font-medium text-zinc-600 mb-1">
                              <span>
                                {batch.processedCount}/{batch.totalRecipients} processed
                              </span>
                              <span>{pct}%</span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                              <div
                                className={`h-full transition-all ${
                                  batch.failedCount > 0 ? 'bg-orange-500' : 'bg-indigo-600'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-zinc-600">
                            <div className="text-emerald-700 font-medium">
                              {batch.successCount} issued
                            </div>
                            <div>{batch.skippedCount} skipped</div>
                            {batch.failedCount > 0 ? (
                              <div className="text-rose-600 font-semibold">
                                {batch.failedCount} failed
                              </div>
                            ) : null}
                          </td>
                          <td className="px-4 py-3">
                            <BatchStatusBadge status={batch.status} />
                          </td>
                          <td className="px-4 py-3 text-xs text-zinc-500">
                            {new Date(batch.createdAt).toLocaleString()}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedBatchId(batch.id);
                                  setItemStatusFilter('');
                                  setItemPage(1);
                                }}
                                className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                              >
                                Details
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleExportCsv(batch.id)}
                                className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                              >
                                CSV
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* TAB 2: ISSUED CERTIFICATES */}
      {activeTab === 'issued' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="relative flex-1 min-w-[240px]">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
              <input
                type="search"
                value={issuedSearch}
                onChange={(e) => setIssuedSearch(e.target.value)}
                placeholder="Search certificate number, recipient name, or email..."
                className="w-full rounded-xl border border-zinc-200 bg-white py-2 pl-9 pr-3 text-xs text-zinc-900"
              />
            </label>

            <select
              value={issuedStatusFilter}
              onChange={(e) => {
                setIssuedStatusFilter(e.target.value as CertificateIssuanceStatus | '');
                setIssuedPage(1);
              }}
              className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700"
            >
              <option value="">All Statuses</option>
              <option value="ISSUED">Issued</option>
              <option value="SUPERSEDED">Superseded</option>
              <option value="REVOKED">Revoked</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
            {issuedQuery.isLoading ? (
              <div className="p-10 text-center text-sm text-zinc-500">
                Loading issued certificates...
              </div>
            ) : !issuedQuery.data || issuedQuery.data.items.length === 0 ? (
              <div className="p-10 text-center text-sm text-zinc-500">
                No issued certificates matched your search criteria.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    <tr>
                      <th className="px-4 py-3">Certificate No.</th>
                      <th className="px-4 py-3">Recipient</th>
                      <th className="px-4 py-3">Type & Template</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Issued At</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {issuedQuery.data.items.map((cert) => (
                      <tr key={cert.id} className="hover:bg-zinc-50/70">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-zinc-900">
                          {cert.certificateNumber}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-zinc-900">{cert.recipientName}</div>
                          <div className="text-xs text-zinc-500">{cert.recipientEmail}</div>
                          <div className="text-[11px] font-mono text-zinc-400">
                            {cert.recipientType.replace('_', ' ')} • {cert.registrationId}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-xs font-semibold text-zinc-800">
                            {cert.certificateType.name}
                          </div>
                          <div className="text-xs text-zinc-500">{cert.template.title}</div>
                        </td>
                        <td className="px-4 py-3">
                          <IssuedStatusBadge status={cert.status} />
                          {cert.revokeReason ? (
                            <div className="mt-1 text-[11px] text-rose-600">{cert.revokeReason}</div>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-xs text-zinc-500">
                          {new Date(cert.issuedAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleDownloadPdf(cert)}
                              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                            >
                              <Download className="h-3.5 w-3.5 text-indigo-600" />
                              PDF
                            </button>
                            <button
                              type="button"
                              onClick={() => setInspectCert(cert)}
                              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Details
                            </button>
                            {canReissue && cert.status === 'ISSUED' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setRevokeTarget(cert);
                                  setRevokeReason('');
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                              >
                                <Ban className="h-3.5 w-3.5" />
                                Revoke
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* Batch Detail Modal */}
      {selectedBatchId ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-zinc-900">
                  Batch Progress & Item Audit
                </h3>
                <p className="text-xs font-mono text-zinc-500">{selectedBatchId}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBatchId(null)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {batchDetailQuery.isLoading || !batchDetailQuery.data ? (
                <div className="flex h-48 items-center justify-center gap-2 text-sm text-zinc-500">
                  <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                  Loading batch details...
                </div>
              ) : (
                <>
                  {(() => {
                    const { batch, itemsPage } = batchDetailQuery.data;
                    return (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                          <div className="space-y-1 text-xs">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-zinc-900 text-sm">
                                {batch.certificateType.name}
                              </span>
                              <BatchStatusBadge status={batch.status} />
                            </div>
                            <div className="text-zinc-600">
                              Template: {batch.template.title} • Processed {batch.processedCount}/
                              {batch.totalRecipients} • Issued {batch.successCount} • Failed{' '}
                              {batch.failedCount} • Skipped {batch.skippedCount}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {canIssue && batch.failedCount > 0 ? (
                              <button
                                type="button"
                                disabled={mutations.retryFailedBatchItems.isPending}
                                onClick={async () => {
                                  const res = await mutations.retryFailedBatchItems.mutateAsync(
                                    batch.id
                                  );
                                  notify(`Queued ${res.retriedCount} failed item(s) for retry.`);
                                }}
                                className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                Retry Failed ({batch.failedCount})
                              </button>
                            ) : null}

                            {canIssue &&
                            (batch.status === 'QUEUED' || batch.status === 'PROCESSING') ? (
                              <button
                                type="button"
                                disabled={mutations.cancelPendingBatch.isPending}
                                onClick={async () => {
                                  const res = await mutations.cancelPendingBatch.mutateAsync(
                                    batch.id
                                  );
                                  notify(`Cancelled ${res.cancelledCount} pending item(s).`);
                                }}
                                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Cancel Pending
                              </button>
                            ) : null}

                            <button
                              type="button"
                              onClick={() => void handleExportCsv(batch.id)}
                              className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                            >
                              <Download className="h-3.5 w-3.5" />
                              Export CSV
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3">
                          <select
                            value={itemStatusFilter}
                            onChange={(e) => {
                              setItemStatusFilter(
                                e.target.value as CertificateBatchItemStatus | ''
                              );
                              setItemPage(1);
                            }}
                            className="rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium"
                          >
                            <option value="">All Item States</option>
                            <option value="PENDING">Pending</option>
                            <option value="PROCESSING">Processing</option>
                            <option value="GENERATED">Generated</option>
                            <option value="FAILED">Failed</option>
                            <option value="SKIPPED">Skipped</option>
                            <option value="CANCELLED">Cancelled</option>
                          </select>
                          <span className="text-xs text-zinc-500">
                            {itemsPage.total} item{itemsPage.total === 1 ? '' : 's'}
                          </span>
                        </div>

                        <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200">
                          {itemsPage.items.map((item) => (
                            <div
                              key={item.id}
                              className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                            >
                              <div>
                                <span className="font-semibold text-zinc-900">
                                  {item.recipientSnapshot?.name ?? item.recipientKey}
                                </span>
                                <span className="mx-2 text-zinc-300">•</span>
                                <span className="text-zinc-500">
                                  {item.recipientSnapshot?.email}
                                </span>
                                <div className="text-[11px] text-zinc-500">
                                  {item.recipientType} • Attempts: {item.attemptCount}
                                  {item.failureReason ? ` • ${item.failureReason}` : ''}
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                {item.status === 'GENERATED' ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Generated
                                  </span>
                                ) : item.status === 'FAILED' ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 font-semibold text-rose-700">
                                    <XCircle className="h-3.5 w-3.5" />
                                    Failed ({item.errorClassification ?? 'ERROR'})
                                  </span>
                                ) : item.status === 'PENDING' || item.status === 'PROCESSING' ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800">
                                    <Clock className="h-3.5 w-3.5" />
                                    {item.status}
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-semibold text-zinc-600">
                                    {item.status}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </>
                    );
                  })()}
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Inspect Issued Certificate Modal */}
      {inspectCert ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-zinc-900">
                Certificate {inspectCert.certificateNumber}
              </h3>
              <button
                type="button"
                onClick={() => setInspectCert(null)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-zinc-500">Recipient</dt>
                <dd className="font-semibold text-zinc-900">{inspectCert.recipientName}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Registration ID</dt>
                <dd className="font-mono text-zinc-900">{inspectCert.registrationId}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Status</dt>
                <dd>
                  <IssuedStatusBadge status={inspectCert.status} />
                </dd>
              </div>
              <div>
                <dt className="text-zinc-500">PDF Size</dt>
                <dd>{(inspectCert.pdfByteSize / 1024).toFixed(1)} KB</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-zinc-500">SHA-256 Digest</dt>
                <dd className="mt-0.5 break-all font-mono text-[11px] text-zinc-700">
                  {inspectCert.pdfSha256}
                </dd>
              </div>
            </dl>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => void handleDownloadPdf(inspectCert)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Revoke Certificate Modal */}
      {revokeTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-zinc-900">
              Revoke Certificate {revokeTarget.certificateNumber}
            </h3>
            <p className="text-xs text-zinc-600">
              Revoking marks this certificate as <strong>REVOKED</strong> in audit logs and frees the recipient scope for fresh issuance if needed.
            </p>
            <textarea
              rows={3}
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="Required audit reason for revocation..."
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs text-zinc-900"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRevokeTarget(null)}
                className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={revokeReason.trim().length < 3 || mutations.revokeCertificate.isPending}
                onClick={async () => {
                  try {
                    await mutations.revokeCertificate.mutateAsync({
                      certificateId: revokeTarget.id,
                      reason: revokeReason.trim(),
                    });
                    notify(`Revoked certificate ${revokeTarget.certificateNumber}.`);
                    setRevokeTarget(null);
                  } catch (err) {
                    notify(err instanceof Error ? err.message : 'Failed to revoke certificate.');
                  }
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                Confirm Revocation
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
