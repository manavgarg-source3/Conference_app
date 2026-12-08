'use client';

import type { CertificateTemplateStatus } from '../api/certificate-types';

const STATUS_STYLES: Record<
  CertificateTemplateStatus,
  { label: string; className: string }
> = {
  ACTIVE: {
    label: 'Active',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  DRAFT: {
    label: 'Draft',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  INACTIVE: {
    label: 'Inactive',
    className: 'border-zinc-200 bg-zinc-100 text-zinc-700',
  },
  ARCHIVED: {
    label: 'Archived',
    className: 'border-slate-200 bg-slate-100 text-slate-600',
  },
};

export function CertificateStatusBadge({ status }: { status: CertificateTemplateStatus }) {
  const meta = STATUS_STYLES[status] ?? STATUS_STYLES.DRAFT;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}
