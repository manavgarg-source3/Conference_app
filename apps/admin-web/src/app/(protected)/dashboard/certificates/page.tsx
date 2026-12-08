'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Archive,
  Award,
  CheckCircle2,
  Copy,
  FileCheck2,
  FolderArchive,
  Layers,
  Pencil,
  Plus,
  PowerOff,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
} from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { useToast } from '@/components/providers/toast-provider';
import type {
  CertificateTemplateFilters,
  CertificateTemplateStatus,
  CertificateTemplateSummary,
} from '@/features/certificates/api/certificate-types';
import { CertificateAssetPreview } from '@/features/certificates/components/certificate-asset-preview';
import { CertificateStatusBadge } from '@/features/certificates/components/certificate-status-badge';
import { NewTemplateDialog } from '@/features/certificates/components/new-template-dialog';
import {
  useCertificateDeliveryMetrics,
  useCertificateMutations,
  useCertificateOverview,
  useCertificateTemplates,
} from '@/features/certificates/hooks/use-certificates';

function formatDate(value: string, timezone: string) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export default function CertificatesDashboardPage() {
  const router = useRouter();
  const { activeConference, hasPermission } = useSession();
  const { notify } = useToast();

  const editionId = activeConference?.id;
  const timezone = activeConference?.timezone ?? 'UTC';

  const canRead =
    hasPermission('certificate.template.read') || hasPermission('certificate.template.manage');
  const canManage = hasPermission('certificate.template.manage');
  const canIssue = hasPermission('certificate.issue');
  const canReadSettings =
    hasPermission('certificate.settings.read') ||
    hasPermission('certificate.settings.manage') ||
    canRead;

  const [filters, setFilters] = useState<CertificateTemplateFilters>({
    page: 1,
    limit: 12,
    sortBy: 'updatedAt',
    sortOrder: 'desc',
  });
  const [searchText, setSearchText] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    type: 'activate' | 'deactivate' | 'archive';
    template: CertificateTemplateSummary;
  } | null>(null);

  const overviewQuery = useCertificateOverview(editionId);
  const metricsQuery = useCertificateDeliveryMetrics(editionId);
  const templatesQuery = useCertificateTemplates(editionId, filters);
  const mutations = useCertificateMutations(editionId);

  if (!canRead) {
    return (
      <div className="p-8 text-center">
        <ShieldAlert className="mx-auto mb-3 h-11 w-11 text-rose-500" />
        <h2 className="text-lg font-bold text-zinc-900">Access Restricted</h2>
        <p className="mt-1 text-sm text-zinc-600">
          You lack permission to view Certificate Management for this conference edition.
        </p>
      </div>
    );
  }

  const overview = overviewQuery.data;
  const pageData = templatesQuery.data;
  const templates = pageData?.items ?? [];

  const handleDuplicate = async (tpl: CertificateTemplateSummary) => {
    try {
      const copy = await mutations.duplicateTemplate.mutateAsync(tpl.id);
      notify(`Duplicated "${tpl.title}" as "${copy.title}".`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to duplicate template.');
    }
  };

  const handleConfirmedTransition = async () => {
    if (!confirmAction) return;
    const { type, template } = confirmAction;
    try {
      if (type === 'activate') {
        await mutations.activateTemplate.mutateAsync(template.id);
        notify(`Template "${template.title}" is now Active.`);
      } else if (type === 'deactivate') {
        await mutations.deactivateTemplate.mutateAsync(template.id);
        notify(`Template "${template.title}" deactivated.`);
      } else {
        await mutations.archiveTemplate.mutateAsync(template.id);
        notify(`Template "${template.title}" archived.`);
      }
      setConfirmAction(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : `Failed to ${type} template.`);
    }
  };

  return (
    <div className="page-stack" data-testid="certificates-dashboard-page">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">
            CERTIFICATES {activeConference ? <>&middot; {activeConference.editionCode}</> : null}
          </p>
          <h1>Certificate Management</h1>
          <p className="muted mt-1">
            Design Canva-backed certificate templates, configure dynamic fields, and manage issuing authority for{' '}
            <strong>{activeConference?.name ?? 'the active edition'}</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/dashboard/certificates/batches"
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 shadow-sm transition"
          >
            <Layers className="h-4 w-4 text-zinc-500" />
            Batches & Issued
          </Link>

          <Link
            href="/dashboard/certificates/deliveries"
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 shadow-sm transition"
          >
            <FolderArchive className="h-4 w-4 text-indigo-600" />
            Delivery Records
          </Link>

          {canReadSettings && (
            <Link
              href="/dashboard/certificates/settings"
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 shadow-sm transition"
            >
              <Settings className="h-4 w-4 text-zinc-500" />
              Settings
            </Link>
          )}

          {canIssue && (
            <Link
              href="/dashboard/certificates/issue"
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 shadow-sm transition"
            >
              <Award className="h-4 w-4 text-indigo-600" />
              Issue Certificates
            </Link>
          )}

          {canManage && (
            <button
              type="button"
              onClick={() => setNewOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-sm transition"
            >
              <Plus className="h-4 w-4" />
              New Template
            </button>
          )}
        </div>
      </header>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Total Templates</span>
            <Layers className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-zinc-900">
            {overviewQuery.isLoading ? '—' : (overview?.totalTemplates ?? 0)}
          </div>
          <div className="mt-1 text-[11px] text-zinc-500">
            {overview ? `${overview.draftTemplates} draft · ${overview.inactiveTemplates} inactive` : 'Edition scoped'}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/35 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-800">
            <span>Active Templates</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-800">
            {overviewQuery.isLoading ? '—' : (overview?.activeTemplates ?? 0)}
          </div>
          <div className="mt-1 text-[11px] text-emerald-700">
            Ready for Phase 2 certificate issuance
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Certificates Issued</span>
            <FileCheck2 className="h-4 w-4 text-zinc-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-zinc-900">
            {overview?.certificatesIssued ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-zinc-500">
            {metricsQuery.data
              ? `${metricsQuery.data.issuance.revokedCount} revoked · ${metricsQuery.data.issuance.recentIssuedCount} last 7d`
              : 'Authoritative backend count'}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
            <span>Issuing Authority</span>
            <Award className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-sm font-bold text-zinc-900 truncate">
            {overview?.issuingAuthority?.configured
              ? overview.issuingAuthority.authorityName ||
                overview.issuingAuthority.organizationName ||
                overview.issuingAuthority.signerName
              : 'Not configured'}
          </div>
          <div className="mt-1 text-[11px] text-zinc-500 truncate">
            {overview?.issuingAuthority?.signerName
              ? `Signer: ${overview.issuingAuthority.signerName}`
              : 'Configure authority & seal in Settings'}
          </div>
        </div>
      </div>

      {/* Operational Delivery Metrics Strip */}
      {metricsQuery.data ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/dashboard/certificates/deliveries?appStatus=AVAILABLE"
            className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm hover:border-indigo-300 transition"
          >
            <div className="text-xs font-medium text-zinc-500">In-App Account Availability</div>
            <div className="mt-1.5 text-xl font-bold text-zinc-900">
              {metricsQuery.data.inApp.available} available
            </div>
            <div className="mt-1 text-[11px] text-zinc-500">
              {metricsQuery.data.inApp.failed} failed · {metricsQuery.data.inApp.notRequested} external/off
            </div>
          </Link>

          <Link
            href="/dashboard/certificates/deliveries?pushStatus=FAILED"
            className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm hover:border-indigo-300 transition"
          >
            <div className="text-xs font-medium text-zinc-500">Push Dispatch (FCM)</div>
            <div className="mt-1.5 text-xl font-bold text-zinc-900">
              {metricsQuery.data.push.acceptedByProvider} provider accepted
            </div>
            <div className="mt-1 text-[11px] text-zinc-500">
              {metricsQuery.data.push.pending} pending · {metricsQuery.data.push.failed} failed
            </div>
          </Link>

          <Link
            href="/dashboard/certificates/deliveries?emailStatus=FAILED"
            className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm hover:border-indigo-300 transition"
          >
            <div className="text-xs font-medium text-zinc-500">Email Delivery</div>
            <div className="mt-1.5 text-xl font-bold text-zinc-900">
              {metricsQuery.data.email.acceptedByProvider} accepted · {metricsQuery.data.email.delivered} delivered
            </div>
            <div className="mt-1 text-[11px] text-zinc-500">
              {metricsQuery.data.email.pending} pending · {metricsQuery.data.email.bounced} bounced · {metricsQuery.data.email.failed} failed
            </div>
          </Link>

          <Link
            href="/dashboard/certificates/deliveries"
            className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm hover:border-indigo-300 transition"
          >
            <div className="text-xs font-medium text-zinc-500">Operations & Retries</div>
            <div className="mt-1.5 text-xl font-bold text-zinc-900">
              {metricsQuery.data.operations.needsAttention} needs attention
            </div>
            <div className="mt-1 text-[11px] text-zinc-500">
              {metricsQuery.data.operations.retryBacklog} retry backlog · {metricsQuery.data.operations.batchesInProgress} active batches
            </div>
          </Link>
        </div>
      ) : null}

      {/* Search, Filter & Sort Controls */}
      <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setFilters((prev) => ({ ...prev, q: e.target.value, page: 1 }));
              }}
              placeholder="Search certificate templates..."
              className="w-full rounded-xl border border-zinc-200 py-1.5 pl-9 pr-3 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={filters.status ?? ''}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                status: (e.target.value || undefined) as CertificateTemplateStatus | undefined,
                page: 1,
              }))
            }
            className="rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="DRAFT">Draft</option>
            <option value="INACTIVE">Inactive</option>
            <option value="ARCHIVED">Archived</option>
          </select>

          <select
            aria-label="Sort templates"
            value={`${filters.sortBy ?? 'updatedAt'}:${filters.sortOrder ?? 'desc'}`}
            onChange={(e) => {
              const [sortBy, sortOrder] = e.target.value.split(':') as [
                CertificateTemplateFilters['sortBy'],
                CertificateTemplateFilters['sortOrder'],
              ];
              setFilters((prev) => ({ ...prev, sortBy, sortOrder, page: 1 }));
            }}
            className="rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700"
          >
            <option value="updatedAt:desc">Recently Updated</option>
            <option value="title:asc">Title (A–Z)</option>
            <option value="status:asc">Status</option>
            <option value="createdAt:desc">Newest Created</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => void templatesQuery.refetch()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {/* Template Directory */}
      {templatesQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-64 animate-pulse rounded-xl border border-zinc-200 bg-white p-4"
            />
          ))}
        </div>
      ) : templatesQuery.error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-6 text-center space-y-3">
          <div className="text-sm font-semibold text-rose-800">
            Could not load certificate templates.
          </div>
          <button
            type="button"
            onClick={() => void templatesQuery.refetch()}
            className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      ) : templates.length === 0 ? (
        <div className="rounded-xl border border-zinc-200 bg-white p-10 text-center space-y-3 shadow-sm">
          <Award className="mx-auto h-10 w-10 text-zinc-300" />
          <h3 className="text-base font-bold text-zinc-900">No Certificate Templates Yet</h3>
          <p className="mx-auto max-w-md text-xs text-zinc-500">
            Upload a Canva PNG certificate design and place dynamic recipient &amp; conference fields in the visual designer.
          </p>
          {canManage && (
            <button
              type="button"
              onClick={() => setNewOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Create First Template
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm transition hover:shadow-md"
            >
              <Link
                href={`/dashboard/certificates/${tpl.id}`}
                className="relative h-40 w-full overflow-hidden border-b border-zinc-100 bg-zinc-50"
              >
                <CertificateAssetPreview
                  editionId={editionId!}
                  assetId={tpl.currentVersion?.backgroundAsset?.id}
                  alt={tpl.title}
                />
                <div className="absolute right-2.5 top-2.5">
                  <CertificateStatusBadge status={tpl.status} />
                </div>
                <div className="absolute bottom-2 left-2.5 rounded bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white">
                  v{tpl.latestVersionNumber} · {tpl.currentVersion?.fieldCount ?? 0} field(s)
                </div>
              </Link>

              <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                <div>
                  <Link
                    href={`/dashboard/certificates/${tpl.id}`}
                    className="text-sm font-bold text-zinc-900 hover:text-indigo-600 line-clamp-1"
                  >
                    {tpl.title}
                  </Link>
                  <p className="mt-1 text-xs text-zinc-500 line-clamp-2 min-h-[32px]">
                    {tpl.description || 'No description provided.'}
                  </p>
                </div>

                <div className="text-[11px] text-zinc-500 space-y-0.5 border-t border-zinc-100 pt-2.5">
                  <div>Updated: {formatDate(tpl.updatedAt, timezone)}</div>
                  {tpl.createdBy && <div>Created by: {tpl.createdBy.name}</div>}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <Link
                    href={`/dashboard/certificates/${tpl.id}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    {canManage && tpl.status !== 'ARCHIVED' ? 'Edit Design' : 'View'}
                  </Link>

                  {canManage && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleDuplicate(tpl)}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Duplicate
                      </button>

                      {(tpl.status === 'DRAFT' || tpl.status === 'INACTIVE') && (
                        <button
                          type="button"
                          onClick={() => setConfirmAction({ type: 'activate', template: tpl })}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Activate
                        </button>
                      )}

                      {tpl.status === 'ACTIVE' && (
                        <button
                          type="button"
                          onClick={() => setConfirmAction({ type: 'deactivate', template: tpl })}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                        >
                          <PowerOff className="h-3.5 w-3.5" />
                          Deactivate
                        </button>
                      )}

                      {tpl.status !== 'ARCHIVED' && (
                        <button
                          type="button"
                          onClick={() => setConfirmAction({ type: 'archive', template: tpl })}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2 py-1.5 text-xs font-semibold text-zinc-500 hover:bg-rose-50 hover:text-rose-700"
                          title="Archive template"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pageData && pageData.totalPages > 1 && (
        <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-4 py-3 text-xs text-zinc-600 shadow-sm">
          <span>
            Page {pageData.page} of {pageData.totalPages} ({pageData.total} templates)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pageData.page <= 1}
              onClick={() =>
                setFilters((prev) => ({ ...prev, page: Math.max(1, (prev.page ?? 1) - 1) }))
              }
              className="rounded-lg border border-zinc-200 px-3 py-1 font-semibold hover:bg-zinc-50 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={pageData.page >= pageData.totalPages}
              onClick={() =>
                setFilters((prev) => ({ ...prev, page: (prev.page ?? 1) + 1 }))
              }
              className="rounded-lg border border-zinc-200 px-3 py-1 font-semibold hover:bg-zinc-50 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* New Template Dialog */}
      {editionId && (
        <NewTemplateDialog
          editionId={editionId}
          isOpen={newOpen}
          onClose={() => setNewOpen(false)}
          onCreated={(created) => {
            setNewOpen(false);
            router.push(`/dashboard/certificates/${created.id}`);
          }}
        />
      )}

      {/* Confirmation Dialog */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-zinc-900 capitalize">
              {confirmAction.type} Certificate Template?
            </h3>
            <p className="text-sm text-zinc-600">
              {confirmAction.type === 'activate'
                ? `Activating "${confirmAction.template.title}" makes this immutable snapshot selectable for Phase 2 certificate issuance.`
                : confirmAction.type === 'deactivate'
                  ? `Deactivating "${confirmAction.template.title}" stops future issuance without altering historical certificates.`
                  : `Archiving "${confirmAction.template.title}" makes it read-only and hides it from issuance workflows.`}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmedTransition()}
                className={`rounded-xl px-4 py-2 text-xs font-semibold text-white ${
                  confirmAction.type === 'activate'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : confirmAction.type === 'archive'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                Confirm {confirmAction.type}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
