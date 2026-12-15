'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  participantCertificatesApi,
  type DownloadedCertificatePdf,
  type ParticipantCertificateDetail,
  type ParticipantCertificatesListResponse,
  type ParticipantCertificatesQueryParams,
} from '../api/participant-certificates';
import { participantAttendanceApi, type ParticipantAttendanceResponse } from '../api/participant-attendance';
import { ParticipantApiError } from '../api/participant-client';

export const participantCertificateQueryKeys = {
  list: (
    editionId?: string,
    userId?: string,
    params?: ParticipantCertificatesQueryParams,
  ) =>
    [
      'participant',
      'certificates',
      'list',
      editionId,
      userId,
      params?.page ?? 1,
      params?.limit ?? 20,
      params?.q ?? '',
    ] as const,
  detail: (editionId?: string, certificateId?: string, userId?: string) =>
    ['participant', 'certificates', 'detail', editionId, certificateId, userId] as const,
  eligibility: (editionId?: string, userId?: string) =>
    ['participant', 'me-attendance', editionId, userId] as const,
};

function shouldRetryCertificateQuery(failureCount: number, err: unknown): boolean {
  if (
    err instanceof ParticipantApiError &&
    (err.status === 401 || err.status === 403 || err.status === 404)
  ) {
    return false;
  }
  return failureCount < 1;
}

export function useParticipantCertificates(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
  params: ParticipantCertificatesQueryParams = { page: 1, limit: 20 },
) {
  const certificatesQuery = useQuery<ParticipantCertificatesListResponse>({
    queryKey: participantCertificateQueryKeys.list(conferenceEditionId, userId, params),
    queryFn: ({ signal }) =>
      participantCertificatesApi.listMyCertificates(conferenceEditionId!, params, signal),
    enabled: Boolean(conferenceEditionId && userId),
    staleTime: 60_000,
    retry: shouldRetryCertificateQuery,
  });

  // Reuse existing /me/attendance eligibility contract strictly without client-side calculation
  const eligibilityQuery = useQuery<ParticipantAttendanceResponse>({
    queryKey: participantCertificateQueryKeys.eligibility(conferenceEditionId, userId),
    queryFn: ({ signal }) =>
      participantAttendanceApi.getMyAttendance(conferenceEditionId!, signal),
    enabled: Boolean(conferenceEditionId && userId),
    staleTime: 60_000,
    retry: shouldRetryCertificateQuery,
  });

  return {
    certificatesQuery,
    eligibilityQuery,
    items: certificatesQuery.data?.items ?? [],
    pagination: certificatesQuery.data
      ? {
          total: certificatesQuery.data.total,
          page: certificatesQuery.data.page,
          limit: certificatesQuery.data.limit,
          totalPages: certificatesQuery.data.totalPages,
          syncedAt: certificatesQuery.data.syncedAt,
        }
      : null,
    eligibility: eligibilityQuery.data?.certificateEligibility ?? null,
  };
}

export function useParticipantCertificateDetail(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
  certificateId: string,
) {
  const detailQuery = useQuery<ParticipantCertificateDetail>({
    queryKey: participantCertificateQueryKeys.detail(
      conferenceEditionId,
      certificateId,
      userId,
    ),
    queryFn: ({ signal }) =>
      participantCertificatesApi.getMyCertificate(
        conferenceEditionId!,
        certificateId,
        signal,
      ),
    enabled: Boolean(conferenceEditionId && userId && certificateId),
    staleTime: 30_000,
    retry: shouldRetryCertificateQuery,
  });

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFilename, setPreviewFilename] = useState<string | null>(null);
  const [isLoadingPdf, setIsLoadingPdf] = useState(false);
  const [pdfActionMode, setPdfActionMode] = useState<'preview' | 'download' | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const cachedBlobRef = useRef<DownloadedCertificatePdf | null>(null);

  const revokePreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
    setPreviewFilename(null);
  }, []);

  // Cleanup temporary blob URL and in-memory blob when certificate changes or unmounts
  useEffect(() => {
    cachedBlobRef.current = null;
    setPdfError(null);
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
      cachedBlobRef.current = null;
    };
  }, [conferenceEditionId, certificateId]);

  const fetchPdf = useCallback(async (): Promise<DownloadedCertificatePdf | null> => {
    if (!conferenceEditionId || !certificateId || !detailQuery.data) return null;
    if (detailQuery.data.status === 'REVOKED') {
      setPdfError('This certificate has been revoked and cannot be downloaded.');
      return null;
    }
    if (!detailQuery.data.pdfByteSize || detailQuery.data.pdfByteSize <= 0) {
      setPdfError('Certificate PDF file is not available on the server.');
      return null;
    }
    if (cachedBlobRef.current) {
      return cachedBlobRef.current;
    }
    const downloaded = await participantCertificatesApi.downloadMyCertificatePdf(
      conferenceEditionId,
      certificateId,
      detailQuery.data.certificateNumber,
    );
    cachedBlobRef.current = downloaded;
    return downloaded;
  }, [certificateId, conferenceEditionId, detailQuery.data]);

  const togglePreview = useCallback(async () => {
    if (previewUrlRef.current) {
      revokePreview();
      return;
    }
    if (isLoadingPdf) return;
    setPdfError(null);
    setPdfActionMode('preview');
    setIsLoadingPdf(true);
    try {
      const pdf = await fetchPdf();
      if (!pdf) return;
      const objUrl = URL.createObjectURL(pdf.blob);
      previewUrlRef.current = objUrl;
      setPreviewFilename(pdf.filename);
      setPreviewUrl(objUrl);
    } catch (err) {
      setPdfError(
        err instanceof ParticipantApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to load PDF preview.',
      );
    } finally {
      setIsLoadingPdf(false);
      setPdfActionMode(null);
    }
  }, [fetchPdf, isLoadingPdf, revokePreview]);

  const downloadPdf = useCallback(async () => {
    if (isLoadingPdf) return;
    setPdfError(null);
    setPdfActionMode('download');
    setIsLoadingPdf(true);
    let tempUrl: string | null = null;
    try {
      const pdf = await fetchPdf();
      if (!pdf) return;
      tempUrl = URL.createObjectURL(pdf.blob);
      const anchor = document.createElement('a');
      anchor.href = tempUrl;
      anchor.download = pdf.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch (err) {
      setPdfError(
        err instanceof ParticipantApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Unable to download certificate PDF.',
      );
    } finally {
      if (tempUrl) {
        URL.revokeObjectURL(tempUrl);
      }
      setIsLoadingPdf(false);
      setPdfActionMode(null);
    }
  }, [fetchPdf, isLoadingPdf]);

  return {
    certificate: detailQuery.data ?? null,
    isLoading: detailQuery.isLoading,
    isError: detailQuery.isError,
    error: detailQuery.error,
    refetch: detailQuery.refetch,
    previewUrl,
    previewFilename,
    isLoadingPdf,
    pdfActionMode,
    pdfError,
    clearPdfError: () => setPdfError(null),
    togglePreview,
    closePreview: revokePreview,
    downloadPdf,
  };
}
