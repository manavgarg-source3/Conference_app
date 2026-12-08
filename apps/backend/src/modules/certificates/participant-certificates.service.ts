import type { PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import type { AuthorizationContext } from '../authorization/authorization.service.js';
import { readCertificatePdfFile } from './certificate-pdf-storage.js';
import { buildPublicVerificationUrl } from './certificate-verification.service.js';

export class ParticipantCertificatesService {
  constructor(private readonly prisma: PrismaClient) {}

  async listMyCertificates(
    context: AuthorizationContext,
    query: { page: number; limit: number; q?: string | undefined }
  ) {
    const { userId, membershipId, conferenceEditionId } = context;

    const where = {
      conferenceEditionId,
      membershipId,
      recipientUserId: userId,
      deliveryRecords: {
        some: {
          channel: 'IN_APP' as const,
          state: 'AVAILABLE' as const,
        },
      },
      ...(query.q?.trim()
        ? {
            OR: [
              { certificateNumber: { contains: query.q.trim(), mode: 'insensitive' as const } },
              {
                certificateType: {
                  name: { contains: query.q.trim(), mode: 'insensitive' as const },
                },
              },
            ],
          }
        : {}),
    };

    const [total, items, edition, settings] = await Promise.all([
      this.prisma.certificate.count({ where }),
      this.prisma.certificate.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: [{ issuedAt: 'desc' }],
        include: {
          certificateType: { select: { id: true, code: true, name: true } },
        },
      }),
      this.prisma.conferenceEdition.findUnique({
        where: { id: conferenceEditionId },
        select: {
          name: true,
          editionCode: true,
          organization: { select: { name: true } },
        },
      }),
      this.prisma.certificateSettings.findUnique({
        where: { conferenceEditionId },
        select: { authorityName: true, organizationName: true },
      }),
    ]);

    const fallbackAuthority =
      settings?.organizationName || settings?.authorityName || edition?.organization?.name || '';

    return {
      items: items.map((cert) => {
        const authSnap = (cert.authoritySnapshot as Record<string, unknown>) ?? {};
        const issuingAuthority =
          (typeof authSnap.organizationName === 'string' && authSnap.organizationName) ||
          (typeof authSnap.authorityName === 'string' && authSnap.authorityName) ||
          fallbackAuthority;
        return {
          id: cert.id,
          certificateNumber: cert.certificateNumber,
          verificationToken: cert.verificationToken,
          verificationUrl: buildPublicVerificationUrl(cert.verificationToken),
          certificateTypeName: cert.certificateType.name,
          conferenceName: edition?.name ?? '',
          editionCode: edition?.editionCode ?? '',
          issuingAuthority,
          recipientName: cert.recipientName,
          status: cert.status,
          issuedAt: cert.issuedAt.toISOString(),
          revokedAt: cert.revokedAt?.toISOString() ?? null,
          pdfByteSize: cert.pdfByteSize,
          pdfSha256: cert.pdfSha256,
        };
      }),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
      syncedAt: new Date().toISOString(),
    };
  }

  async getMyCertificate(context: AuthorizationContext, certificateId: string) {
    const { userId, membershipId, conferenceEditionId } = context;

    const cert = await this.prisma.certificate.findFirst({
      where: {
        id: certificateId,
        conferenceEditionId,
        membershipId,
        recipientUserId: userId,
        deliveryRecords: {
          some: {
            channel: 'IN_APP',
            state: 'AVAILABLE',
          },
        },
      },
      include: {
        certificateType: { select: { id: true, code: true, name: true, description: true } },
      },
    });

    if (!cert) {
      throw new AppError('Certificate not found for this account.', 404, 'CERTIFICATE_NOT_FOUND');
    }

    const [edition, settings] = await Promise.all([
      this.prisma.conferenceEdition.findUnique({
        where: { id: conferenceEditionId },
        select: {
          name: true,
          editionCode: true,
          startDate: true,
          endDate: true,
          organization: { select: { name: true } },
        },
      }),
      this.prisma.certificateSettings.findUnique({
        where: { conferenceEditionId },
        select: { authorityName: true, authorityTitle: true, organizationName: true },
      }),
    ]);

    const authSnap = (cert.authoritySnapshot as Record<string, unknown>) ?? {};
    const issuingAuthority =
      (typeof authSnap.organizationName === 'string' && authSnap.organizationName) ||
      (typeof authSnap.authorityName === 'string' && authSnap.authorityName) ||
      settings?.organizationName ||
      settings?.authorityName ||
      edition?.organization?.name ||
      '';

    return {
      id: cert.id,
      certificateNumber: cert.certificateNumber,
      verificationToken: cert.verificationToken,
      verificationUrl: buildPublicVerificationUrl(cert.verificationToken),
      certificateTypeName: cert.certificateType.name,
      certificateTypeDescription: cert.certificateType.description,
      conferenceName: edition?.name ?? '',
      editionCode: edition?.editionCode ?? '',
      issuingAuthority,
      recipientName: cert.recipientName,
      status: cert.status,
      issuedAt: cert.issuedAt.toISOString(),
      revokedAt: cert.revokedAt?.toISOString() ?? null,
      revocationReason: cert.status === 'REVOKED' ? cert.revocationReason : null,
      pdfByteSize: cert.pdfByteSize,
      pdfSha256: cert.pdfSha256,
      syncedAt: new Date().toISOString(),
    };
  }

  async downloadMyCertificatePdf(context: AuthorizationContext, certificateId: string) {
    const { organizationId, userId, membershipId, conferenceEditionId } = context;

    const cert = await this.prisma.certificate.findFirst({
      where: {
        id: certificateId,
        conferenceEditionId,
        membershipId,
        recipientUserId: userId,
        deliveryRecords: {
          some: {
            channel: 'IN_APP',
            state: 'AVAILABLE',
          },
        },
      },
      select: {
        id: true,
        certificateNumber: true,
        status: true,
        pdfStorageKey: true,
        pdfSha256: true,
      },
    });

    if (!cert) {
      throw new AppError('Certificate not found for this account.', 404, 'CERTIFICATE_NOT_FOUND');
    }

    if (cert.status === 'REVOKED') {
      throw new AppError(
        'This certificate has been revoked and cannot be downloaded.',
        403,
        'CERTIFICATE_REVOKED'
      );
    }

    const bytes = await readCertificatePdfFile(cert.pdfStorageKey);

    await this.prisma.auditLog.create({
      data: {
        organizationId,
        conferenceEditionId,
        actorUserId: userId,
        action: 'certificate.participant.download',
        entityType: 'Certificate',
        entityId: cert.id,
        metadata: { certificateNumber: cert.certificateNumber },
      },
    });

    return {
      certificateNumber: cert.certificateNumber,
      pdfSha256: cert.pdfSha256,
      bytes,
    };
  }
}
