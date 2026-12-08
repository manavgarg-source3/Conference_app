import QRCode from 'qrcode';
import { SignJWT, jwtVerify } from 'jose';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { env } from '../../config/env.js';
import { readCertificatePdfFile } from './certificate-pdf-storage.js';

function getDownloadTokenSecret(): Uint8Array {
  return Buffer.from(env.ACCESS_TOKEN_SECRET, 'utf-8');
}

export function getPublicVerificationBaseUrl(): string {
  if (env.CERTIFICATE_VERIFY_BASE_URL) {
    return env.CERTIFICATE_VERIFY_BASE_URL.replace(/\/$/, '');
  }
  try {
    const u = new URL(env.ACTIVATION_BASE_URL);
    return `${u.origin}/verify`;
  } catch {
    return 'http://localhost:3000/verify';
  }
}

export function buildPublicVerificationUrl(verificationToken: string): string {
  return `${getPublicVerificationBaseUrl()}/${encodeURIComponent(verificationToken)}`;
}

export async function generateVerificationQrPng(verificationToken: string): Promise<Buffer> {
  const url = buildPublicVerificationUrl(verificationToken);
  return QRCode.toBuffer(url, {
    type: 'png',
    width: 280,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#0f172a', light: '#ffffff' },
  });
}

export async function generateVerificationQrDataUrl(verificationToken: string): Promise<string> {
  const url = buildPublicVerificationUrl(verificationToken);
  return QRCode.toDataURL(url, {
    width: 240,
    margin: 1,
    errorCorrectionLevel: 'M',
  });
}

export async function signCertificateEmailDownloadToken(params: {
  certificateId: string;
  conferenceEditionId: string;
  expiresInSeconds?: number;
}): Promise<string> {
  const ttl = params.expiresInSeconds ?? 7 * 24 * 60 * 60;
  return new SignJWT({
    purpose: 'certificate_email_download',
    certificateId: params.certificateId,
    conferenceEditionId: params.conferenceEditionId,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(getDownloadTokenSecret());
}

export async function verifyCertificateEmailDownloadToken(token: string): Promise<{
  certificateId: string;
  conferenceEditionId: string;
}> {
  try {
    const { payload } = await jwtVerify(token, getDownloadTokenSecret(), {
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });
    if (
      payload.purpose !== 'certificate_email_download' ||
      typeof payload.certificateId !== 'string' ||
      typeof payload.conferenceEditionId !== 'string'
    ) {
      throw new Error('Invalid certificate download token payload');
    }
    return {
      certificateId: payload.certificateId,
      conferenceEditionId: payload.conferenceEditionId,
    };
  } catch {
    throw new AppError(
      'Certificate download link is invalid or has expired.',
      401,
      'INVALID_CERTIFICATE_DOWNLOAD_TOKEN'
    );
  }
}

export interface PublicCertificateVerificationResult {
  status: 'VALID' | 'REVOKED' | 'NOT_FOUND';
  certificateNumber: string | null;
  certificateTypeName: string | null;
  conferenceName: string | null;
  editionCode: string | null;
  issuingOrganization: string | null;
  issuedAt: string | null;
  revokedAt: string | null;
  recipientName: string | null;
}

export class CertificateVerificationService {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Constant-shape public verification returning strictly permitted metadata.
   * Never exposes email, phone, registration ID, userId, membershipId, or storage paths.
   */
  async verifyByToken(verificationToken: string): Promise<PublicCertificateVerificationResult> {
    const trimmed = verificationToken.trim();
    if (!trimmed || trimmed.length > 96 || !/^[A-Za-z0-9_-]+$/.test(trimmed)) {
      return {
        status: 'NOT_FOUND',
        certificateNumber: null,
        certificateTypeName: null,
        conferenceName: null,
        editionCode: null,
        issuingOrganization: null,
        issuedAt: null,
        revokedAt: null,
        recipientName: null,
      };
    }

    const cert = await this.prisma.certificate.findUnique({
      where: { verificationToken: trimmed },
      select: {
        conferenceEditionId: true,
        certificateNumber: true,
        status: true,
        isActiveForScope: true,
        recipientName: true,
        authoritySnapshot: true,
        issuedAt: true,
        revokedAt: true,
        certificateType: { select: { name: true } },
      },
    });

    if (!cert) {
      return {
        status: 'NOT_FOUND',
        certificateNumber: null,
        certificateTypeName: null,
        conferenceName: null,
        editionCode: null,
        issuingOrganization: null,
        issuedAt: null,
        revokedAt: null,
        recipientName: null,
      };
    }

    const [edition, settings] = await Promise.all([
      this.prisma.conferenceEdition.findUnique({
        where: { id: cert.conferenceEditionId },
        select: {
          name: true,
          editionCode: true,
          organization: { select: { name: true } },
        },
      }),
      this.prisma.certificateSettings.findUnique({
        where: { conferenceEditionId: cert.conferenceEditionId },
        select: { organizationName: true, authorityName: true, showRecipientNameOnPublicVerify: true },
      }),
    ]);

    const authoritySnap = (cert.authoritySnapshot as Record<string, unknown>) ?? {};
    const issuingOrg =
      (typeof authoritySnap.organizationName === 'string' && authoritySnap.organizationName) ||
      settings?.organizationName ||
      settings?.authorityName ||
      edition?.organization?.name ||
      null;

    const isRevokedOrSuperseded = cert.status !== 'ISSUED';
    const showName = Boolean(settings?.showRecipientNameOnPublicVerify);

    return {
      status: isRevokedOrSuperseded ? 'REVOKED' : 'VALID',
      certificateNumber: cert.certificateNumber,
      certificateTypeName: cert.certificateType.name,
      conferenceName: edition?.name ?? null,
      editionCode: edition?.editionCode ?? null,
      issuingOrganization: issuingOrg,
      issuedAt: cert.issuedAt.toISOString(),
      revokedAt: cert.revokedAt ? cert.revokedAt.toISOString() : null,
      recipientName: showName ? cert.recipientName : null,
    };
  }

  /**
   * Resolves a time-limited signed email download token to private PDF bytes.
   * Blocks downloads if the certificate has been REVOKED.
   */
  async downloadBySignedEmailToken(token: string) {
    const verified = await verifyCertificateEmailDownloadToken(token);
    const cert = await this.prisma.certificate.findFirst({
      where: {
        id: verified.certificateId,
        conferenceEditionId: verified.conferenceEditionId,
      },
      select: {
        certificateNumber: true,
        status: true,
        pdfStorageKey: true,
      },
    });
    if (!cert) {
      throw new AppError('Certificate not found.', 404, 'CERTIFICATE_NOT_FOUND');
    }
    if (cert.status === 'REVOKED') {
      throw new AppError('This certificate has been revoked and can no longer be downloaded.', 403, 'CERTIFICATE_REVOKED');
    }
    const bytes = await readCertificatePdfFile(cert.pdfStorageKey);
    return { certificateNumber: cert.certificateNumber, bytes };
  }
}
