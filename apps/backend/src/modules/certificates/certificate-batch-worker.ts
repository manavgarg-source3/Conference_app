import { randomBytes, randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { logger } from '../../common/logger/logger.js';
import { publishConferenceEvent } from '../../infrastructure/realtime/socket-server.js';
import {
  CertificateEligibilityService,
  resolveCertificateFieldValuesForRecipient,
  type DiscoveredRecipientRecord,
} from './certificate-eligibility.service.js';
import {
  deleteCertificatePdfFile,
  validateAndStoreCertificatePdf,
} from './certificate-pdf-storage.js';
import type { CertificateDeliveryWorker } from './certificate-delivery.worker.js';
import { renderCertificatePreviewPdf } from './certificate-pdf-renderer.service.js';
import { certificateFieldSchema, type CertificateFieldConfig } from './certificate-validation.js';

export const CERTIFICATE_WORKER_POLL_MS = 5000;
export const CERTIFICATE_WORKER_LEASE_MS = 60_000;
export const CERTIFICATE_WORKER_CHUNK_SIZE = 5;

function generateCertificateNumber(editionCode: string): string {
  const cleanCode = editionCode.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 12) || 'CONF';
  const rand = randomBytes(4).toString('hex').toUpperCase();
  return `CERT-${cleanCode}-${rand}`;
}

function generateVerificationToken(): string {
  return randomBytes(24).toString('base64url');
}

function isPermanentError(err: unknown): boolean {
  if (err instanceof AppError) {
    return [
      'BACKGROUND_ASSET_NOT_FOUND',
      'TEMPLATE_NOT_ACTIVE',
      'TEMPLATE_INCOMPLETE',
      'INVALID_TEMPLATE_FIELDS',
      'DUPLICATE_ACTIVE_CERTIFICATE',
      'REISSUE_NOT_PERMITTED',
      'RECIPIENT_INELIGIBLE',
    ].includes(err.code);
  }
  return false;
}

export async function reconcileCertificateBatchCounters(
  prisma: PrismaClient,
  batchId: string
): Promise<void> {
  const grouped = await prisma.certificateBatchItem.groupBy({
    by: ['status'],
    where: { batchId },
    _count: { _all: true },
  });

  const counts: Record<string, number> = {
    PENDING: 0,
    PROCESSING: 0,
    GENERATED: 0,
    FAILED: 0,
    SKIPPED: 0,
    CANCELLED: 0,
  };
  for (const row of grouped) counts[row.status] = row._count._all;

  const remaining = (counts.PENDING ?? 0) + (counts.PROCESSING ?? 0);
  const successCount = counts.GENERATED ?? 0;
  const failedCount = counts.FAILED ?? 0;
  const skippedCount = counts.SKIPPED ?? 0;
  const cancelledCount = counts.CANCELLED ?? 0;
  const processedCount = successCount + failedCount + skippedCount + cancelledCount;

  let nextStatus: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'COMPLETED_WITH_ERRORS' | 'FAILED' | 'CANCELLED' =
    (counts.PROCESSING ?? 0) > 0 || processedCount > 0 ? 'PROCESSING' : 'QUEUED';

  if (remaining === 0) {
    if (cancelledCount > 0 && successCount === 0 && failedCount === 0) {
      nextStatus = 'CANCELLED';
    } else if (failedCount > 0 && successCount === 0 && skippedCount === 0) {
      nextStatus = 'FAILED';
    } else if (failedCount > 0) {
      nextStatus = 'COMPLETED_WITH_ERRORS';
    } else {
      nextStatus = 'COMPLETED';
    }
  }

  const updated = await prisma.certificateBatch.update({
    where: { id: batchId },
    data: {
      processedCount,
      successCount,
      failedCount,
      skippedCount,
      status: nextStatus,
      ...(remaining === 0 ? { completedAt: new Date() } : { completedAt: null }),
    },
    select: { conferenceEditionId: true, status: true },
  });

  publishConferenceEvent('certificates', updated.conferenceEditionId, 'certificate.batch.progress', batchId);
}

