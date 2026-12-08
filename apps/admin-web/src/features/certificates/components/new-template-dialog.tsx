'use client';

import { useState } from 'react';
import { CheckCircle2, Upload, X } from 'lucide-react';
import { useToast } from '@/components/providers/toast-provider';
import type { CertificateAsset, CertificateTemplateDetail } from '../api/certificate-types';
import { useCertificateMutations } from '../hooks/use-certificates';
import { CertificateAssetPreview } from './certificate-asset-preview';

interface NewTemplateDialogProps {
  editionId: string;
  isOpen: boolean;
  onClose: () => void;
  onCreated: (template: CertificateTemplateDetail) => void;
}

export function NewTemplateDialog({
  editionId,
  isOpen,
  onClose,
  onCreated,
}: NewTemplateDialogProps) {
  const { notify } = useToast();
  const { uploadAsset, createTemplate } = useCertificateMutations(editionId);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [uploadedAsset, setUploadedAsset] = useState<CertificateAsset | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);

    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      setFormError('Please select a PNG (recommended) or JPEG certificate background.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFormError('Background image must be 10 MB or smaller.');
      return;
    }

    try {
      const asset = await uploadAsset.mutateAsync({ kind: 'BACKGROUND', file });
      setUploadedAsset(asset);
      notify(`Uploaded ${asset.widthPx}x${asset.heightPx}px background artwork.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to upload image.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (title.trim().length < 2) {
      setFormError('Template title must be at least 2 characters.');
      return;
    }
    if (!uploadedAsset) {
      setFormError('Please upload a PNG or JPEG certificate background image.');
      return;
    }

    try {
      const created = await createTemplate.mutateAsync({
        title: title.trim(),
        description: description.trim() || null,
        backgroundAssetId: uploadedAsset.id,
        fields: [],
      });
      notify('Draft certificate template created.');
      onCreated(created);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create template.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-zinc-900">New Certificate Template</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Upload your Canva PNG artwork and configure dynamic fields in the visual designer.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label htmlFor="cert-title" className="block text-xs font-semibold text-zinc-700 mb-1">
              Template Title <span className="text-rose-600">*</span>
            </label>
            <input
              id="cert-title"
              type="text"
              required
              minLength={2}
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Participant Certificate — IIIC 2027"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="cert-desc" className="block text-xs font-semibold text-zinc-700 mb-1">
              Description (optional)
            </label>
            <textarea
              id="cert-desc"
              rows={2}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe when or for whom this certificate template is intended..."
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Background Image (Canva PNG recommended, max 10 MB) <span className="text-rose-600">*</span>
            </label>

            {uploadedAsset ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>{uploadedAsset.originalFilename}</span>
                    <span className="font-normal text-emerald-700">
                      ({uploadedAsset.widthPx}×{uploadedAsset.heightPx}px)
                    </span>
                  </div>
                  <label className="cursor-pointer font-semibold text-indigo-600 hover:underline">
                    Replace
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      className="sr-only"
                      onChange={(e) => void handleFileChange(e)}
                    />
                  </label>
                </div>
                <div className="h-36 w-full overflow-hidden rounded-lg border border-zinc-200 bg-white">
                  <CertificateAssetPreview
                    editionId={editionId}
                    assetId={uploadedAsset.id}
                    alt="Uploaded background preview"
                  />
                </div>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50 px-4 py-7 text-center hover:border-indigo-400 hover:bg-indigo-50/30 transition">
                <Upload className="h-6 w-6 text-zinc-400" />
                <div className="text-xs font-semibold text-zinc-700">
                  {uploadAsset.isPending ? 'Validating & uploading PNG...' : 'Click to upload PNG or JPEG'}
                </div>
                <div className="text-[11px] text-zinc-500">
                  Preserves original aspect ratio cleanly without cropping or stretching.
                </div>
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  disabled={uploadAsset.isPending}
                  className="sr-only"
                  onChange={(e) => void handleFileChange(e)}
                />
              </label>
            )}
          </div>

          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploadAsset.isPending || createTemplate.isPending}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-sm"
            >
              {createTemplate.isPending ? 'Creating Draft...' : 'Create & Open Designer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
