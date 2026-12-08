import { randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import {
  assertPermissions,
  type AuthorizationContext,
} from '../authorization/authorization.service.js';
import {
  reconcileCertificateBatchCounters,
  type CertificateBatchWorker,
} from './certificate-batch-worker.js';
import {
  CertificateEligibilityService,
  resolveCertificateFieldValuesForRecipient,
} from './certificate-eligibility.service.js';
import { readCertificatePdfFile } from './certificate-pdf-storage.js';
import { renderCertificatePreviewPdf } from './certificate-pdf-renderer.service.js';
import {
  certificateFieldSchema,
  type CertificateFieldConfig,
  type ParsedBatchDetailQuery,
  type ParsedConfirmIssuanceBatch,
  type ParsedListBatchesQuery,
  type ParsedListIssuedCertificatesQuery,
} from './certificate-validation.js';

function csvEscape(value: unknown): string {
  let str = value == null ? '' : String(value);
  // Protect against CSV formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export class CertificateIssuanceService {
  private readonly eligibilityService: CertificateEligibilityService;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly batchWorker?: CertificateBatchWorker
  ) {
    this.eligibilityService = new CertificateEligibilityService(prisma);
  }

  async previewRecipientPdf(
    context: AuthorizationContext,
    input: {
      certificateTypeId: string;
      templateId: string;
      recipientKey: string;
    }
  ) {
    assertPermissions(context, ['certificate.issue']);
    const { conferenceEditionId } = context;

    const [template, edition, pool] = await Promise.all([
      this.prisma.certificateTemplate.findFirst({
        where: { id: input.templateId, conferenceEditionId },
      }),
      this.prisma.conferenceEdition.findUnique({
        where: { id: conferenceEditionId },
        select: {
          name: true,
          editionCode: true,
          startDate: true,
          endDate: true,
          timezone: true,
          venueName: true,
        },
      }),
      this.eligibilityService.loadEditionCandidatePool(
        conferenceEditionId,
        input.certificateTypeId
      ),
    ]);

    if (!template || template.status !== 'ACTIVE' || !template.activeVersionId) {
      throw new AppError('Active certificate template is required for recipient preview.', 400, 'TEMPLATE_NOT_ACTIVE');
    }
    if (!edition) {
      throw new AppError('Conference edition not found.', 404, 'EDITION_NOT_FOUND');
    }

    const version = await this.prisma.certificateTemplateVersion.findUnique({
      where: { id: template.activeVersionId },
      include: { backgroundAsset: true },
    });
    if (!version || !version.backgroundAsset) {
      throw new AppError('Template background asset missing.', 400, 'BACKGROUND_REQUIRED_FOR_PREVIEW');
    }

    const recipient = pool.candidates.find((c) => c.recipientKey === input.recipientKey);
    if (!recipient) {
      throw new AppError('Recipient not found in this conference edition.', 404, 'RECIPIENT_NOT_FOUND');
    }

    const parsedFields: CertificateFieldConfig[] = [];
    for (const f of Array.isArray(version.fields) ? version.fields : []) {
      const check = certificateFieldSchema.safeParse(f);
      if (check.success) parsedFields.push(check.data);
    }

    const values = resolveCertificateFieldValuesForRecipient({
      recipient,
      conferenceName: edition.name,
      editionCode: edition.editionCode,
      startDate: edition.startDate,
      endDate: edition.endDate,
      timezone: edition.timezone,
      venueName: edition.venueName,
      certificateTypeName: pool.certificateType.name,
      certificateNumber: 'PREVIEW-PENDING',
    });

    const rendered = await renderCertificatePreviewPdf({
      backgroundMimeType:
        version.backgroundAsset.mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png',
      backgroundStorageKey: version.backgroundAsset.storageKey,
      canvasWidthPx: version.canvasWidthPx,
      canvasHeightPx: version.canvasHeightPx,
      fields: parsedFields,
      resolvedValues: values,
    });

    return {
      ...rendered,
      recipientName: recipient.name,
      eligibility: recipient.eligibility,
      duplicateStatus: recipient.duplicateStatus,
    };
  }

  async confirmAndCreateBatch(
    context: AuthorizationContext,
    input: ParsedConfirmIssuanceBatch
  ) {
    assertPermissions(context, ['certificate.issue']);
    const { organizationId, conferenceEditionId, userId } = context;

    if (input.allowReissueForDuplicates) {
      assertPermissions(context, ['certificate.reissue']);
      if (!input.reissueReason?.trim()) {
        throw new AppError('A reissue reason is required when reissuing certificates.', 400, 'REISSUE_REASON_REQUIRED');
      }
    }

    const idempotencyKey = input.idempotencyKey?.trim() || `batch_${conferenceEditionId}_${randomUUID()}`;

    const existingBatch = await this.prisma.certificateBatch.findUnique({
      where: { idempotencyKey },
      include: {
        certificateType: { select: { id: true, code: true, name: true } },
        template: { select: { id: true, title: true } },
      },
    });
    if (existingBatch) {
      if (existingBatch.conferenceEditionId !== conferenceEditionId) {
        throw new AppError('Idempotency key conflict across editions.', 409, 'IDEMPOTENCY_CONFLICT');
      }
      return { batch: existingBatch, deduplicated: true };
    }

    const template = await this.prisma.certificateTemplate.findFirst({
      where: { id: input.templateId, conferenceEditionId },
    });
    if (!template || template.status !== 'ACTIVE' || !template.activeVersionId) {
      throw new AppError(
        'Selected template must be ACTIVE before issuing certificates.',
        400,
        'TEMPLATE_NOT_ACTIVE'
      );
    }

    // Resolve recipientKeys from snapshot or explicit list
    let targetKeys: string[] = input.recipientKeys ?? [];
    if (input.selectionSnapshotId) {
      const snap = await this.prisma.certificateSelectionSnapshot.findFirst({
        where: { id: input.selectionSnapshotId, conferenceEditionId },
      });
      if (!snap) {
        throw new AppError('Selection snapshot not found in this conference edition.', 404, 'SNAPSHOT_NOT_FOUND');
      }
      if (snap.createdByUserId !== userId) {
        throw new AppError('Selection snapshot belongs to a different administrator.', 403, 'FORBIDDEN');
      }
      if (snap.expiresAt < new Date()) {
        throw new AppError('Selection snapshot expired. Please re-review recipients.', 400, 'SNAPSHOT_EXPIRED');
      }
      targetKeys = snap.recipientKeys;
    }

    if (targetKeys.length === 0) {
      throw new AppError('At least one recipient must be selected for issuance.', 400, 'NO_RECIPIENTS_SELECTED');
    }

    // Revalidate all recipients on the server right before creating the batch!
    const { certificateType, candidates } = await this.eligibilityService.loadEditionCandidatePool(
      conferenceEditionId,
      input.certificateTypeId
    );
    if (!certificateType.isActive) {
      throw new AppError('Selected certificate type is inactive.', 400, 'CERTIFICATE_TYPE_INACTIVE');
    }

    const candidateMap = new Map(candidates.map((c) => [c.recipientKey, c]));
    const selectedCandidates = targetKeys
      .map((k) => candidateMap.get(k))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));

    if (selectedCandidates.length === 0) {
      throw new AppError('No valid recipients found in this edition.', 400, 'NO_RECIPIENTS_SELECTED');
    }

    const batchItemsData: Array<Prisma.CertificateBatchItemCreateManyInput> = [];
    let eligibleCount = 0;
    let initialSkippedCount = 0;

    for (const c of selectedCandidates) {
      let status: 'PENDING' | 'SKIPPED' = 'PENDING';
      let skipReason: string | null = null;
      let isReissue = false;

      if (c.eligibility.status !== 'ELIGIBLE') {
        status = 'SKIPPED';
        skipReason = c.eligibility.reasons[0] ?? `Eligibility ${c.eligibility.status}`;
      } else if (c.missingRequiredData.length > 0) {
        status = 'SKIPPED';
        skipReason = c.missingRequiredData.join('; ');
      } else if (c.duplicateStatus.outcome === 'PENDING_IN_BATCH') {
        status = 'SKIPPED';
        skipReason = 'Recipient already has a pending issuance task in an active batch.';
      } else if (
        !certificateType.allowMultipleIssuances &&
        c.duplicateStatus.outcome === 'ALREADY_ISSUED'
      ) {
        if (input.allowReissueForDuplicates && certificateType.allowReissue) {
          isReissue = true;
        } else {
          status = 'SKIPPED';
          skipReason = `Duplicate prevented: already issued (${c.duplicateStatus.existingCertificateNumber})`;
        }
      }

      if (status === 'PENDING') eligibleCount++;
      else initialSkippedCount++;

      batchItemsData.push({
        id: randomUUID(),
        batchId: '', // filled inside transaction
        conferenceEditionId,
        recipientType: c.recipientType,
        recipientEntityId: c.recipientEntityId,
        membershipId: c.membershipId,
        recipientUserId: c.userId,
        recipientSnapshot: c as unknown as Prisma.InputJsonValue,
        status,
        failureReason: skipReason,
        isReissue,
        reissueReason: isReissue ? input.reissueReason?.trim() ?? null : null,
        previousCertificateId: isReissue ? c.duplicateStatus.existingCertificateId : null,
      });
    }

    const batch = await this.prisma.$transaction(async (tx) => {
      const createdBatch = await tx.certificateBatch.create({
        data: {
          organizationId,
          conferenceEditionId,
          certificateTypeId: certificateType.id,
          templateId: template.id,
          templateVersionId: template.activeVersionId!,
          selectionSnapshotId: input.selectionSnapshotId ?? null,
          createdByUserId: userId,
          idempotencyKey,
          status: eligibleCount === 0 ? 'COMPLETED' : 'QUEUED',
          totalRecipients: batchItemsData.length,
          eligibleRecipients: eligibleCount,
          processedCount: initialSkippedCount,
          skippedCount: initialSkippedCount,
          enableInAppAvailability: input.enableInAppAvailability ?? true,
          enablePushNotification: input.enablePushNotification ?? true,
          enableEmailDelivery: input.enableEmailDelivery ?? true,
          ...(eligibleCount === 0 ? { completedAt: new Date() } : {}),
        },
        include: {
          certificateType: { select: { id: true, code: true, name: true } },
          template: { select: { id: true, title: true } },
        },
      });

      await tx.certificateBatchItem.createMany({
        data: batchItemsData.map((row) => ({ ...row, batchId: createdBatch.id })),
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          conferenceEditionId,
          actorUserId: userId,
          action: 'certificate.batch.created',
          entityType: 'CertificateBatch',
          entityId: createdBatch.id,
          metadata: {
            totalRecipients: batchItemsData.length,
            eligibleCount,
            initialSkippedCount,
            certificateTypeCode: certificateType.code,
            templateVersionId: template.activeVersionId,
          },
        },
      });

      return createdBatch;
    });

    if (eligibleCount > 0 && this.batchWorker) {
      this.batchWorker.triggerSoon();
    }

    return { batch, deduplicated: false };
  }

  async listBatches(
    context: AuthorizationContext,
    query: ParsedListBatchesQuery
  ) {
    assertPermissions(
      context,
      ['certificate.issue', 'certificate.template.read', 'certificate.template.manage'],
      'ANY'
    );
    const { conferenceEditionId } = context;

    const where: Prisma.CertificateBatchWhereInput = {
      conferenceEditionId,
      ...(query.status ? { status: query.status as any } : {}),
      ...(query.q?.trim()
        ? {
            OR: [
              { idempotencyKey: { contains: query.q.trim(), mode: 'insensitive' } },
              { template: { title: { contains: query.q.trim(), mode: 'insensitive' } } },
              { certificateType: { name: { contains: query.q.trim(), mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.certificateBatch.count({ where }),
      this.prisma.certificateBatch.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }],
        include: {
          certificateType: { select: { id: true, code: true, name: true } },
          template: { select: { id: true, title: true } },
        },
      }),
    ]);

    return {
      items,
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  }

  async getBatchDetail(
    context: AuthorizationContext,
    batchId: string,
    query: ParsedBatchDetailQuery
  ) {
    assertPermissions(
      context,
      ['certificate.issue', 'certificate.template.read', 'certificate.template.manage'],
      'ANY'
    );
    const { conferenceEditionId } = context;

    const batch = await this.prisma.certificateBatch.findFirst({
      where: { id: batchId, conferenceEditionId },
      include: {
        certificateType: { select: { id: true, code: true, name: true } },
        template: { select: { id: true, title: true } },
      },
    });
    if (!batch) {
      throw new AppError('Certificate batch not found.', 404, 'BATCH_NOT_FOUND');
    }

    const itemWhere: Prisma.CertificateBatchItemWhereInput = {
      batchId,
      ...(query.itemStatus ? { status: query.itemStatus as any } : {}),
    };

    const [totalItems, items] = await Promise.all([
      this.prisma.certificateBatchItem.count({ where: itemWhere }),
      this.prisma.certificateBatchItem.findMany({
        where: itemWhere,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: [{ createdAt: 'asc' }],
      }),
    ]);

    return {
      batch,
      itemsPage: {
        items,
        total: totalItems,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(1, Math.ceil(totalItems / query.limit)),
      },
    };
  }

  async retryFailedBatchItems(context: AuthorizationContext, batchId: string) {
    assertPermissions(context, ['certificate.issue']);
    const { conferenceEditionId, organizationId, userId } = context;

    const batch = await this.prisma.certificateBatch.findFirst({
      where: { id: batchId, conferenceEditionId },
    });
    if (!batch) {
      throw new AppError('Certificate batch not found.', 404, 'BATCH_NOT_FOUND');
    }

    const retried = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.certificateBatchItem.updateMany({
        where: { batchId, status: 'FAILED' },
        data: {
          status: 'PENDING',
          attemptCount: 0,
          nextAttemptAt: new Date(),
          lockedAt: null,
          lockedBy: null,
          errorClassification: null,
          failureReason: null,
        },
      });

      if (updated.count > 0) {
        await tx.certificateBatch.update({
          where: { id: batchId },
          data: { status: 'QUEUED', completedAt: null, failedCount: 0 },
        });
        await tx.auditLog.create({
          data: {
            organizationId,
            conferenceEditionId,
            actorUserId: userId,
            action: 'certificate.batch.retry_failed',
            entityType: 'CertificateBatch',
            entityId: batchId,
            metadata: { retriedCount: updated.count },
          },
        });
      }
      return updated.count;
    });

    if (retried > 0) {
      await reconcileCertificateBatchCounters(this.prisma, batchId);
      if (this.batchWorker) {
        this.batchWorker.triggerSoon();
      }
    }

    return { retriedCount: retried };
  }

  async cancelPendingBatch(context: AuthorizationContext, batchId: string) {
    assertPermissions(context, ['certificate.issue']);
    const { conferenceEditionId, organizationId, userId } = context;

    const batch = await this.prisma.certificateBatch.findFirst({
      where: { id: batchId, conferenceEditionId },
    });
    if (!batch) {
      throw new AppError('Certificate batch not found.', 404, 'BATCH_NOT_FOUND');
    }

    const cancelled = await this.prisma.$transaction(async (tx) => {
      const res = await tx.certificateBatchItem.updateMany({
        where: { batchId, status: 'PENDING' },
        data: {
          status: 'CANCELLED',
          failureReason: 'Cancelled by administrator before generation',
        },
      });
      await tx.auditLog.create({
        data: {
          organizationId,
          conferenceEditionId,
          actorUserId: userId,
          action: 'certificate.batch.cancel_pending',
          entityType: 'CertificateBatch',
          entityId: batchId,
          metadata: { cancelledCount: res.count },
        },
      });
      return res.count;
    });

    await reconcileCertificateBatchCounters(this.prisma, batchId);

    return { cancelledCount: cancelled };
  }

  async exportBatchCsv(context: AuthorizationContext, batchId: string): Promise<string> {
    assertPermissions(
      context,
      ['certificate.issue', 'certificate.template.read', 'certificate.template.manage'],
      'ANY'
    );
    const batch = await this.prisma.certificateBatch.findFirst({
      where: { id: batchId, conferenceEditionId: context.conferenceEditionId },
    });
    if (!batch) {
      throw new AppError('Certificate batch not found.', 404, 'BATCH_NOT_FOUND');
    }

    const items = await this.prisma.certificateBatchItem.findMany({
      where: { batchId },
      orderBy: [{ createdAt: 'asc' }],
    });

    const header = [
      'Item ID',
      'Recipient Type',
      'Name',
      'Email',
      'Registration ID',
      'Status',
      'Attempts',
      'Error Classification',
      'Failure / Skip Reason',
      'Certificate ID',
    ].join(',');

    const lines = items.map((item) => {
      const snap = (item.recipientSnapshot as Record<string, unknown>) ?? {};
      return [
        csvEscape(item.id),
        csvEscape(item.recipientType),
        csvEscape(snap.name ?? ''),
        csvEscape(snap.email ?? ''),
        csvEscape(snap.registrationId ?? ''),
        csvEscape(item.status),
        csvEscape(item.attemptCount),
        csvEscape(item.errorClassification ?? ''),
        csvEscape(item.failureReason ?? ''),
        csvEscape(item.certificateId ?? ''),
      ].join(',');
    });

    return [header, ...lines].join('\n');
  }

  async listIssuedCertificates(
    context: AuthorizationContext,
    query: ParsedListIssuedCertificatesQuery
  ) {
    assertPermissions(
      context,
      ['certificate.issue', 'certificate.template.read', 'certificate.template.manage'],
      'ANY'
    );
    const { conferenceEditionId } = context;

    const where: Prisma.CertificateWhereInput = {
      conferenceEditionId,
      ...(query.status ? { status: query.status as any } : {}),
      ...(query.certificateTypeId ? { certificateTypeId: query.certificateTypeId } : {}),
      ...(query.q?.trim()
        ? {
            OR: [
              { certificateNumber: { contains: query.q.trim(), mode: 'insensitive' } },
              { recipientName: { contains: query.q.trim(), mode: 'insensitive' } },
              { recipientEmail: { contains: query.q.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.certificate.count({ where }),
      this.prisma.certificate.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: [{ issuedAt: 'desc' }],
        include: {
          certificateType: { select: { id: true, code: true, name: true } },
          template: { select: { id: true, title: true } },
        },
      }),
    ]);

    return {
      items,
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  }

  async getIssuedCertificate(context: AuthorizationContext, certificateId: string) {
    assertPermissions(
      context,
      ['certificate.issue', 'certificate.template.read', 'certificate.template.manage'],
      'ANY'
    );

    const cert = await this.prisma.certificate.findFirst({
      where: { id: certificateId, conferenceEditionId: context.conferenceEditionId },
      include: {
        certificateType: { select: { id: true, code: true, name: true } },
        template: { select: { id: true, title: true } },
      },
    });
    if (!cert) {
      throw new AppError('Certificate record not found.', 404, 'CERTIFICATE_NOT_FOUND');
    }
    return cert;
  }

  async downloadCertificatePdf(context: AuthorizationContext, certificateId: string) {
    assertPermissions(
      context,
      ['certificate.download', 'certificate.issue', 'certificate.template.read', 'certificate.template.manage'],
      'ANY'
    );

    const cert = await this.prisma.certificate.findFirst({
      where: { id: certificateId, conferenceEditionId: context.conferenceEditionId },
      select: { id: true, certificateNumber: true, pdfStorageKey: true },
    });
    if (!cert) {
      throw new AppError('Certificate not found in this conference edition.', 404, 'CERTIFICATE_NOT_FOUND');
    }

    const bytes = await readCertificatePdfFile(cert.pdfStorageKey);
    await this.prisma.auditLog.create({
      data: {
        organizationId: context.organizationId,
        conferenceEditionId: context.conferenceEditionId,
        actorUserId: context.userId,
        action: 'certificate.admin.download',
        entityType: 'Certificate',
        entityId: cert.id,
        metadata: { certificateNumber: cert.certificateNumber },
      },
    });
    return { bytes, certificateNumber: cert.certificateNumber };
  }

  async revokeCertificate(
    context: AuthorizationContext,
    certificateId: string,
    reason: string
  ) {
    assertPermissions(context, ['certificate.reissue']);
    const { conferenceEditionId, organizationId, userId } = context;

    return this.prisma.$transaction(async (tx) => {
      const cert = await tx.certificate.findFirst({
        where: { id: certificateId, conferenceEditionId },
      });
      if (!cert) {
        throw new AppError('Certificate not found.', 404, 'CERTIFICATE_NOT_FOUND');
      }
      if (cert.status !== 'ISSUED') {
        throw new AppError(`Certificate is already ${cert.status}.`, 400, 'CERTIFICATE_NOT_ISSUED');
      }

      const updated = await tx.certificate.update({
        where: { id: cert.id },
        data: {
          status: 'REVOKED',
          isActiveForScope: false,
          revokedAt: new Date(),
          revokedByUserId: userId,
          revocationReason: reason.trim(),
        },
      });

      // Halt any pending or retryable delivery records immediately on revocation
      await tx.certificateDeliveryRecord.updateMany({
        where: {
          certificateId: cert.id,
          channel: { in: ['PUSH', 'EMAIL'] },
          state: { in: ['PENDING', 'FAILED'] },
        },
        data: {
          state: 'SUPPRESSED',
          nextRetryAt: null,
          lastErrorClassification: 'PERMANENT',
          lastErrorCode: 'CERTIFICATE_REVOKED',
          lastErrorMessage: 'Delivery halted because certificate was revoked.',
        },
      });

      await tx.notificationOutbox.updateMany({
        where: {
          eventId: `cert_push:${cert.id}:v1`,
          status: { in: ['PENDING', 'FAILED'] },
        },
        data: {
          status: 'CANCELLED',
          lastError: 'Certificate revoked',
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          conferenceEditionId,
          actorUserId: userId,
          action: 'certificate.revoke',
          entityType: 'Certificate',
          entityId: cert.id,
          metadata: { certificateNumber: cert.certificateNumber, reason: reason.trim() },
        },
      });

      return updated;
    });
  }
}
