'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSearch,
  Filter,
  Search,
  Square,
  XCircle,
} from 'lucide-react';
import type {
  CertificateRecipientType,
  CertificateTypeConfig,
  DiscoveredRecipientRecord,
  EligibilityOutcome,
  RecipientSearchFilters,
} from '../api/certificate-types';
import { useCertificateRecipientSearch } from '../hooks/use-certificates';

interface RecipientDiscoveryStepProps {
  editionId: string;
  certificateType: CertificateTypeConfig;
  selectedRecipientTypeFilter: CertificateRecipientType | 'ALL';
  selectedKeys: Set<string>;
  onToggleKey: (key: string) => void;
  onSelectPageKeys: (keys: string[], select: boolean) => void;
  onSelectAllMatching: (filters: {
    recipientType?: CertificateRecipientType;
    q?: string;
    category?: string;
    eligibilityStatus?: EligibilityOutcome;
    excludeAlreadyIssued: boolean;
  }) => void;
  onProceedExplicit: () => void;
  onBack: () => void;
  onQuickPreview: (recipient: DiscoveredRecipientRecord) => void;
  isCreatingSnapshot: boolean;
}

function EligibilityBadge({
  status,
  reasons,
}: {
  status: EligibilityOutcome;
  reasons: string[];
}) {
  const title = reasons.join(' | ');
  if (status === 'ELIGIBLE') {
    return (
      <span
        title={title}
        className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700"
      >
        <CheckCircle2 className="h-3.5 w-3.5" />
        Eligible
      </span>
    );
  }
  if (status === 'NEEDS_REVIEW') {
    return (
      <span
        title={title}
        className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800"
      >
        <AlertTriangle className="h-3.5 w-3.5" />
        Needs Review
      </span>
    );
  }
  return (
    <span
      title={title}
      className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700"
    >
      <XCircle className="h-3.5 w-3.5" />
      Ineligible
    </span>
  );
}

