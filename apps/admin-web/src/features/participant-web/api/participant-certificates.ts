import {
  ParticipantApiError,
  participantRequest,
  participantRequestBlob,
} from './participant-client';

export type ParticipantCertificateStatus = 'ISSUED' | 'SUPERSEDED' | 'REVOKED';

export interface ParticipantCertificateSummary {
  id: string;
  certificateNumber: string;
  verificationToken: string;
  verificationUrl: string;
  certificateTypeName: string;
  conferenceName: string;
  editionCode: string;
  issuingAuthority: string;
  recipientName: string;
  status: ParticipantCertificateStatus;
  issuedAt: string;
  revokedAt: string | null;
  pdfByteSize: number;
  pdfSha256: string;
}

export interface ParticipantCertificateDetail extends ParticipantCertificateSummary {
  certificateTypeDescription: string | null;
  revocationReason: string | null;
  syncedAt: string;
}

export interface ParticipantCertificatesListResponse {
  items: ParticipantCertificateSummary[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  syncedAt: string;
}

export interface ParticipantCertificatesQueryParams {
  page?: number;
  limit?: number;
  q?: string;
}

export interface DownloadedCertificatePdf {
  blob: Blob;
  filename: string;
  contentType: string;
}

async function verifyPdfMagicHeader(blob: Blob): Promise<boolean> {
  if (blob.size < 4) return false;
  try {
    const headerSlice = blob.slice(0, 4);
    const buf =
      typeof headerSlice.arrayBuffer === 'function'
        ? await headerSlice.arrayBuffer()
        : await new Response(headerSlice).arrayBuffer();
    const bytes = new Uint8Array(buf);
    return (
      bytes[0] === 0x25 && // %
      bytes[1] === 0x50 && // P
      bytes[2] === 0x44 && // D
      bytes[3] === 0x46 // F
    );
  } catch {
    return false;
  }
}

export const participantCertificatesApi = {
  listMyCertificates(
    conferenceEditionId: string,
    params: ParticipantCertificatesQueryParams = {},
    signal?: AbortSignal,
  ) {
    const search = new URLSearchParams();
    if (params.page) search.set('page', String(params.page));
    if (params.limit) search.set('limit', String(params.limit));
    if (params.q?.trim()) search.set('q', params.q.trim());
    const qs = search.toString();
    const suffix = qs ? `?${qs}` : '';

    return participantRequest<ParticipantCertificatesListResponse>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/certificates/my${suffix}`,
      { method: 'GET', signal },
    );
  },

  getMyCertificate(
    conferenceEditionId: string,
    certificateId: string,
    signal?: AbortSignal,
  ) {
    return participantRequest<ParticipantCertificateDetail>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/certificates/my/${encodeURIComponent(certificateId)}`,
      { method: 'GET', signal },
    );
  },

  async downloadMyCertificatePdf(
    conferenceEditionId: string,
    certificateId: string,
    fallbackNumber: string,
    signal?: AbortSignal,
  ): Promise<DownloadedCertificatePdf> {
    const res = await participantRequestBlob(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/certificates/my/${encodeURIComponent(certificateId)}/download`,
      { method: 'GET', accept: 'application/pdf', signal },
    );

    if (!res.contentType.toLowerCase().includes('application/pdf')) {
      throw new ParticipantApiError(
        'Server returned an unexpected content type instead of a PDF document.',
        422,
        'INVALID_PDF_MIME',
      );
    }

    const isPdfHeaderValid = await verifyPdfMagicHeader(res.blob);
    if (!isPdfHeaderValid) {
      throw new ParticipantApiError(
        'Downloaded file is not a valid PDF document.',
        422,
        'INVALID_PDF_HEADER',
      );
    }

    return {
      blob: res.blob,
      contentType: 'application/pdf',
      filename: res.filename || `${fallbackNumber || 'certificate'}.pdf`,
    };
  },
};