export class CertificateBatchWorker {
  private timer: NodeJS.Timeout | undefined;
  private running = false;
  private readonly workerId = `cert-worker-${process.pid}-${randomUUID().slice(0, 6)}`;
  private readonly eligibilityService: CertificateEligibilityService;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly deliveryWorker?: CertificateDeliveryWorker
  ) {
    this.eligibilityService = new CertificateEligibilityService(prisma);
  }

  start() {
    if (this.timer) return;
    void this.poll();
    this.timer = setInterval(() => {
      void this.poll();
    }, CERTIFICATE_WORKER_POLL_MS);
    this.timer.unref();
    logger.info({ workerId: this.workerId, pollMs: CERTIFICATE_WORKER_POLL_MS }, 'Certificate Batch Worker started');
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  triggerSoon() {
    if (!this.running) {
      queueMicrotask(() => {
        void this.poll();
      });
    }
  }

  async poll(limit = CERTIFICATE_WORKER_CHUNK_SIZE): Promise<{
    claimed: number;
    generated: number;
    failed: number;
    skipped: number;
  }> {
    if (this.running) {
      return { claimed: 0, generated: 0, failed: 0, skipped: 0 };
    }
    this.running = true;

    const now = new Date();
    const leaseCutoff = new Date(now.getTime() - CERTIFICATE_WORKER_LEASE_MS);

    let generated = 0;
    let failed = 0;
    let skipped = 0;
    let claimedIds: string[] = [];

    try {
      // Recover abandoned PROCESSING items or claim new PENDING items
      const candidates = await this.prisma.certificateBatchItem.findMany({
        where: {
          batch: { status: { in: ['QUEUED', 'PROCESSING'] } },
          OR: [
            {
              status: 'PENDING',
              nextAttemptAt: { lte: now },
              AND: [{ OR: [{ lockedAt: null }, { lockedAt: { lt: leaseCutoff } }] }],
            },
            {
              status: 'PROCESSING',
              lockedAt: { lt: leaseCutoff },
            },
          ],
        },
        select: { id: true, batchId: true },
        take: limit,
        orderBy: [{ createdAt: 'asc' }],
      });

      if (candidates.length === 0) {
        return { claimed: 0, generated: 0, failed: 0, skipped: 0 };
      }

      const candidateIds = candidates.map((c) => c.id);

      // Atomic claim
      await this.prisma.certificateBatchItem.updateMany({
        where: {
          id: { in: candidateIds },
          OR: [{ lockedAt: null }, { lockedAt: { lt: leaseCutoff } }],
        },
        data: {
          status: 'PROCESSING',
          lockedAt: now,
          lockedBy: this.workerId,
        },
      });

      const claimed = await this.prisma.certificateBatchItem.findMany({
        where: {
          id: { in: candidateIds },
          lockedBy: this.workerId,
          status: 'PROCESSING',
        },
        include: {
          batch: {
            include: {
              certificateType: true,
              template: true,
            },
          },
        },
      });

      claimedIds = claimed.map((c) => c.id);
      const affectedBatches = new Set<string>();

      for (const item of claimed) {
        affectedBatches.add(item.batchId);
        // Transition batch from QUEUED -> PROCESSING
        if (item.batch.status === 'QUEUED') {
          await this.prisma.certificateBatch.updateMany({
            where: { id: item.batchId, status: 'QUEUED' },
            data: { status: 'PROCESSING', startedAt: now },
          });
        }

        try {
          const outcome = await this.processSingleItem(item);
          if (outcome === 'GENERATED') generated++;
          else skipped++;
        } catch (err) {
          failed++;
          const permanent = isPermanentError(err);
          const nextAttempt = item.attemptCount + 1;
          const exhausted = permanent || nextAttempt >= item.maxRetries;
          const backoffMs = 5000 * Math.pow(2, item.attemptCount);
          const message = err instanceof Error ? err.message : 'PDF generation failed';

          await this.prisma.certificateBatchItem.update({
            where: { id: item.id },
            data: {
              status: exhausted ? 'FAILED' : 'PENDING',
              attemptCount: nextAttempt,
              errorClassification: permanent ? 'PERMANENT' : 'TRANSIENT',
              failureReason: message.slice(0, 490),
              nextAttemptAt: new Date(Date.now() + backoffMs),
              lockedAt: null,
              lockedBy: null,
            },
          });

          logger.error(
            {
              batchId: item.batchId,
              itemId: item.id,
              attemptCount: nextAttempt,
              permanent,
              err: message,
            },
            'Certificate batch item failed'
          );
        }
      }

      for (const batchId of affectedBatches) {
        await this.reconcileBatchCounters(batchId);
      }
    } finally {
      this.running = false;
    }

    return {
      claimed: claimedIds.length,
      generated,
      failed,
      skipped,
    };
  }

  private async processSingleItem(
    item: Prisma.CertificateBatchItemGetPayload<{
      include: { batch: { include: { certificateType: true; template: true } } };
    }>
  ): Promise<'GENERATED' | 'SKIPPED'> {
    const { batch } = item;
    const { conferenceEditionId, organizationId } = batch;

    const [version, edition, settings] = await Promise.all([
      this.prisma.certificateTemplateVersion.findUnique({
        where: { id: batch.templateVersionId },
        include: { backgroundAsset: true },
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
      this.prisma.certificateSettings.findUnique({
        where: { conferenceEditionId },
        select: {
          authorityName: true,
          authorityTitle: true,
          organizationName: true,
          signerName: true,
          signerDesignation: true,
          signatureAssetId: true,
          sealAssetId: true,
        },
      }),
    ]);

    if (!version || !version.backgroundAsset) {
      throw new AppError('Template version or background asset missing.', 400, 'BACKGROUND_ASSET_NOT_FOUND');
    }
    if (!edition) {
      throw new AppError('Conference edition not found.', 404, 'EDITION_NOT_FOUND');
    }

    const parsedFields: CertificateFieldConfig[] = [];
    const rawFields = Array.isArray(version.fields) ? version.fields : [];
    for (const f of rawFields) {
      const check = certificateFieldSchema.safeParse(f);
      if (check.success) parsedFields.push(check.data);
    }

    // Re-evaluate live recipient eligibility & duplicate state from DB
    const { candidates } = await this.eligibilityService.loadEditionCandidatePool(
      conferenceEditionId,
      batch.certificateTypeId,
      item.recipientType
    );
    const liveRecipient: DiscoveredRecipientRecord | undefined = candidates.find(
      (c) => c.recipientEntityId === item.recipientEntityId && c.membershipId === item.membershipId
    );

    if (!liveRecipient || liveRecipient.eligibility.status !== 'ELIGIBLE') {
      await this.prisma.certificateBatchItem.update({
        where: { id: item.id },
        data: {
          status: 'SKIPPED',
          attemptCount: { increment: 1 },
          failureReason:
            liveRecipient?.eligibility.reasons[0] ?? 'Recipient is no longer eligible at generation time.',
          lockedAt: null,
          lockedBy: null,
        },
      });
      return 'SKIPPED';
    }

    if (
      !batch.certificateType.allowMultipleIssuances &&
      liveRecipient.duplicateStatus.outcome === 'ALREADY_ISSUED' &&
      !item.isReissue
    ) {
      await this.prisma.certificateBatchItem.update({
        where: { id: item.id },
        data: {
          status: 'SKIPPED',
          attemptCount: { increment: 1 },
          failureReason: `Already issued (${liveRecipient.duplicateStatus.existingCertificateNumber})`,
          lockedAt: null,
          lockedBy: null,
        },
      });
      return 'SKIPPED';
    }

    if (item.isReissue && !batch.certificateType.allowReissue) {
      throw new AppError('Reissue is disabled for this certificate type.', 400, 'REISSUE_NOT_PERMITTED');
    }

    const certificateNumber = generateCertificateNumber(edition.editionCode);
    const verificationToken = generateVerificationToken();

    const fieldValues = resolveCertificateFieldValuesForRecipient({
      recipient: liveRecipient,
      conferenceName: edition.name,
      editionCode: edition.editionCode,
      startDate: edition.startDate,
      endDate: edition.endDate,
      timezone: edition.timezone,
      venueName: edition.venueName,
      certificateTypeName: batch.certificateType.name,
      certificateNumber,
      verificationToken,
    });

    // Generate & validate PDF outside any DB transaction
    const rendered = await renderCertificatePreviewPdf({
      backgroundMimeType:
        version.backgroundAsset.mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png',
      backgroundStorageKey: version.backgroundAsset.storageKey,
      canvasWidthPx: version.canvasWidthPx,
      canvasHeightPx: version.canvasHeightPx,
      fields: parsedFields,
      resolvedValues: fieldValues,
    });

    const storedPdf = await validateAndStoreCertificatePdf(rendered.pdfBytes);

    try {
      const certId = await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`cert_issue:${conferenceEditionId}:${batch.certificateTypeId}:${item.membershipId}`}))`;

        const currentActive = await tx.certificate.findFirst({
          where: {
            conferenceEditionId,
            certificateTypeId: batch.certificateTypeId,
            membershipId: item.membershipId,
            status: 'ISSUED',
            isActiveForScope: true,
          },
          select: { id: true },
        });

        let previousCertId: string | null = item.previousCertificateId;
        if (currentActive) {
          if (!item.isReissue && !batch.certificateType.allowMultipleIssuances) {
            throw new AppError(
              'Active certificate already exists for this recipient and type.',
              409,
              'DUPLICATE_ACTIVE_CERTIFICATE'
            );
          }
          if (item.isReissue) {
            previousCertId = currentActive.id;
          }
        }

        // Supersede the previous active certificate FIRST so the partial unique
        // index (certificate_active_scope_unique_idx) allows inserting the new
        // active certificate cleanly within this advisory-locked transaction.
        if (item.isReissue && previousCertId) {
          await tx.certificate.update({
            where: { id: previousCertId },
            data: {
              status: 'SUPERSEDED',
              isActiveForScope: false,
            },
          });
        }

        const createdCert = await tx.certificate.create({
          data: {
            organizationId,
            conferenceEditionId,
            certificateNumber,
            verificationToken,
            certificateTypeId: batch.certificateTypeId,
            templateId: batch.templateId,
            templateVersionId: version.id,
            recipientType: item.recipientType,
            recipientEntityId: item.recipientEntityId,
            membershipId: item.membershipId,
            recipientUserId: item.recipientUserId,
            recipientName: liveRecipient.name,
            recipientEmail: liveRecipient.email,
            recipientSnapshot: {
              ...liveRecipient,
              renderedFields: fieldValues,
            } as unknown as Prisma.InputJsonValue,
            authoritySnapshot: (settings ?? {}) as Prisma.InputJsonValue,
            templateSnapshot: {
              templateId: batch.templateId,
              templateVersionId: version.id,
              versionNumber: version.versionNumber,
              backgroundAssetId: version.backgroundAssetId,
              canvasWidthPx: version.canvasWidthPx,
              canvasHeightPx: version.canvasHeightPx,
              fields: parsedFields,
            } as unknown as Prisma.InputJsonValue,
            pdfStorageKey: storedPdf.storageKey,
            pdfByteSize: storedPdf.byteSize,
            pdfSha256: storedPdf.sha256,
            status: 'ISSUED',
            isActiveForScope: !batch.certificateType.allowMultipleIssuances,
            reissueOfCertificateId: item.isReissue ? previousCertId : null,
            reissueReason: item.isReissue ? item.reissueReason : null,
            issuedByUserId: batch.createdByUserId,
            batchId: batch.id,
          },
        });

        if (item.isReissue && previousCertId) {
          await tx.certificate.update({
            where: { id: previousCertId },
            data: {
              supersededByCertificateId: createdCert.id,
            },
          });
        }

        await tx.certificateBatchItem.update({
          where: { id: item.id },
          data: {
            status: 'GENERATED',
            attemptCount: { increment: 1 },
            certificateId: createdCert.id,
            errorClassification: null,
            failureReason: null,
            lockedAt: null,
            lockedBy: null,
          },
        });

        await tx.auditLog.create({
          data: {
            organizationId,
            conferenceEditionId,
            actorUserId: batch.createdByUserId,
            action: item.isReissue ? 'certificate.reissue' : 'certificate.issue',
            entityType: 'Certificate',
            entityId: createdCert.id,
            metadata: {
              certificateNumber,
              recipientType: item.recipientType,
              membershipId: item.membershipId,
              templateVersionId: version.id,
              batchId: batch.id,
              isReissue: item.isReissue,
            },
          },
        });

        const now = new Date();
        const inAppAvailable = Boolean(batch.enableInAppAvailability && item.recipientUserId);
        const inAppRecord = await tx.certificateDeliveryRecord.create({
          data: {
            organizationId,
            conferenceEditionId,
            certificateId: createdCert.id,
            recipientUserId: item.recipientUserId,
            recipientEmail: liveRecipient.email,
            channel: 'IN_APP',
            idempotencyKey: `cert_delivery:IN_APP:${createdCert.id}:v1`,
            state: inAppAvailable ? 'AVAILABLE' : 'NOT_REQUESTED',
            provider: inAppAvailable ? 'platform-account' : null,
            attemptCount: inAppAvailable ? 1 : 0,
            lastAttemptAt: inAppAvailable ? now : null,
            deliveredAt: inAppAvailable ? now : null,
            lastErrorMessage: !batch.enableInAppAvailability
              ? 'In-app availability disabled for this batch'
              : !item.recipientUserId
                ? 'External recipient without participant account'
                : null,
          },
        });

        if (inAppAvailable) {
          await tx.certificateDeliveryAttempt.create({
            data: {
              deliveryRecordId: inAppRecord.id,
              conferenceEditionId,
              attemptNumber: 1,
              channel: 'IN_APP',
              provider: 'platform-account',
              resultState: 'AVAILABLE',
              attemptedAt: now,
            },
          });
        }

        let pushOutboxId: string | null = null;
        if (batch.enablePushNotification && item.recipientUserId) {
          const pushEventId = `cert_push:${createdCert.id}:v1`;
          const outbox = await tx.notificationOutbox.create({
            data: {
              eventId: pushEventId,
              conferenceEditionId,
              recipientUserId: item.recipientUserId,
              type: 'CERTIFICATE',
              title: 'Your certificate is ready',
              body: `Your ${batch.certificateType.name} for ${edition.name} is now available.`,
              data: {
                type: 'CERTIFICATE',
                entityType: 'certificate',
                entityId: createdCert.id,
                certificateId: createdCert.id,
                certificateNumber,
                conferenceEditionId,
                route: 'CertificateDetail',
              } as Prisma.InputJsonValue,
              priority: 'HIGH',
              status: 'PENDING',
            },
            select: { id: true },
          });
          pushOutboxId = outbox.id;
        }

        await tx.certificateDeliveryRecord.create({
          data: {
            organizationId,
            conferenceEditionId,
            certificateId: createdCert.id,
            recipientUserId: item.recipientUserId,
            recipientEmail: liveRecipient.email,
            channel: 'PUSH',
            idempotencyKey: `cert_delivery:PUSH:${createdCert.id}:v1`,
            state: batch.enablePushNotification ? 'PENDING' : 'NOT_REQUESTED',
            notificationOutboxId: pushOutboxId,
            nextRetryAt: batch.enablePushNotification ? now : null,
          },
        });

        await tx.certificateDeliveryRecord.create({
          data: {
            organizationId,
            conferenceEditionId,
            certificateId: createdCert.id,
            recipientUserId: item.recipientUserId,
            recipientEmail: liveRecipient.email,
            channel: 'EMAIL',
            idempotencyKey: `cert_delivery:EMAIL:${createdCert.id}:v1`,
            state: batch.enableEmailDelivery ? 'PENDING' : 'NOT_REQUESTED',
            nextRetryAt: batch.enableEmailDelivery ? now : null,
          },
        });

        return createdCert.id;
      });

      if (batch.enablePushNotification || batch.enableEmailDelivery) {
        this.deliveryWorker?.triggerSoon();
      }

      logger.info(
        {
          batchId: batch.id,
          itemId: item.id,
          certificateId: certId,
          certificateNumber,
        },
        'Certificate PDF generated and issued'
      );

      return 'GENERATED';
    } catch (dbErr) {
      // Clean up orphaned PDF file if transaction rolled back!
      await deleteCertificatePdfFile(storedPdf.storageKey).catch(() => {});
      throw dbErr;
    }
  }

  async reconcileBatchCounters(batchId: string): Promise<void> {
    return reconcileCertificateBatchCounters(this.prisma, batchId);
  }
}