export function RecipientDiscoveryStep({
  editionId,
  certificateType,
  selectedRecipientTypeFilter,
  selectedKeys,
  onToggleKey,
  onSelectPageKeys,
  onSelectAllMatching,
  onProceedExplicit,
  onBack,
  onQuickPreview,
  isCreatingSnapshot,
}: RecipientDiscoveryStepProps) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [eligibilityStatus, setEligibilityStatus] = useState<EligibilityOutcome | 'ALL'>('ALL');
  const [categoryInput, setCategoryInput] = useState('');
  const [excludeAlreadyIssued, setExcludeAlreadyIssued] = useState(true);
  const [sortBy, setSortBy] = useState<'name' | 'email' | 'registrationId' | 'recipientType'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const filters: RecipientSearchFilters = {
    certificateTypeId: certificateType.id,
    recipientType:
      selectedRecipientTypeFilter === 'ALL' ? undefined : selectedRecipientTypeFilter,
    q: debouncedQ || undefined,
    category: categoryInput.trim() || undefined,
    eligibilityStatus: eligibilityStatus === 'ALL' ? undefined : eligibilityStatus,
    page,
    limit: 20,
    sortBy,
    sortOrder,
  };

  const { data, isLoading, isError, error } = useCertificateRecipientSearch(editionId, filters);

  const pageKeys = data?.items.map((item) => item.recipientKey) ?? [];
  const allPageSelected =
    pageKeys.length > 0 && pageKeys.every((key) => selectedKeys.has(key));

  return (
    <div className="space-y-5" data-testid="recipient-discovery-step">
      {/* Filter & Summary Bar */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-900">
              Recipient Discovery & Eligibility Evaluation
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Policy: <span className="font-medium text-zinc-700">{certificateType.name}</span>{' '}
              ({certificateType.eligibilityPolicy.mode} of{' '}
              {certificateType.eligibilityPolicy.rules.length} rule
              {certificateType.eligibilityPolicy.rules.length === 1 ? '' : 's'})
            </p>
          </div>

          {data ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 border border-emerald-200">
                Eligible: {data.summary.eligible}
              </span>
              <span className="rounded-lg bg-amber-50 px-2.5 py-1 font-medium text-amber-800 border border-amber-200">
                Needs Review: {data.summary.needsReview}
              </span>
              <span className="rounded-lg bg-rose-50 px-2.5 py-1 font-medium text-rose-700 border border-rose-200">
                Ineligible: {data.summary.ineligible}
              </span>
              <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-medium text-indigo-700 border border-indigo-200">
                Already Issued: {data.summary.alreadyIssued}
              </span>
            </div>
          ) : null}
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search name, email, registration ID..."
              aria-label="Search recipients"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </label>

          <label className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-700">
            <Filter className="h-4 w-4 text-zinc-400 shrink-0" />
            <select
              value={eligibilityStatus}
              onChange={(e) => {
                setEligibilityStatus(e.target.value as EligibilityOutcome | 'ALL');
                setPage(1);
              }}
              aria-label="Filter by eligibility"
              className="w-full bg-transparent text-sm focus:outline-none"
            >
              <option value="ALL">All Eligibility States</option>
              <option value="ELIGIBLE">Eligible Only</option>
              <option value="NEEDS_REVIEW">Needs Review Only</option>
              <option value="INELIGIBLE">Ineligible Only</option>
            </select>
          </label>

          <input
            type="text"
            value={categoryInput}
            onChange={(e) => {
              setCategoryInput(e.target.value);
              setPage(1);
            }}
            placeholder="Filter category / role..."
            aria-label="Filter by category or role"
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />

          <div className="flex gap-2">
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'name' | 'email' | 'registrationId' | 'recipientType')
              }
              aria-label="Sort by"
              className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-700 focus:outline-none"
            >
              <option value="name">Sort: Name</option>
              <option value="email">Sort: Email</option>
              <option value="registrationId">Sort: Reg ID</option>
              <option value="recipientType">Sort: Role</option>
            </select>
            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
              className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              {sortOrder.toUpperCase()}
            </button>
          </div>
        </div>

        {/* Selection Mode Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold text-zinc-700">
              Selected manually: <span className="text-indigo-600">{selectedKeys.size}</span>
            </span>

            <label className="inline-flex items-center gap-1.5 text-xs text-zinc-600 cursor-pointer">
              <input
                type="checkbox"
                checked={excludeAlreadyIssued}
                onChange={(e) => setExcludeAlreadyIssued(e.target.checked)}
                className="rounded border-zinc-300 text-indigo-600"
              />
              Exclude already issued when selecting all matching
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!data || data.total === 0 || isCreatingSnapshot}
              onClick={() =>
                onSelectAllMatching({
                  recipientType:
                    selectedRecipientTypeFilter === 'ALL'
                      ? undefined
                      : selectedRecipientTypeFilter,
                  q: debouncedQ || undefined,
                  category: categoryInput.trim() || undefined,
                  eligibilityStatus:
                    eligibilityStatus === 'ALL' ? undefined : eligibilityStatus,
                  excludeAlreadyIssued,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
            >
              Select All Matching ({data?.total ?? 0}) & Review
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
        {isLoading ? (
          <div className="p-10 text-center text-sm text-zinc-500">
            Evaluating recipient eligibility across this conference edition...
          </div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-rose-600">
            {error instanceof Error ? error.message : 'Failed to load recipients.'}
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-500">
            No conference recipients matched the current filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <button
                      type="button"
                      onClick={() => onSelectPageKeys(pageKeys, !allPageSelected)}
                      aria-label={allPageSelected ? 'Deselect page' : 'Select page'}
                      className="text-zinc-600 hover:text-indigo-600"
                    >
                      {allPageSelected ? (
                        <CheckSquare className="h-4 w-4 text-indigo-600" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>
                  </th>
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Role / Category</th>
                  <th className="px-4 py-3">Eligibility & Reasons</th>
                  <th className="px-4 py-3">Issuance Status</th>
                  <th className="px-4 py-3 text-right">Preview</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {data.items.map((item) => {
                  const checked = selectedKeys.has(item.recipientKey);
                  return (
                    <tr
                      key={item.recipientKey}
                      className={checked ? 'bg-indigo-50/40' : 'hover:bg-zinc-50/70'}
                    >
                      <td className="px-4 py-3 align-top">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleKey(item.recipientKey)}
                          aria-label={`Select ${item.name}`}
                          className="mt-1 h-4 w-4 rounded border-zinc-300 text-indigo-600"
                        />
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="font-semibold text-zinc-900">{item.name}</div>
                        <div className="text-xs text-zinc-500">{item.email}</div>
                        <div className="mt-0.5 text-[11px] font-mono text-zinc-500">
                          {item.registrationId}
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <span className="inline-block rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
                          {item.recipientType.replace('_', ' ')}
                        </span>
                        {item.categoryOrRole ? (
                          <div className="mt-1 text-xs text-zinc-600">{item.categoryOrRole}</div>
                        ) : null}
                        {item.organization ? (
                          <div className="text-[11px] text-zinc-400">{item.organization}</div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <EligibilityBadge
                          status={item.eligibility.status}
                          reasons={item.eligibility.reasons}
                        />
                        <ul className="mt-1.5 space-y-0.5 text-[11px] text-zinc-600">
                          {item.eligibility.reasons.slice(0, 2).map((reason, idx) => (
                            <li key={idx}>• {reason}</li>
                          ))}
                        </ul>
                        {item.missingRequiredData.length > 0 ? (
                          <div className="mt-1 text-[11px] font-medium text-rose-600">
                            Missing data: {item.missingRequiredData.join(', ')}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 align-top">
                        {item.duplicateStatus.outcome === 'ALREADY_ISSUED' ? (
                          <div>
                            <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                              Already Issued
                            </span>
                            {item.duplicateStatus.existingCertificateNumber ? (
                              <div className="mt-1 text-[11px] font-mono text-zinc-500">
                                {item.duplicateStatus.existingCertificateNumber}
                              </div>
                            ) : null}
                          </div>
                        ) : item.duplicateStatus.outcome === 'PENDING_IN_BATCH' ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                            <Clock className="h-3 w-3" />
                            Pending in Batch
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-zinc-600">Ready (New)</span>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top text-right">
                        <button
                          type="button"
                          onClick={() => onQuickPreview(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                        >
                          <FileSearch className="h-3.5 w-3.5 text-indigo-600" />
                          PDF Preview
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {data && data.totalPages > 1 ? (
          <div className="flex items-center justify-between border-t border-zinc-200 bg-zinc-50 px-4 py-3 text-xs text-zinc-600">
            <span>
              Page {data.page} of {data.totalPages} ({data.total} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={data.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 font-medium disabled:opacity-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={data.page >= data.totalPages}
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

      {/* Footer Navigation */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
        >
          Back to Setup
        </button>

        <button
          type="button"
          disabled={selectedKeys.size === 0 || isCreatingSnapshot}
          onClick={onProceedExplicit}
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 shadow-sm"
        >
          {isCreatingSnapshot
            ? 'Preparing Preflight Snapshot...'
            : `Review ${selectedKeys.size} Selected Recipient${selectedKeys.size === 1 ? '' : 's'}`}
        </button>
      </div>
    </div>
  );
}
