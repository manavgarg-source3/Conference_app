import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type {
  CertificateDeliveryChannel,
  CertificateDeliveryState,
  CertificateIssuanceStatus,
  Prisma,
  PrismaClient,
} from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { env } from '../../config/env.js';
import {
  assertPermissions,
  type AuthorizationContext,
} from '../authorization/authorization.service.js';
import type { CertificateDeliveryWorker } from './certificate-delivery.worker.js';

function csvEscape(value: unknown): string {
  let str = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export interface ListDeliveriesQuery {
  page: number;
  limit: number;
  q?: string | undefined;
  issuanceStatus?: CertificateIssuanceStatus | undefined;
  appStatus?: CertificateDeliveryState | undefined;
  pushStatus?: CertificateDeliveryState | undefined;
  emailStatus?: CertificateDeliveryState | undefined;
  batchId?: string | undefined;
  certificateTypeId?: string | undefined;
  errorClassification?: 'TRANSIENT' | 'PERMANENT' | undefined;
  dateFrom?: Date | undefined;
  dateTo?: Date | undefined;
}

export class CertificateDeliveryService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly deliveryWorker?: CertificateDeliveryWorker
  ) {}

  private buildCertificateWhere(
    conferenceEditionId: string,
    query: Omit<ListDeliveriesQuery, 'page' | 'limit'>
  ): Prisma.CertificateWhereInput {
    const channelAnd: Prisma.CertificateWhereInput[] = [];

    if (query.appStatus) {
      channelAnd.push({
        deliveryRecords: { some: { channel: 'IN_APP', state: query.appStatus } },
      });
    }
    if (query.pushStatus) {
      channelAnd.push({
        deliveryRecords: { some: { channel: 'PUSH', state: query.pushStatus } },
      });
    }
    if (query.emailStatus) {
      channelAnd.push({
        deliveryRecords: { some: { channel: 'EMAIL', state: query.emailStatus } },
      });
    }
    if (query.errorClassification) {
      channelAnd.push({
        deliveryRecords: {
          some: { lastErrorClassification: query.errorClassification },
        },
      });
    }

    return {
      conferenceEditionId,
      ...(query.issuanceStatus ? { status: query.issuanceStatus } : {}),
      ...(query.batchId ? { batchId: query.batchId } : {}),
      ...(query.certificateTypeId ? { certificateTypeId: query.certificateTypeId } : {}),
      ...(query.dateFrom || query.dateTo
        ? {
            issuedAt: {
              ...(query.dateFrom ? { gte: query.dateFrom } : {}),
              ...(query.dateTo ? { lte: query.dateTo } : {}),
            },
          }
        : {}),
      ...(query.q?.trim()
        ? {
            OR: [
              { certificateNumber: { contains: query.q.trim(), mode: 'insensitive' } },
              { recipientName: { contains: query.q.trim(), mode: 'insensitive' } },
              { recipientEmail: { contains: query.q.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(channelAnd.length > 0 ? { AND: channelAnd } : {}),
    };
  }

  async getOperationalMetrics(context: AuthorizationContext) {
    assertPermissions(
      context,
      ['certificate.delivery.read', 'certificate.issue', 'certificate.template.read'],
      'ANY'
    );
    const { conferenceEditionId } = context;

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [
      issuedCount,
      recentIssuedCount,
      revokedCount,
      deliveryCounts,
      batchesInProgress,
      recentBatches,
      retryBacklog,
    ] = await Promise.all([
      this.prisma.certificate.count({
        where: { conferenceEditionId, status: 'ISSUED' },
      }),
      this.prisma.certificate.count({
        where: { conferenceEditionId, status: 'ISSUED', issuedAt: { gte: sevenDaysAgo } },
      }),
      this.prisma.certificate.count({
        where: { conferenceEditionId, status: 'REVOKED' },
      }),
      this.prisma.certificateDeliveryRecord.groupBy({
        by: ['channel', 'state'],
        where: { conferenceEditionId },
        _count: { _all: true },
      }),
      this.prisma.certificateBatch.count({
        where: { conferenceEditionId, status: { in: ['QUEUED', 'PROCESSING'] } },
      }),
      this.prisma.certificateBatch.findMany({
        where: { conferenceEditionId },
        orderBy: [{ createdAt: 'desc' }],
        take: 5,
        select: {
          id: true,
          status: true,
          totalRecipients: true,
          successCount: true,
          failedCount: true,
          createdAt: true,
          certificateType: { select: { name: true } },
        },
      }),
      this.prisma.certificateDeliveryRecord.count({
        where: {
          conferenceEditionId,
          channel: { in: ['PUSH', 'EMAIL'] },
          OR: [
            { state: 'PENDING' },
            { state: 'FAILED', lastErrorClassification: 'TRANSIENT', nextRetryAt: { not: null } },
          ],
        },
      }),
    ]);

    const tally = (ch: CertificateDeliveryChannel, st: CertificateDeliveryState) =>
      deliveryCounts.find((r) => r.channel === ch && r.state === st)?._count._all ?? 0;

    return {
      issuance: {
        totalIssued: issuedCount,
        recentIssuedCount,
        revokedCount,
      },
      inApp: {
        available: tally('IN_APP', 'AVAILABLE'),
        failed: tally('IN_APP', 'FAILED'),
        notRequested: tally('IN_APP', 'NOT_REQUESTED'),
      },
      push: {
        pending: tally('PUSH', 'PENDING') + tally('PUSH', 'PROCESSING'),
        acceptedByProvider: tally('PUSH', 'ACCEPTED_BY_PROVIDER'),
        failed: tally('PUSH', 'FAILED'),
        suppressed: tally('PUSH', 'SUPPRESSED'),
        notRequested: tally('PUSH', 'NOT_REQUESTED'),
      },
      email: {
        pending: tally('EMAIL', 'PENDING') + tally('EMAIL', 'PROCESSING'),
        acceptedByProvider: tally('EMAIL', 'ACCEPTED_BY_PROVIDER'),
        delivered: tally('EMAIL', 'DELIVERED'),
        bounced: tally('EMAIL', 'BOUNCED'),
        failed: tally('EMAIL', 'FAILED'),
        suppressed: tally('EMAIL', 'SUPPRESSED'),
        notRequested: tally('EMAIL', 'NOT_REQUESTED'),
      },
      operations: {
        retryBacklog,
        batchesInProgress,
        needsAttention:
          tally('IN_APP', 'FAILED') +
          tally('PUSH', 'FAILED') +
          tally('EMAIL', 'FAILED') +
          tally('EMAIL', 'BOUNCED'),
        recentBatches,
      },
    };
  }

  async listDeliveryRecords(context: AuthorizationContext, query: ListDeliveriesQuery) {
    assertPermissions(
      context,
      ['certificate.delivery.read', 'certificate.issue', 'certificate.template.read'],
      'ANY'
    );
    const { conferenceEditionId } = context;
    const where = this.buildCertificateWhere(conferenceEditionId, query);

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
          deliveryRecords: {
            select: {
              id: true,
              channel: true,
              state: true,
              provider: true,
              providerReference: true,
              attemptCount: true,
              maxAttempts: true,
              lastAttemptAt: true,
              nextRetryAt: true,
              deliveredAt: true,
              lastErrorCode: true,
              lastErrorClassification: true,
              lastErrorMessage: true,
            },
          },
        },
      }),
    ]);

    return {
      items: items.map((cert) => {
        const snap = (cert.recipientSnapshot as Record<string, unknown>) ?? {};
        const byChannel = {
          IN_APP: cert.deliveryRecords.find((r) => r.channel === 'IN_APP') ?? null,
          PUSH: cert.deliveryRecords.find((r) => r.channel === 'PUSH') ?? null,
          EMAIL: cert.deliveryRecords.find((r) => r.channel === 'EMAIL') ?? null,
        };
        return {
          certificateId: cert.id,
          certificateNumber: cert.certificateNumber,
          verificationToken: cert.verificationToken,
          issuanceStatus: cert.status,
          issuedAt: cert.issuedAt.toISOString(),
          revokedAt: cert.revokedAt ? cert.revokedAt.toISOString() : null,
          batchId: cert.batchId,
          recipientType: cert.recipientType,
          recipientName: cert.recipientName,
          recipientEmail: cert.recipientEmail,
          registrationId: typeof snap.registrationId === 'string' ? snap.registrationId : '',
          certificateType: cert.certificateType,
          template: cert.template,
          channels: byChannel,
        };
      }),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  }

  async getDeliveryHistory(context: AuthorizationContext, certificateId: string) {
    assertPermissions(
      context,
      ['certificate.delivery.read', 'certificate.issue', 'certificate.template.read'],
      'ANY'
    );

    const cert = await this.prisma.certificate.findFirst({
      where: { id: certificateId, conferenceEditionId: context.conferenceEditionId },
      include: {
        certificateType: { select: { id: true, name: true } },
        deliveryRecords: {
          orderBy: [{ channel: 'asc' }],
          include: {
            attempts: {
              orderBy: [{ attemptNumber: 'desc' }],
            },
          },
        },
      },
    });
    if (!cert) {
      throw new AppError('Certificate not found.', 404, 'CERTIFICATE_NOT_FOUND');
    }

    return {
      certificateId: cert.id,
      certificateNumber: cert.certificateNumber,
      issuanceStatus: cert.status,
      recipientName: cert.recipientName,
      recipientEmail: cert.recipientEmail,
      certificateTypeName: cert.certificateType.name,
      channels: cert.deliveryRecords.map((rec) => ({
        id: rec.id,
        channel: rec.channel,
        state: rec.state,
        provider: rec.provider,
        providerReference: rec.providerReference,
        attemptCount: rec.attemptCount,
        maxAttempts: rec.maxAttempts,
        lastAttemptAt: rec.lastAttemptAt?.toISOString() ?? null,
        nextRetryAt: rec.nextRetryAt?.toISOString() ?? null,
        deliveredAt: rec.deliveredAt?.toISOString() ?? null,
        lastErrorCode: rec.lastErrorCode,
        lastErrorClassification: rec.lastErrorClassification,
        lastErrorMessage: rec.lastErrorMessage,
        retryEligible:
          cert.status === 'ISSUED' &&
          rec.channel !== 'IN_APP' &&
          (rec.state === 'FAILED' || rec.state === 'NOT_REQUESTED'),
        attempts: rec.attempts.map((a) => ({
          id: a.id,
          attemptNumber: a.attemptNumber,
          channel: a.channel,
          provider: a.provider,
          providerReference: a.providerReference,
          resultState: a.resultState,
          errorClassification: a.errorClassification,
          errorCode: a.errorCode,
          errorMessage: a.errorMessage,
          triggerReason: a.triggerReason,
          attemptedAt: a.attemptedAt.toISOString(),
        })),
      })),
    };
  }

  async retryChannel(
    context: AuthorizationContext,
    certificateId: string,
    channel: 'PUSH' | 'EMAIL',
    reason?: string
  ) {
    const requiredPerm =
      channel === 'PUSH' ? 'certificate.delivery.retry.push' : 'certificate.delivery.retry.email';
    assertPermissions(context, [requiredPerm, 'certificate.issue'], 'ANY');

    const { organizationId, conferenceEditionId, userId } = context;

    const result = await this.prisma.$transaction(async (tx) => {
      const cert = await tx.certificate.findFirst({
        where: { id: certificateId, conferenceEditionId },
        select: {
          id: true,
          status: true,
          recipientUserId: true,
          recipientEmail: true,
          certificateNumber: true,
        },
      });
      if (!cert) {
        throw new AppError('Certificate not found.', 404, 'CERTIFICATE_NOT_FOUND');
      }
      if (cert.status !== 'ISSUED') {
        throw new AppError(
          `Cannot retry delivery for certificate in status ${cert.status}.`,
          409,
          'CERTIFICATE_NOT_ISSUED'
        );
      }

      const existing = await tx.certificateDeliveryRecord.findUnique({
        where: { certificateId_channel: { certificateId, channel } },
      });

      if (!existing) {
        throw new AppError('Delivery record not found for channel.', 404, 'DELIVERY_RECORD_NOT_FOUND');
      }

      if (existing.state === 'PROCESSING') {
        throw new AppError('Delivery attempt is currently in progress.', 409, 'DELIVERY_IN_PROGRESS');
      }
      if (existing.state === 'ACCEPTED_BY_PROVIDER' || existing.state === 'DELIVERED') {
        throw new AppError(
          `Cannot retry ${channel} delivery while already in state ${existing.state}.`,
          409,
          'DELIVERY_ALREADY_ACCEPTED'
        );
      }
      if (existing.attemptCount >= 10) {
        throw new AppError(
          'Maximum manual retry cap (10) reached for this channel.',
          400,
          'MAX_RETRY_LIMIT_REACHED'
        );
      }

      const updated = await tx.certificateDeliveryRecord.update({
        where: { id: existing.id },
        data: {
          state: 'PENDING',
          maxAttempts: Math.max(existing.maxAttempts, existing.attemptCount + 3),
          nextRetryAt: new Date(),
          lockedAt: null,
          lockedBy: null,
          lastErrorClassification: null,
          lastErrorCode: null,
          lastErrorMessage: reason ? `Admin retry requested: ${reason}` : null,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          conferenceEditionId,
          actorUserId: userId,
          action:
            channel === 'PUSH'
              ? 'certificate.delivery.retry.push'
              : 'certificate.delivery.retry.email',
          entityType: 'CertificateDeliveryRecord',
          entityId: existing.id,
          metadata: {
            certificateId,
            certificateNumber: cert.certificateNumber,
            channel,
            previousState: existing.state,
            reason: reason ?? null,
          },
        },
      });

      return updated;
    });

    this.deliveryWorker?.triggerSoon();
    return result;
  }

  /**
   * Batched cursor/offset CSV export keeping memory bounded while honoring all filters.
   */
  async streamDeliveryCsv(
    context: AuthorizationContext,
    query: Omit<ListDeliveriesQuery, 'page' | 'limit'>,
    writeChunk: (chunk: string) => void
  ) {
    assertPermissions(
      context,
      ['certificate.delivery.export', 'certificate.delivery.read', 'certificate.issue'],
      'ANY'
    );
    const { organizationId, conferenceEditionId, userId } = context;
    const where = this.buildCertificateWhere(conferenceEditionId, query);

    writeChunk(
      [
        'Certificate Number',
        'Recipient Type',
        'Recipient Name',
        'Recipient Email',
        'Certificate Type',
        'Issuance Status',
        'Issued At',
        'App Availability',
        'Push State',
        'Push Attempts',
        'Email State',
        'Email Attempts',
        'Last Error Code',
      ].join(',') + '\n'
    );

    const chunkSize = 200;
    let cursorId: string | undefined;
    let exportedRows = 0;

    while (true) {
      const batch = await this.prisma.certificate.findMany({
        where,
        take: chunkSize,
        ...(cursorId ? { skip: 1, cursor: { id: cursorId } } : {}),
        orderBy: [{ id: 'asc' }],
        include: {
          certificateType: { select: { name: true } },
          deliveryRecords: {
            select: {
              channel: true,
              state: true,
              attemptCount: true,
              lastErrorCode: true,
            },
          },
        },
      });

      if (batch.length === 0) break;
      cursorId = batch[batch.length - 1]!.id;

      let textBlock = '';
      for (const cert of batch) {
        const appRec = cert.deliveryRecords.find((r) => r.channel === 'IN_APP');
        const pushRec = cert.deliveryRecords.find((r) => r.channel === 'PUSH');
        const emailRec = cert.deliveryRecords.find((r) => r.channel === 'EMAIL');
        const lastErr = emailRec?.lastErrorCode ?? pushRec?.lastErrorCode ?? '';

        textBlock +=
          [
            csvEscape(cert.certificateNumber),
            csvEscape(cert.recipientType),
            csvEscape(cert.recipientName),
            csvEscape(cert.recipientEmail ?? ''),
            csvEscape(cert.certificateType.name),
            csvEscape(cert.status),
            csvEscape(cert.issuedAt.toISOString()),
            csvEscape(appRec?.state ?? 'NOT_REQUESTED'),
            csvEscape(pushRec?.state ?? 'NOT_REQUESTED'),
            csvEscape(pushRec?.attemptCount ?? 0),
            csvEscape(emailRec?.state ?? 'NOT_REQUESTED'),
            csvEscape(emailRec?.attemptCount ?? 0),
            csvEscape(lastErr),
          ].join(',') + '\n';
        exportedRows++;
      }
      writeChunk(textBlock);
    }

    await this.prisma.auditLog.create({
      data: {
        organizationId,
        conferenceEditionId,
        actorUserId: userId,
        action: 'certificate.delivery.export',
        entityType: 'CertificateDeliveryExport',
        entityId: conferenceEditionId,
        metadata: { exportedRows },
      },
    });
  }

  /**
   * Processes authenticated email provider delivery/bounce webhooks idempotently.
   * Requires HMAC-SHA256 signature verification & replay timestamp tolerance (5 min).
   */
  async handleEmailWebhook(params: {
    rawBody: string;
    signatureHeader: string | undefined;
    timestampHeader: string | undefined;
    payload: {
      provider: string;
      eventId: string;
      eventType: 'DELIVERED' | 'BOUNCED' | 'DROPPED';
      providerMessageId: string;
      timestamp: string;
      reason?: string | undefined;
    };
  }) {
    const secret = process.env.EMAIL_WEBHOOK_SECRET || env.EMAIL_WEBHOOK_SECRET;
    if (!secret || secret.length < 16) {
      throw new AppError(
        'Email webhook secret is not configured on this server.',
        503,
        'WEBHOOK_NOT_CONFIGURED'
      );
    }

    if (!params.signatureHeader || !params.timestampHeader) {
      throw new AppError('Missing webhook signature or timestamp headers.', 401, 'INVALID_WEBHOOK_SIGNATURE');
    }

    const reqTsMs = Date.parse(params.timestampHeader);
    if (Number.isNaN(reqTsMs) || Math.abs(Date.now() - reqTsMs) > 5 * 60 * 1000) {
      throw new AppError('Webhook timestamp is expired or invalid.', 401, 'STALE_WEBHOOK_TIMESTAMP');
    }

    const expectedSig = createHmac('sha256', secret)
      .update(`${params.timestampHeader}.${params.rawBody}`)
      .digest('hex');

    const providedBuf = Buffer.from(params.signatureHeader.replace(/^sha256=/i, ''), 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
      throw new AppError('Invalid webhook signature.', 401, 'INVALID_WEBHOOK_SIGNATURE');
    }

    const eventTs = new Date(params.payload.timestamp);
    if (Number.isNaN(eventTs.getTime())) {
      throw new AppError('Invalid event timestamp.', 400, 'INVALID_WEBHOOK_PAYLOAD');
    }

    // Check duplicate webhook event idempotency
    const existingEvent = await this.prisma.certificateEmailWebhookEvent.findUnique({
      where: { providerEventId: params.payload.eventId },
    });
    if (existingEvent) {
      return { processed: true, deduplicated: true };
    }

    const delivery = await this.prisma.certificateDeliveryRecord.findFirst({
      where: {
        channel: 'EMAIL',
        providerReference: params.payload.providerMessageId,
      },
    });
    if (!delivery) {
      throw new AppError('Matching email delivery record not found.', 404, 'DELIVERY_RECORD_NOT_FOUND');
    }

    const targetState: CertificateDeliveryState =
      params.payload.eventType === 'DELIVERED'
        ? 'DELIVERED'
        : params.payload.eventType === 'BOUNCED'
          ? 'BOUNCED'
          : 'FAILED';

    const payloadDigest = createHash('sha256').update(params.rawBody).digest('hex');

    await this.prisma.$transaction(async (tx) => {
      await tx.certificateEmailWebhookEvent.create({
        data: {
          provider: params.payload.provider,
          providerEventId: params.payload.eventId,
          eventType: params.payload.eventType,
          deliveryRecordId: delivery.id,
          eventTimestamp: eventTs,
          payloadDigest,
        },
      });

      // Terminal states (DELIVERED/BOUNCED) cannot be downgraded by stale late events
      const canTransition =
        delivery.state === 'ACCEPTED_BY_PROVIDER' ||
        delivery.state === 'PENDING' ||
        delivery.state === 'FAILED';

      if (canTransition) {
        await tx.certificateDeliveryRecord.update({
          where: { id: delivery.id },
          data: {
            state: targetState,
            ...(targetState === 'DELIVERED' ? { deliveredAt: eventTs } : {}),
            ...(targetState !== 'DELIVERED'
              ? {
                  lastErrorClassification: 'PERMANENT',
                  lastErrorCode: `WEBHOOK_${params.payload.eventType}`,
                  lastErrorMessage: params.payload.reason?.slice(0, 480) ?? `Provider reported ${params.payload.eventType}`,
                }
              : {}),
          },
        });
      }
    });

    return { processed: true, deduplicated: false, state: targetState };
  }
}
