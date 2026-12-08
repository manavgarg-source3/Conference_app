'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Mail, Save, ShieldAlert, ShieldCheck, Upload } from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { useToast } from '@/components/providers/toast-provider';
import type { CertificateAssetKind } from '@/features/certificates/api/certificate-types';
import { CertificateAssetPreview } from '@/features/certificates/components/certificate-asset-preview';
import {
  useCertificateMutations,
  useCertificateSettings,
} from '@/features/certificates/hooks/use-certificates';

const EMAIL_PLACEHOLDERS = [
  '{name}',
  '{conference_name}',
  '{conference_edition}',
  '{certificate_type}',
  '{certificate_number}',
  '{verify_url}',
] as const;

export default function CertificateSettingsPage() {
  const { activeConference, hasPermission } = useSession();
  const { notify } = useToast();
  const editionId = activeConference?.id;

  const canRead =
    hasPermission('certificate.settings.read') ||
    hasPermission('certificate.settings.manage') ||
    hasPermission('certificate.template.read');
  const canManage = hasPermission('certificate.settings.manage');

  const settingsQuery = useCertificateSettings(editionId);
  const mutations = useCertificateMutations(editionId);

  const [authorityName, setAuthorityName] = useState('');
  const [authorityTitle, setAuthorityTitle] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [signerName, setSignerName] = useState('');
  const [signerDesignation, setSignerDesignation] = useState('');
  const [signatureAssetId, setSignatureAssetId] = useState<string | null>(null);
  const [sealAssetId, setSealAssetId] = useState<string | null>(null);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBodyTemplate, setEmailBodyTemplate] = useState('');
  const [showRecipientNameOnPublicVerify, setShowRecipientNameOnPublicVerify] = useState(false);
  const [revision, setRevision] = useState<number | undefined>(undefined);

  useEffect(() => {
    const s = settingsQuery.data;
    if (!s) return;
    setAuthorityName(s.authorityName ?? '');
    setAuthorityTitle(s.authorityTitle ?? '');
    setOrganizationName(s.organizationName ?? '');
    setSignerName(s.signerName ?? '');
    setSignerDesignation(s.signerDesignation ?? '');
    setSignatureAssetId(s.signatureAssetId);
    setSealAssetId(s.sealAssetId);
    setEmailSubject(s.emailSubject ?? '');
    setEmailBodyTemplate(s.emailBodyTemplate ?? '');
    setShowRecipientNameOnPublicVerify(Boolean(s.showRecipientNameOnPublicVerify));
    setRevision(s.revision > 0 ? s.revision : undefined);
  }, [settingsQuery.data]);

  if (!canRead) {
    return (
      <div className="p-8 text-center">
        <ShieldAlert className="mx-auto mb-3 h-11 w-11 text-rose-500" />
        <h2 className="text-lg font-bold text-zinc-900">Access Restricted</h2>
        <p className="mt-1 text-sm text-zinc-600">
          You lack permission to view Certificate Settings for this conference edition.
        </p>
      </div>
    );
  }

  const handleAssetUpload = async (
    kind: Extract<CertificateAssetKind, 'SIGNATURE' | 'SEAL'>,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !canManage) return;
    try {
      const asset = await mutations.uploadAsset.mutateAsync({ kind, file });
      if (kind === 'SIGNATURE') setSignatureAssetId(asset.id);
      else setSealAssetId(asset.id);
      notify(`${kind === 'SIGNATURE' ? 'Signature' : 'Official seal'} uploaded.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Asset upload failed.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    try {
      const saved = await mutations.updateSettings.mutateAsync({
        authorityName: authorityName.trim() || null,
        authorityTitle: authorityTitle.trim() || null,
        organizationName: organizationName.trim() || null,
        signerName: signerName.trim() || null,
        signerDesignation: signerDesignation.trim() || null,
        signatureAssetId,
        sealAssetId,
        emailSubject: emailSubject.trim() || null,
        emailBodyTemplate: emailBodyTemplate.trim() || null,
        showRecipientNameOnPublicVerify,
        expectedRevision: revision,
      });
      setRevision(saved.revision);
      notify('Certificate settings saved.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save certificate settings.');
    }
  };

  return (
    <div className="page-stack max-w-4xl" data-testid="certificate-settings-page">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/dashboard/certificates"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Certificate Management
          </Link>
          <h1>Certificate Settings</h1>
          <p className="muted">
            Configure issuing authority metadata, authorized signature/seal assets, and email copy for{' '}
            <strong>{activeConference?.name ?? 'this conference edition'}</strong>.
          </p>
        </div>
      </header>

      <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
        {/* Issuing Authority */}
        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-zinc-100 pb-3">
            <ShieldCheck className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-bold text-zinc-900">Issuing Authority</h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Issuing Authority Name
              </label>
              <input
                type="text"
                disabled={!canManage}
                value={authorityName}
                onChange={(e) => setAuthorityName(e.target.value)}
                placeholder="Enter authority name"
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Authority Title
              </label>
              <input
                type="text"
                disabled={!canManage}
                value={authorityTitle}
                onChange={(e) => setAuthorityTitle(e.target.value)}
                placeholder="Enter authority title"
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Organization
              </label>
              <input
                type="text"
                disabled={!canManage}
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder="Enter organization name"
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Signer Name
              </label>
              <input
                type="text"
                disabled={!canManage}
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="Enter authorized signer name"
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Signer Designation
              </label>
              <input
                type="text"
                disabled={!canManage}
                value={signerDesignation}
                onChange={(e) => setSignerDesignation(e.target.value)}
                placeholder="Enter signer designation"
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2">
            {/* Signature Upload */}
            <div className="rounded-xl border border-zinc-200 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-zinc-700">
                <span>Authorized Signature (PNG/JPG)</span>
                {signatureAssetId && canManage && (
                  <button
                    type="button"
                    onClick={() => setSignatureAssetId(null)}
                    className="text-rose-600 hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>
              <div className="h-24 overflow-hidden rounded-lg border border-zinc-100 bg-zinc-50">
                {editionId && (
                  <CertificateAssetPreview
                    editionId={editionId}
                    assetId={signatureAssetId}
                    alt="Signature preview"
                  />
                )}
              </div>
              {canManage && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50">
                  <Upload className="h-3.5 w-3.5" />
                  Upload Signature
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    className="sr-only"
                    onChange={(e) => void handleAssetUpload('SIGNATURE', e)}
                  />
                </label>
              )}
            </div>

            {/* Seal Upload */}
            <div className="rounded-xl border border-zinc-200 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-zinc-700">
                <span>Authorized Seal / Logo (PNG/JPG)</span>
                {sealAssetId && canManage && (
                  <button
                    type="button"
                    onClick={() => setSealAssetId(null)}
                    className="text-rose-600 hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>
              <div className="h-24 overflow-hidden rounded-lg border border-zinc-100 bg-zinc-50">
                {editionId && (
                  <CertificateAssetPreview
                    editionId={editionId}
                    assetId={sealAssetId}
                    alt="Official seal preview"
                  />
                )}
              </div>
              {canManage && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50">
                  <Upload className="h-3.5 w-3.5" />
                  Upload Seal / Logo
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    className="sr-only"
                    onChange={(e) => void handleAssetUpload('SEAL', e)}
                  />
                </label>
              )}
            </div>
          </div>
        </section>

        {/* Email Configuration (Prepared for Phase 3 Delivery) */}
        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-zinc-100 pb-3">
            <Mail className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-bold text-zinc-900">
              Email Configuration (Phase 3 Delivery Integration)
            </h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Email Subject
            </label>
            <input
              type="text"
              disabled={!canManage}
              maxLength={255}
              value={emailSubject}
              onChange={(e) => setEmailSubject(e.target.value)}
              placeholder="Your Certificate for {conference_name}"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">
              Email Body Template
            </label>
            <textarea
              rows={4}
              disabled={!canManage}
              maxLength={5000}
              value={emailBodyTemplate}
              onChange={(e) => setEmailBodyTemplate(e.target.value)}
              placeholder="Dear {name}, thank you for participating in {conference_name} ({conference_edition})."
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
            />
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
              <span>Supported placeholders:</span>
              {EMAIL_PLACEHOLDERS.map((ph) => (
                <button
                  key={ph}
                  type="button"
                  disabled={!canManage}
                  onClick={() => setEmailBodyTemplate((prev) => `${prev}${prev ? ' ' : ''}${ph}`)}
                  className="rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[11px] text-zinc-700 hover:bg-indigo-50"
                >
                  {ph}
                </button>
              ))}
            </div>
          </div>
          <div className="border-t border-zinc-100 pt-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canManage}
                checked={showRecipientNameOnPublicVerify}
                onChange={(e) => setShowRecipientNameOnPublicVerify(e.target.checked)}
                className="rounded border-zinc-300 text-indigo-600"
              />
              Display recipient full name on public QR verification page (/verify/[token])
            </label>
          </div>
        </section>

        {/* Gradient Presets Policy */}
        <section className="rounded-xl border border-zinc-200 bg-zinc-50 p-5 text-xs text-zinc-600 space-y-1">
          <div className="font-bold text-zinc-800">Gradient Presets Policy</div>
          <p>
            Solid text colors are enforced across both the visual designer and the `pdf-lib` PDF rendering engine to guarantee exact visual parity. Gradient text presets remain disabled until rasterized text layers are explicitly introduced.
          </p>
        </section>

        {canManage && (
          <div className="flex items-center justify-end gap-3">
            <button
              type="submit"
              disabled={mutations.updateSettings.isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 shadow-sm"
            >
              <Save className="h-4 w-4" />
              {mutations.updateSettings.isPending ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
