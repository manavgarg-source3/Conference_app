'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Bell,
  ChevronLeft,
  ChevronRight,
  Download,
  History,
  Info,
  Loader2,
  Mail,
  RefreshCw,
  RotateCw,
  Search,
  ShieldAlert,
  Smartphone,
  X,
} from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { useToast } from '@/components/providers/toast-provider';
import { certificateApi } from '@/features/certificates/api/certificate-api';
import type {
  CertificateDeliveryState,
  CertificateIssuanceStatus,
} from '@/features/certificates/api/certificate-types';
import {
  useCertificateDeliveries,
  useCertificateDeliveryHistory,
  useCertificateIssuanceMutations,
  useCertificateRealtimeUpdates,
  useCertificateTypes,
} from '@/features/certificates/hooks/use-certificates';

function DeliveryStateBadge({ state }: { state: CertificateDeliveryState | undefined }) {
  const s = state ?? 'NOT_REQUESTED';
  const styles: Record<CertificateDeliveryState, string> = {
    AVAILABLE: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    DELIVERED: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    ACCEPTED_BY_PROVIDER: 'border-sky-200 bg-sky-50 text-sky-800',
    PENDING: 'border-amber-200 bg-amber-50 text-amber-800',
    PROCESSING: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    FAILED: 'border-rose-200 bg-rose-50 text-rose-700',
    BOUNCED: 'border-rose-200 bg-rose-50 text-rose-700',
    SUPPRESSED: 'border-zinc-200 bg-zinc-100 text-zinc-600',
    NOT_REQUESTED: 'border-zinc-200 bg-zinc-50 text-zinc-500',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${styles[s]}`}
    >
      {s}
    </span>
  );
}

export default function CertificateDeliveryRecordsPage() {
  const searchParams = useSearchParams();
  const { accessToken, activeConference, hasPermission } = useSession();
  const { notify } = useToast();

  const editionId = activeConference?.id;
  useCertificateRealtimeUpdates(editionId);

  const canRead =
    hasPermission('certificate.delivery.read') ||
    hasPermission('certificate.issue') ||
    hasPermission('certificate.template.read');
  const canRetryPush =
    hasPermission('certificate.delivery.retry.push') || hasPermission('certificate.issue');
  const canRetryEmail =
    hasPermission('certificate.delivery.retry.email') || hasPermission('certificate.issue');
  const canExport =
    hasPermission('certificate.delivery.export') ||
    hasPermission('certificate.delivery.read') ||
    hasPermission('certificate.issue');
  const canDownload =
    hasPermission('certificate.download') ||
    hasPermission('certificate.issue') ||
    hasPermission('certificate.template.read');

  const [qInput, setQInput] = useState(searchParams.get('q') ?? '');
  const [debouncedQ, setDebouncedQ] = useState(searchParams.get('q') ?? '');
  const [issuanceStatus, setIssuanceStatus] = useState<CertificateIssuanceStatus | ''>(
    (searchParams.get('issuanceStatus') as CertificateIssuanceStatus) ?? ''
  );
  const [appStatus, setAppStatus] = useState<CertificateDeliveryState | ''>(
    (searchParams.get('appStatus') as CertificateDeliveryState) ?? ''
  );
  const [pushStatus, setPushStatus] = useState<CertificateDeliveryState | ''>(
    (searchParams.get('pushStatus') as CertificateDeliveryState) ?? ''
  );
  const [emailStatus, setEmailStatus] = useState<CertificateDeliveryState | ''>(
    (searchParams.get('emailStatus') as CertificateDeliveryState) ?? ''
  );
  const [certificateTypeId, setCertificateTypeId] = useState('');
  const [errorClassification, setErrorClassification] = useState<'' | 'TRANSIENT' | 'PERMANENT'>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const [historyCertId, setHistoryCertId] = useState<string | null>(null);
  const [retryModal, setRetryModal] = useState<{
    certificateId: string;
    certificateNumber: string;
    channel: 'PUSH' | 'EMAIL';
  } | null>(null);
  const [retryReason, setRetryReason] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(qInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [qInput]);

  const filters = {
    page,
    limit: 20,
    q: debouncedQ || undefined,
    issuanceStatus: issuanceStatus || undefined,
    appStatus: appStatus || undefined,
    pushStatus: pushStatus || undefined,
    emailStatus: emailStatus || undefined,
    certificateTypeId: certificateTypeId || undefined,
    errorClassification: errorClassification || undefined,
    dateFrom: dateFrom ? new Date(dateFrom).toISOString() : undefined,
    dateTo: dateTo ? new Date(dateTo).toISOString() : undefined,
  };

  const typesQuery = useCertificateTypes(editionId);
  const deliveriesQuery = useCertificateDeliveries(editionId, filters);
  const historyQuery = useCertificateDeliveryHistory(editionId, historyCertId);
  const mutations = useCertificateIssuanceMutations(editionId);

  if (!canRead) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-rose-500" />
        <h2 className="mt-3 text-lg font-semibold text-zinc-900">Access Restricted</h2>
        <p className="mt-1 text-sm text-zinc-600">
          You need <code className="font-mono">certificate.delivery.read</code> to inspect delivery records.
        </p>
      </div>
    );
  }

  const handleExportCsv = async () => {
    if (!accessToken || !editionId || !canExport) return;
    setExporting(true);
    try {
      const blob = await certificateApi.downloadDeliveriesCsv(accessToken, editionId, filters);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `certificate-deliveries-${activeConference?.editionCode ?? 'edition'}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify('Delivery records CSV exported.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to export delivery CSV.');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadPdf = async (certificateId: string, certificateNumber: string) => {
    if (!accessToken || !editionId || !canDownload) return;
    try {
      const blob = await certificateApi.downloadIssuedCertificatePdf(
        accessToken,
        editionId,
        certificateId
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${certificateNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to download PDF.');
    }
  };

  const handleConfirmRetry = async () => {
    if (!retryModal) return;
    try {
      if (retryModal.channel === 'PUSH') {
        await mutations.retryPushDelivery.mutateAsync({
          certificateId: retryModal.certificateId,
          reason: retryReason.trim() || undefined,
        });
        notify(`Queued Push notification retry for ${retryModal.certificateNumber}.`);
      } else {
        await mutations.retryEmailDelivery.mutateAsync({
          certificateId: retryModal.certificateId,
          reason: retryReason.trim() || undefined,
        });
        notify(`Queued Email delivery retry for ${retryModal.certificateNumber}.`);
      }
      setRetryModal(null);
      setRetryReason('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Retry request rejected.');
    }
  };

  return (
    <div className="page-stack" data-testid="certificate-deliveries-page">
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
          <h1>Certificate Delivery Records</h1>
          <p className="muted mt-1">
            Audit and troubleshoot multi-channel delivery state across In-App Availability, FCM Push, and Email.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canExport ? (
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportCsv()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 shadow-sm disabled:opacity-50"
            >
              {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              Export CSV
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => void deliveriesQuery.refetch()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-sm"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Status
          </button>
        </div>
      </header>

      {/* Authoritative Semantics Banner */}
      <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 text-xs text-sky-950 space-y-1">
        <div className="flex items-center gap-1.5 font-semibold text-sky-900">
          <Info className="h-4 w-4 text-sky-600 shrink-0" />
          Delivery Channel Status Definitions
        </div>
        <ul className="grid gap-1 sm:grid-cols-3 pt-1 text-[11px] text-sky-900">
          <li>
            <strong>In-App AVAILABLE:</strong> Certificate PDF & record are accessible in the participant&apos;s authenticated account.
          </li>
          <li>
            <strong>Push ACCEPTED_BY_PROVIDER:</strong> FCM accepted the dispatch request; this does not prove device receipt or open.
          </li>
          <li>
            <strong>Email ACCEPTED_BY_PROVIDER:</strong> SMTP provider accepted submission; DELIVERED/BOUNCED require signed webhook evidence.
          </li>
        </ul>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
            <input
              type="search"
              value={qInput}
              onChange={(e) => setQInput(e.target.value)}
              placeholder="Search certificate #, name, or email..."
              aria-label="Search deliveries"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2 pl-9 pr-3 text-xs text-zinc-900"
            />
          </label>

          <select
            value={certificateTypeId}
            onChange={(e) => {
              setCertificateTypeId(e.target.value);
              setPage(1);
            }}
            aria-label="Filter certificate type"
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700"
          >
            <option value="">All Certificate Types</option>
            {(typesQuery.data ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={issuanceStatus}
            onChange={(e) => {
              setIssuanceStatus(e.target.value as CertificateIssuanceStatus | '');
              setPage(1);
            }}
            aria-label="Filter issuance status"
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700"
          >
            <option value="">All Issuance Statuses</option>
            <option value="ISSUED">Issued</option>
            <option value="SUPERSEDED">Superseded</option>
            <option value="REVOKED">Revoked</option>
          </select>

          <select
            value={errorClassification}
            onChange={(e) => {
              setErrorClassification(e.target.value as '' | 'TRANSIENT' | 'PERMANENT');
              setPage(1);
            }}
            aria-label="Filter failure classification"
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700"
          >
            <option value="">All Error Classifications</option>
            <option value="TRANSIENT">Transient Failure</option>
            <option value="PERMANENT">Permanent Failure</option>
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select
            value={appStatus}
            onChange={(e) => {
              setAppStatus(e.target.value as CertificateDeliveryState | '');
              setPage(1);
            }}
            aria-label="Filter in-app availability"
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700"
          >
            <option value="">App: All States</option>
            <option value="AVAILABLE">App: AVAILABLE</option>
            <option value="FAILED">App: FAILED</option>
            <option value="NOT_REQUESTED">App: NOT_REQUESTED</option>
          </select>

          <select
            value={pushStatus}
            onChange={(e) => {
              setPushStatus(e.target.value as CertificateDeliveryState | '');
              setPage(1);
            }}
            aria-label="Filter push status"
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700"
          >
            <option value="">Push: All States</option>
            <option value="PENDING">Push: PENDING</option>
            <option value="ACCEPTED_BY_PROVIDER">Push: ACCEPTED_BY_PROVIDER</option>
            <option value="FAILED">Push: FAILED</option>
            <option value="SUPPRESSED">Push: SUPPRESSED</option>
            <option value="NOT_REQUESTED">Push: NOT_REQUESTED</option>
          </select>

          <select
            value={emailStatus}
            onChange={(e) => {
              setEmailStatus(e.target.value as CertificateDeliveryState | '');
              setPage(1);
            }}
            aria-label="Filter email status"
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700"
          >
            <option value="">Email: All States</option>
            <option value="PENDING">Email: PENDING</option>
            <option value="ACCEPTED_BY_PROVIDER">Email: ACCEPTED_BY_PROVIDER</option>
            <option value="DELIVERED">Email: DELIVERED</option>
            <option value="BOUNCED">Email: BOUNCED</option>
            <option value="FAILED">Email: FAILED</option>
            <option value="SUPPRESSED">Email: SUPPRESSED</option>
            <option value="NOT_REQUESTED">Email: NOT_REQUESTED</option>
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            aria-label="Issued from date"
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            aria-label="Issued to date"
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700"
          />
        </div>
      </div>

      {/* Delivery Table */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
        {deliveriesQuery.isLoading ? (
          <div className="p-10 text-center text-sm text-zinc-500">
            Loading delivery records...
          </div>
        ) : deliveriesQuery.isError ? (
          <div className="p-8 text-center text-sm text-rose-600">
            {deliveriesQuery.error instanceof Error
              ? deliveriesQuery.error.message
              : 'Failed to load delivery records.'}
          </div>
        ) : !deliveriesQuery.data || deliveriesQuery.data.items.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-500">
            No certificate delivery records match the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Certificate</th>
                  <th className="px-4 py-3">Issuance</th>
                  <th className="px-4 py-3">
                    <span className="inline-flex items-center gap-1">
                      <Smartphone className="h-3.5 w-3.5" /> App Availability
                    </span>
                  </th>
                  <th className="px-4 py-3">
                    <span className="inline-flex items-center gap-1">
                      <Bell className="h-3.5 w-3.5" /> Push Status
                    </span>
                  </th>
                  <th className="px-4 py-3">
                    <span className="inline-flex items-center gap-1">
                      <Mail className="h-3.5 w-3.5" /> Email Status
                    </span>
                  </th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {deliveriesQuery.data.items.map((row) => {
                  const pushRec = row.channels.PUSH;
                  const emailRec = row.channels.EMAIL;
                  const appRec = row.channels.IN_APP;
                  const pushRetryable =
                    canRetryPush &&
                    row.issuanceStatus === 'ISSUED' &&
                    (pushRec?.state === 'FAILED' || pushRec?.state === 'NOT_REQUESTED');
                  const emailRetryable =
                    canRetryEmail &&
                    row.issuanceStatus === 'ISSUED' &&
                    (emailRec?.state === 'FAILED' || emailRec?.state === 'NOT_REQUESTED');

                  return (
                    <tr key={row.certificateId} className="hover:bg-zinc-50/70">
                      <td className="px-4 py-3 align-top">
                        <div className="font-semibold text-zinc-900">{row.recipientName}</div>
                        <div className="text-zinc-500">{row.recipientEmail ?? 'No email'}</div>
                        <div className="mt-0.5 font-mono text-[10px] text-zinc-400">
                          {row.recipientType} {row.registrationId ? `• ${row.registrationId}` : ''}
                        </div>
                      </td>

                      <td className="px-4 py-3 align-top">
                        <div className="font-mono font-semibold text-zinc-900">
                          {row.certificateNumber}
                        </div>
                        <div className="text-zinc-600">{row.certificateType.name}</div>
                        <div className="text-[11px] text-zinc-400">{row.template.title}</div>
                      </td>

                      <td className="px-4 py-3 align-top">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            row.issuanceStatus === 'ISSUED'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : row.issuanceStatus === 'REVOKED'
                                ? 'border-rose-200 bg-rose-50 text-rose-700'
                                : 'border-amber-200 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {row.issuanceStatus}
                        </span>
                      </td>

                      <td className="px-4 py-3 align-top">
                        <DeliveryStateBadge state={appRec?.state} />
                        {appRec?.lastErrorMessage ? (
                          <div className="mt-1 text-[10px] text-zinc-500 max-w-[160px] truncate" title={appRec.lastErrorMessage}>
                            {appRec.lastErrorMessage}
                          </div>
                        ) : null}
                      </td>

                      <td className="px-4 py-3 align-top">
                        <DeliveryStateBadge state={pushRec?.state} />
                        <div className="mt-1 text-[10px] text-zinc-500">
                          Attempts: {pushRec?.attemptCount ?? 0}
                        </div>
                        {pushRec?.lastErrorCode ? (
                          <div className="text-[10px] text-rose-600 max-w-[160px] truncate" title={pushRec.lastErrorMessage ?? pushRec.lastErrorCode}>
                            {pushRec.lastErrorCode}
                          </div>
                        ) : null}
                      </td>

                      <td className="px-4 py-3 align-top">
                        <DeliveryStateBadge state={emailRec?.state} />
                        <div className="mt-1 text-[10px] text-zinc-500">
                          Attempts: {emailRec?.attemptCount ?? 0}
                        </div>
                        {emailRec?.lastErrorCode ? (
                          <div className="text-[10px] text-rose-600 max-w-[160px] truncate" title={emailRec.lastErrorMessage ?? emailRec.lastErrorCode}>
                            {emailRec.lastErrorCode}
                          </div>
                        ) : null}
                      </td>

                      <td className="px-4 py-3 align-top text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setHistoryCertId(row.certificateId)}
                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50"
                          >
                            <History className="h-3 w-3" />
                            History
                          </button>

                          {canDownload ? (
                            <button
                              type="button"
                              onClick={() =>
                                void handleDownloadPdf(row.certificateId, row.certificateNumber)
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50"
                            >
                              <Download className="h-3 w-3 text-indigo-600" />
                              PDF
                            </button>
                          ) : null}

                          {pushRetryable ? (
                            <button
                              type="button"
                              onClick={() =>
                                setRetryModal({
                                  certificateId: row.certificateId,
                                  certificateNumber: row.certificateNumber,
                                  channel: 'PUSH',
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                            >
                              <RotateCw className="h-3 w-3" />
                              Retry Push
                            </button>
                          ) : null}

                          {emailRetryable ? (
                            <button
                              type="button"
                              onClick={() =>
                                setRetryModal({
                                  certificateId: row.certificateId,
                                  certificateNumber: row.certificateNumber,
                                  channel: 'EMAIL',
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                            >
                              <RotateCw className="h-3 w-3" />
                              Retry Email
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {deliveriesQuery.data && deliveriesQuery.data.totalPages > 1 ? (
          <div className="flex items-center justify-between border-t border-zinc-200 bg-zinc-50 px-4 py-3 text-xs text-zinc-600">
            <span>
              Page {deliveriesQuery.data.page} of {deliveriesQuery.data.totalPages} (
              {deliveriesQuery.data.total} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 font-medium disabled:opacity-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= deliveriesQuery.data.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 font-medium disabled:opacity-50"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Attempt History Modal */}
      {historyCertId ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-zinc-900">
                  Delivery Attempt History
                </h3>
                <p className="text-xs text-zinc-500">
                  {historyQuery.data?.certificateNumber ?? 'Loading...'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryCertId(null)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {historyQuery.isLoading || !historyQuery.data ? (
                <div className="flex h-40 items-center justify-center gap-2 text-sm text-zinc-500">
                  <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                  Loading attempt audit log...
                </div>
              ) : (
                historyQuery.data.channels.map((ch) => (
                  <div
                    key={ch.id}
                    className="rounded-xl border border-zinc-200 p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-zinc-900">{ch.channel}</span>
                        <DeliveryStateBadge state={ch.state} />
                      </div>
                      <span className="text-[11px] text-zinc-500">
                        Provider: {ch.provider ?? '—'} {ch.providerReference ? `• Ref ${ch.providerReference}` : ''}
                      </span>
                    </div>

                    {ch.attempts.length === 0 ? (
                      <p className="text-xs text-zinc-500">No attempts recorded yet.</p>
                    ) : (
                      <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-100 bg-zinc-50">
                        {ch.attempts.map((a) => (
                          <div key={a.id} className="px-3 py-2 text-xs flex flex-wrap justify-between gap-2">
                            <div>
                              <span className="font-semibold text-zinc-800">
                                Attempt #{a.attemptNumber}
                              </span>
                              <span className="mx-1.5 text-zinc-400">•</span>
                              <DeliveryStateBadge state={a.resultState} />
                              {a.errorCode ? (
                                <span className="ml-2 text-rose-700 font-medium">
                                  [{a.errorClassification}] {a.errorCode}: {a.errorMessage}
                                </span>
                              ) : null}
                            </div>
                            <span className="text-zinc-500">
                              {new Date(a.attemptedAt).toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Retry Channel Modal */}
      {retryModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-zinc-900">
              Retry {retryModal.channel} Delivery ({retryModal.certificateNumber})
            </h3>
            <p className="text-xs text-zinc-600">
              Reuses the existing issued PDF and re-queues only the {retryModal.channel} channel.
            </p>
            <input
              type="text"
              value={retryReason}
              onChange={(e) => setRetryReason(e.target.value)}
              placeholder="Optional audit note (e.g., Recipient updated device/email)..."
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs text-zinc-900"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRetryModal(null);
                  setRetryReason('');
                }}
                className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  mutations.retryPushDelivery.isPending ||
                  mutations.retryEmailDelivery.isPending
                }
                onClick={() => void handleConfirmRetry()}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                Queue {retryModal.channel} Retry
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
