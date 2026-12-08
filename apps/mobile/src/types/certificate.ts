export type CertificateValidityStatus = 'ISSUED' | 'SUPERSEDED' | 'REVOKED';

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
  status: CertificateValidityStatus;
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
