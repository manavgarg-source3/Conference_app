'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Award, Ban, CheckCircle2, Loader2, ShieldX } from 'lucide-react';
import { certificateApi } from '@/features/certificates/api/certificate-api';
import type { PublicCertificateVerificationResult } from '@/features/certificates/api/certificate-types';

export default function PublicCertificateVerifyPage() {
  const params = useParams<{ token: string }>();
  const token = typeof params?.token === 'string' ? params.token : '';

  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<PublicCertificateVerificationResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    setErrorMsg(null);
    certificateApi
      .verifyPublicCertificate(token, ctrl.signal)
      .then((res) => setResult(res))
      .catch((err) => {
        if (!ctrl.signal.aborted) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to verify certificate right now.');
        }
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [token]);

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12 flex items-center justify-center">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm space-y-6">
        <div className="flex items-center gap-2.5 border-b border-zinc-100 pb-4">
          <Award className="h-6 w-6 text-indigo-600" />
          <div>
            <h1 className="text-lg font-bold text-zinc-900">Official Certificate Verification</h1>
            <p className="text-xs text-zinc-500">
              Privacy-preserving credential check backed by conference issuance records
            </p>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-10 gap-2 text-sm text-zinc-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            Verifying credential token...
          </div>
        ) : errorMsg ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            {errorMsg}
          </div>
        ) : !result || result.status === 'NOT_FOUND' ? (
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-6 text-center space-y-2">
            <ShieldX className="mx-auto h-10 w-10 text-zinc-400" />
            <h2 className="text-base font-bold text-zinc-900">Credential Not Found</h2>
            <p className="text-xs text-zinc-600">
              No certificate matches this verification link. Please confirm the URL with the certificate holder.
            </p>
          </div>
        ) : result.status === 'REVOKED' ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-rose-800">
              <Ban className="h-7 w-7 text-rose-600 shrink-0" />
              <div>
                <h2 className="text-base font-bold">Certificate Revoked or Superseded</h2>
                <p className="text-xs text-rose-700">
                  This credential is no longer valid for official verification.
                </p>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-xs border-t border-rose-200/70 pt-3">
              <div>
                <dt className="text-rose-700">Certificate Number</dt>
                <dd className="font-mono font-semibold text-rose-950">{result.certificateNumber}</dd>
              </div>
              <div>
                <dt className="text-rose-700">Conference</dt>
                <dd className="font-semibold text-rose-950">{result.conferenceName}</dd>
              </div>
            </dl>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
              <CheckCircle2 className="h-7 w-7 text-emerald-600 shrink-0" />
              <div>
                <h2 className="text-base font-bold">Valid Certificate</h2>
                <p className="text-xs text-emerald-800">
                  Verified authentic credential issued by {result.issuingOrganization ?? 'conference organizer'}.
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <dt className="text-zinc-500">Certificate Type</dt>
                <dd className="mt-0.5 font-semibold text-zinc-900">{result.certificateTypeName}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Certificate Number</dt>
                <dd className="mt-0.5 font-mono font-semibold text-zinc-900">{result.certificateNumber}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Conference Name</dt>
                <dd className="mt-0.5 font-semibold text-zinc-900">{result.conferenceName}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Issuing Organization</dt>
                <dd className="mt-0.5 font-semibold text-zinc-900">{result.issuingOrganization}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Issue Date</dt>
                <dd className="mt-0.5 font-semibold text-zinc-900">
                  {result.issuedAt ? new Date(result.issuedAt).toLocaleDateString() : '—'}
                </dd>
              </div>
              {result.recipientName ? (
                <div>
                  <dt className="text-zinc-500">Recipient</dt>
                  <dd className="mt-0.5 font-semibold text-zinc-900">{result.recipientName}</dd>
                </div>
              ) : null}
            </dl>
          </div>
        )}
      </div>
    </main>
  );
}
