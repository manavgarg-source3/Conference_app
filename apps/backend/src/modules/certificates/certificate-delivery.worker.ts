import { randomUUID } from 'node:crypto';
import type { Messaging } from 'firebase-admin/messaging';
import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { logger } from '../../common/logger/logger.js';
import {
  createEmailDelivery,
  MAX_EMAIL_PDF_ATTACHMENT_BYTES,
  type EmailDelivery,
} from '../../infrastructure/email/email-delivery.js';
import { publishConferenceEvent } from '../../infrastructure/realtime/socket-server.js';
import { DeviceTokenService } from '../notifications/device-token.service.js';
import { getFirebaseMessaging } from '../notifications/firebase-admin.js';
import { NOTIFICATION_CHANNELS } from '../notifications/notification.constants.js';
import { buildWebPushConfig, resolveSafeParticipantWebPath } from '../notifications/webpush-payload.js';
import { readCertificatePdfFile } from './certificate-pdf-storage.js';
import {
  buildPublicVerificationUrl,
  getPublicVerificationBaseUrl,
  signCertificateEmailDownloadToken,
} from './certificate-verification.service.js';

export const DELIVERY_WORKER_POLL_MS = 5000;
export const DELIVERY_WORKER_LEASE_MS = 60_000;
export const DELIVERY_WORKER_CHUNK_SIZE = 5;

const BASE_RETRY_DELAY_MS = 15_000;
const MAX_RETRY_DELAY_MS = 15 * 60_000;

function computeNextRetryAt(attemptCount: number): Date {
  const exp = BASE_RETRY_DELAY_MS * Math.pow(2, Math.max(0, attemptCount - 1));
  const clamped = Math.min(exp, MAX_RETRY_DELAY_MS);
  const jitter = Math.floor(Math.random() * 2000);
  return new Date(Date.now() + clamped + jitter);
}

function isUserOptedOutOfCertificatePush(prefsJson: unknown): boolean {
  if (!prefsJson || typeof prefsJson !== 'object') return false;
  const prefs = prefsJson as Record<string, unknown>;
  if (prefs.notificationsEnabled === false || prefs.pushEnabled === false) return true;
  if (prefs.notifications && typeof prefs.notifications === 'object') {
    const nested = prefs.notifications as Record<string, unknown>;
    if (nested.push === false || nested.certificates === false) return true;
  }
  if (prefs.mutedTypes && typeof prefs.mutedTypes === 'object') {
    const muted = prefs.mutedTypes as Record<string, unknown>;
    if (muted.CERTIFICATE === true) return true;
  }
  return false;
}

function interpolateTemplate(template: string, vars: Record<string, string>): string {
  return template
    .replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_match, key: string) => vars[key] ?? '')
    .replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, key: string) => vars[key] ?? '');
}

function isValidEmailSyntax(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function classifyError(err: unknown): {
  classification: 'TRANSIENT' | 'PERMANENT';
  code: string;
  message: string;
} {
  if (err instanceof AppError) {
    const permanentCodes = new Set([
      'EMAIL_DELIVERY_UNAVAILABLE',
      'INVALID_RECIPIENT_EMAIL',
      'MISSING_RECIPIENT_EMAIL',
      'FCM_NOT_CONFIGURED',
      'NO_ACTIVE_DEVICE',
      'NO_USER_ACCOUNT',
      'CERTIFICATE_REVOKED',
      'CERTIFICATE_NOT_FOUND',
      'PDF_ASSET_NOT_FOUND',
    ]);
    return {
      classification: permanentCodes.has(err.code) ? 'PERMANENT' : 'TRANSIENT',
      code: err.code,
      message: err.message.slice(0, 480),
    };
  }
  const msg = err instanceof Error ? err.message : String(err);
  const permanentMatch =
    /550|551|552|553|554|invalid recipient|mailbox unavailable|user unknown/i.test(msg);
  return {
    classification: permanentMatch ? 'PERMANENT' : 'TRANSIENT',
    code: permanentMatch ? 'PROVIDER_REJECTED' : 'PROVIDER_ERROR',
    message: msg.slice(0, 480),
  };
}

export interface CertificateDeliveryWorkerOptions {
  emailDelivery?: EmailDelivery;
  messagingProvider?: () => Messaging | null;
  deviceTokenService?: DeviceTokenService;
}

export class CertificateDeliveryWorker {
  private timer: NodeJS.Timeout | undefined;
  private running = false;
  private readonly workerId = `cert-deliv-${process.pid}-${randomUUID().slice(0, 6)}`;
  private readonly deviceTokenService: DeviceTokenService;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly options: CertificateDeliveryWorkerOptions = {}
  ) {
    this.deviceTokenService = options.deviceTokenService ?? new DeviceTokenService(prisma);
  }

  start() {
    if (this.timer) return;
    void this.poll();
    this.timer = setInterval(() => {
      void this.poll();
    }, DELIVERY_WORKER_POLL_MS);
    this.timer.unref();
    logger.info(
      { workerId: this.workerId, pollMs: DELIVERY_WORKER_POLL_MS },
      'Certificate Delivery Worker started'
    );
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

  async poll(limit = DELIVERY_WORKER_CHUNK_SIZE): Promise<{
    claimed: number;
    succeeded: number;
    failed: number;
    suppressed: number;
  }> {
    if (this.running) {
      return { claimed: 0, succeeded: 0, failed: 0, suppressed: 0 };
    }
    this.running = true;
    const now = new Date();
    const leaseCutoff = new Date(now.getTime() - DELIVERY_WORKER_LEASE_MS);

    let claimed = 0;
    let succeeded = 0;
    let failed = 0;
    let suppressed = 0;

    try {
      const candidates = await this.prisma.certificateDeliveryRecord.findMany({
        where: {
          channel: { in: ['PUSH', 'EMAIL'] },
          OR: [
            {
              state: 'PENDING',
              OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: now } }],
            },
            {
              state: 'FAILED',
              lastErrorClassification: 'TRANSIENT',
              attemptCount: { lt: 4 },
              nextRetryAt: { lte: now },
            },
            {
              state: 'PROCESSING',
              lockedAt: { lt: leaseCutoff },
            },
          ],
        },
        take: limit,
        orderBy: [{ createdAt: 'asc' }],
        select: { id: true },
      });

      const touchedEditions = new Set<string>();

      for (const candidate of candidates) {
        const lockAcquired = await this.prisma.certificateDeliveryRecord.updateMany({
          where: {
            id: candidate.id,
            OR: [
              {
                state: { in: ['PENDING', 'FAILED'] },
                OR: [{ lockedAt: null }, { lockedAt: { lt: leaseCutoff } }],
              },
              {
                state: 'PROCESSING',
                lockedAt: { lt: leaseCutoff },
              },
            ],
          },
          data: {
            state: 'PROCESSING',
            lockedAt: new Date(),
            lockedBy: this.workerId,
          },
        });

        if (lockAcquired.count === 0) continue;
        claimed++;

        const result = await this.processClaimedDelivery(candidate.id);
        touchedEditions.add(result.conferenceEditionId);
        if (result.outcome === 'SUCCEEDED') succeeded++;
        else if (result.outcome === 'SUPPRESSED') suppressed++;
        else failed++;
      }

      for (const editionId of touchedEditions) {
        publishConferenceEvent('certificates', editionId, 'certificate.delivery.updated', editionId);
      }

      return { claimed, succeeded, failed, suppressed };
    } catch (err) {
      logger.error({ err, workerId: this.workerId }, 'Certificate delivery worker cycle error');
      return { claimed, succeeded, failed, suppressed };
    } finally {
      this.running = false;
    }
  }

  private async processClaimedDelivery(deliveryRecordId: string): Promise<{
    conferenceEditionId: string;
    outcome: 'SUCCEEDED' | 'SUPPRESSED' | 'FAILED';
  }> {
    const record = await this.prisma.certificateDeliveryRecord.findUniqueOrThrow({
      where: { id: deliveryRecordId },
      include: {
        certificate: {
          include: {
            certificateType: { select: { name: true } },
          },
        },
      },
    });

    const edition = await this.prisma.conferenceEdition.findUnique({
      where: { id: record.conferenceEditionId },
      select: { name: true, editionCode: true },
    });

    // Guard against terminal/revoked certificate states
    if (record.certificate.status === 'REVOKED' || record.certificate.status === 'SUPERSEDED') {
      return this.recordFailure({
        recordId: record.id,
        conferenceEditionId: record.conferenceEditionId,
        channel: record.channel,
        attemptNumber: record.attemptCount + 1,
        maxAttempts: record.maxAttempts,
        provider: record.provider,
        err: new AppError(
          `Cannot deliver certificate in status ${record.certificate.status}.`,
          409,
          'CERTIFICATE_REVOKED'
        ),
        outcomeOnPermanent: 'SUPPRESSED',
      });
    }

    if (record.channel === 'PUSH') {
      return this.processPushDelivery(record, edition?.name ?? 'Conference');
    }

    return this.processEmailDelivery(record, edition?.name ?? 'Conference');
  }

  private async processPushDelivery(
    record: {
      id: string;
      organizationId: string;
      conferenceEditionId: string;
      certificateId: string;
      recipientUserId: string | null;
      notificationOutboxId: string | null;
      notificationId: string | null;
      attemptCount: number;
      maxAttempts: number;
      certificate: {
        id: string;
        certificateNumber: string;
        status: string;
        certificateType: { name: string };
      };
    },
    conferenceName: string
  ): Promise<{ conferenceEditionId: string; outcome: 'SUCCEEDED' | 'SUPPRESSED' | 'FAILED' }> {
    const attemptNumber = record.attemptCount + 1;
    const now = new Date();

    if (!record.recipientUserId) {
      return this.recordFailure({
        recordId: record.id,
        conferenceEditionId: record.conferenceEditionId,
        channel: 'PUSH',
        attemptNumber,
        maxAttempts: record.maxAttempts,
        provider: 'fcm',
        err: new AppError('Recipient does not have an authenticated mobile user account.', 400, 'NO_USER_ACCOUNT'),
        outcomeOnPermanent: 'FAILED',
      });
    }

    const user = await this.prisma.user.findUnique({
      where: { id: record.recipientUserId },
      select: { id: true, status: true, preferences: true },
    });
    if (!user || user.status !== 'ACTIVE') {
      return this.recordFailure({
        recordId: record.id,
        conferenceEditionId: record.conferenceEditionId,
        channel: 'PUSH',
        attemptNumber,
        maxAttempts: record.maxAttempts,
        provider: 'fcm',
        err: new AppError('Recipient account is inactive or missing.', 400, 'NO_USER_ACCOUNT'),
        outcomeOnPermanent: 'SUPPRESSED',
      });
    }

    const membership = await this.prisma.conferenceMembership.findFirst({
      where: {
        userId: record.recipientUserId,
        conferenceEditionId: record.conferenceEditionId,
        status: 'ACTIVE',
      },
      select: {
        participantProfile: { select: { additionalProfileData: true } },
      },
    });

    if (
      isUserOptedOutOfCertificatePush(user.preferences) ||
      isUserOptedOutOfCertificatePush(membership?.participantProfile?.additionalProfileData)
    ) {
      return this.recordFailure({
        recordId: record.id,
        conferenceEditionId: record.conferenceEditionId,
        channel: 'PUSH',
        attemptNumber,
        maxAttempts: record.maxAttempts,
        provider: 'fcm',
        err: new AppError('Recipient opted out of certificate notifications.', 200, 'OPTED_OUT'),
        forceClassification: 'PERMANENT',
        outcomeOnPermanent: 'SUPPRESSED',
      });
    }

    const title = 'Your certificate is ready';
    const body = `Your ${record.certificate.certificateType.name} for ${conferenceName} is now available.`;
    const dataPayload: Record<string, string> = {
      type: 'CERTIFICATE',
      entityType: 'certificate',
      entityId: record.certificateId,
      certificateId: record.certificateId,
      certificateNumber: record.certificate.certificateNumber,
      conferenceEditionId: record.conferenceEditionId,
      route: 'CertificateDetail',
    };

    // Reuse existing Notification inbox item if created on a prior attempt (avoid inbox duplication)
    let notificationId = record.notificationId;
    if (!notificationId) {
      const notification = await this.prisma.notification.create({
        data: {
          conferenceEditionId: record.conferenceEditionId,
          recipientUserId: record.recipientUserId,
          type: 'CERTIFICATE',
          title,
          body,
          data: dataPayload as unknown as Prisma.InputJsonValue,
          priority: 'HIGH',
        },
      });
      notificationId = notification.id;
      await this.prisma.certificateDeliveryRecord.update({
        where: { id: record.id },
        data: { notificationId },
      });
    }

    const activeDevices = await this.prisma.deviceToken.findMany({
      where: { userId: record.recipientUserId, isActive: true },
      select: { id: true, token: true },
    });

    if (activeDevices.length === 0) {
      return this.recordFailure({
        recordId: record.id,
        conferenceEditionId: record.conferenceEditionId,
        channel: 'PUSH',
        attemptNumber,
        maxAttempts: record.maxAttempts,
        provider: 'fcm',
        err: new AppError('No active registered push devices found for recipient.', 400, 'NO_ACTIVE_DEVICE'),
        outcomeOnPermanent: 'FAILED',
      });
    }

    const messaging = this.options.messagingProvider
      ? this.options.messagingProvider()
      : getFirebaseMessaging();

    if (!messaging) {
      return this.recordFailure({
        recordId: record.id,
        conferenceEditionId: record.conferenceEditionId,
        channel: 'PUSH',
        attemptNumber,
        maxAttempts: record.maxAttempts,
        provider: 'fcm',
        err: new AppError(
          'Firebase Cloud Messaging credentials are not configured on this server.',
          503,
          'FCM_NOT_CONFIGURED'
        ),
        outcomeOnPermanent: 'FAILED',
      });
    }

    try {
      const webPath = resolveSafeParticipantWebPath({
        notificationId,
        type: 'CERTIFICATE',
        data: dataPayload,
      });

      const response = await messaging.sendEachForMulticast({
        tokens: activeDevices.map((d) => d.token),
        notification: { title, body },
        data: {
          ...dataPayload,
          notificationId,
          webPath,
          sentAt: now.toISOString(),
          schemaVersion: '1.0',
        },
        android: {
          priority: 'high',
          notification: {
            channelId: NOTIFICATION_CHANNELS.GENERAL,
            defaultSound: true,
            priority: 'high',
            visibility: 'public',
          },
        },
        apns: {
          payload: {
            aps: {
              sound: 'default',
              badge: 1,
              contentAvailable: true,
            },
          },
        },
        webpush: buildWebPushConfig({
          notificationId,
          title,
          body,
          type: 'CERTIFICATE',
          priority: 'HIGH',
          webPath,
          conferenceEditionId: record.conferenceEditionId,
        }),
      });

      let successCount = 0;
      let firstMessageId: string | null = null;
      let lastFailureCode = 'FCM_SEND_FAILED';
      let lastFailureMsg = 'FCM rejected all device tokens';
      const invalidTokens: string[] = [];

      for (let i = 0; i < response.responses.length; i++) {
        const res = response.responses[i];
        const dev = activeDevices[i];
        if (!res || !dev) continue;

        if (res.success) {
          successCount++;
          if (!firstMessageId && res.messageId) firstMessageId = res.messageId;
          await this.prisma.notificationDelivery.create({
            data: {
              notificationId,
              deviceTokenId: dev.id,
              status: 'ACCEPTED_BY_FCM',
              attemptCount: attemptNumber,
              lastAttemptAt: now,
              deliveredAt: now,
              fcmMessageId: res.messageId ?? null,
            },
          });
        } else {
          lastFailureCode = res.error?.code ?? 'FCM_SEND_FAILED';
          lastFailureMsg = (res.error?.message ?? 'FCM dispatch failed').slice(0, 480);
          const isInvalid =
            lastFailureCode === 'messaging/invalid-registration-token' ||
            lastFailureCode === 'messaging/registration-token-not-registered';
          if (isInvalid) invalidTokens.push(dev.token);
          await this.prisma.notificationDelivery.create({
            data: {
              notificationId,
              deviceTokenId: dev.id,
              status: isInvalid ? 'TOKEN_INVALID' : 'FAILED',
              attemptCount: attemptNumber,
              lastAttemptAt: now,
              failureCode: lastFailureCode,
              failureMessage: lastFailureMsg,
            },
          });
        }
      }

      if (invalidTokens.length > 0) {
        await this.deviceTokenService.cleanupInvalidTokens(invalidTokens).catch(() => {});
      }

      if (successCount > 0) {
        await this.prisma.$transaction(async (tx) => {
          await tx.certificateDeliveryRecord.update({
            where: { id: record.id },
            data: {
              state: 'ACCEPTED_BY_PROVIDER',
              provider: 'fcm',
              providerReference: firstMessageId,
              attemptCount: attemptNumber,
              lastAttemptAt: now,
              deliveredAt: now,
              nextRetryAt: null,
              lockedAt: null,
              lockedBy: null,
              lastErrorCode: null,
              lastErrorClassification: null,
              lastErrorMessage: null,
            },
          });
          await tx.certificateDeliveryAttempt.create({
            data: {
              deliveryRecordId: record.id,
              conferenceEditionId: record.conferenceEditionId,
              attemptNumber,
              channel: 'PUSH',
              provider: 'fcm',
              providerReference: firstMessageId,
              resultState: 'ACCEPTED_BY_PROVIDER',
              attemptedAt: now,
            },
          });
          if (record.notificationOutboxId) {
            await tx.notificationOutbox.updateMany({
              where: { id: record.notificationOutboxId },
              data: {
                status: 'PROCESSED',
                processedAt: now,
                lockedAt: null,
                lockedBy: null,
                lastError: null,
              },
            });
          }
        });
        return { conferenceEditionId: record.conferenceEditionId, outcome: 'SUCCEEDED' };
      }

      const allInvalid = invalidTokens.length > 0 && invalidTokens.length === activeDevices.length;
      return this.recordFailure({
        recordId: record.id,
        conferenceEditionId: record.conferenceEditionId,
        channel: 'PUSH',
        attemptNumber,
        maxAttempts: record.maxAttempts,
        provider: 'fcm',
        err: new AppError(lastFailureMsg, 502, lastFailureCode),
        forceClassification: allInvalid ? 'PERMANENT' : 'TRANSIENT',
        outcomeOnPermanent: 'FAILED',
      });
    } catch (err) {
      return this.recordFailure({
        recordId: record.id,
        conferenceEditionId: record.conferenceEditionId,
        channel: 'PUSH',
        attemptNumber,
        maxAttempts: record.maxAttempts,
        provider: 'fcm',
        err,
        outcomeOnPermanent: 'FAILED',
      });
    }
  }

  private async processEmailDelivery(
    record: {
      id: string;
      conferenceEditionId: string;
      certificateId: string;
      recipientEmail: string | null;
      attemptCount: number;
      maxAttempts: number;
      certificate: {
        id: string;
        certificateNumber: string;
        recipientName: string;
        recipientEmail: string | null;
        verificationToken: string;
        pdfStorageKey: string;
        pdfByteSize: number;
        authoritySnapshot: Prisma.JsonValue;
        recipientSnapshot: Prisma.JsonValue;
        issuedAt: Date;
        certificateType: { name: string };
      };
    },
    conferenceName: string
  ): Promise<{ conferenceEditionId: string; outcome: 'SUCCEEDED' | 'SUPPRESSED' | 'FAILED' }> {
    const attemptNumber = record.attemptCount + 1;
    const now = new Date();
    const targetEmail = (record.recipientEmail || record.certificate.recipientEmail || '').trim();

    if (!targetEmail) {
      return this.recordFailure({
        recordId: record.id,
        conferenceEditionId: record.conferenceEditionId,
        channel: 'EMAIL',
        attemptNumber,
        maxAttempts: record.maxAttempts,
        provider: 'smtp',
        err: new AppError('Recipient does not have a verified email address.', 400, 'MISSING_RECIPIENT_EMAIL'),
        outcomeOnPermanent: 'FAILED',
      });
    }

    if (!isValidEmailSyntax(targetEmail)) {
      return this.recordFailure({
        recordId: record.id,
        conferenceEditionId: record.conferenceEditionId,
        channel: 'EMAIL',
        attemptNumber,
        maxAttempts: record.maxAttempts,
        provider: 'smtp',
        err: new AppError(`Invalid recipient email format: ${targetEmail}`, 400, 'INVALID_RECIPIENT_EMAIL'),
        outcomeOnPermanent: 'FAILED',
      });
    }

    const settings = await this.prisma.certificateSettings.findUnique({
      where: { conferenceEditionId: record.conferenceEditionId },
    });

    let pdfBytes: Buffer;
    try {
      pdfBytes = await readCertificatePdfFile(record.certificate.pdfStorageKey);
    } catch (fileErr) {
      return this.recordFailure({
        recordId: record.id,
        conferenceEditionId: record.conferenceEditionId,
        channel: 'EMAIL',
        attemptNumber,
        maxAttempts: record.maxAttempts,
        provider: 'smtp',
        err: fileErr instanceof AppError ? fileErr : new AppError('Certificate PDF file not found on storage.', 500, 'PDF_ASSET_NOT_FOUND'),
        outcomeOnPermanent: 'FAILED',
      });
    }

    const authoritySnap = (record.certificate.authoritySnapshot as Record<string, unknown>) ?? {};
    const authorityName =
      (typeof authoritySnap.organizationName === 'string' && authoritySnap.organizationName) ||
      (typeof authoritySnap.authorityName === 'string' && authoritySnap.authorityName) ||
      settings?.organizationName ||
      settings?.authorityName ||
      conferenceName;

    const verifyUrl = buildPublicVerificationUrl(record.certificate.verificationToken);
    const downloadToken = await signCertificateEmailDownloadToken({
      certificateId: record.certificate.id,
      conferenceEditionId: record.conferenceEditionId,
    });
    const baseApiOrigin = getPublicVerificationBaseUrl().replace(/\/verify$/, '');
    const signedDownloadUrl = `${baseApiOrigin}/api/v1/public/certificates/download?token=${encodeURIComponent(downloadToken)}`;

    const vars: Record<string, string> = {
      name: record.certificate.recipientName,
      recipientName: record.certificate.recipientName,
      'recipient.fullName': record.certificate.recipientName,
      conference_name: conferenceName,
      conference_edition: conferenceName,
      conferenceName,
      'conference.name': conferenceName,
      certificate_type: record.certificate.certificateType.name,
      certificateType: record.certificate.certificateType.name,
      'certificate.type': record.certificate.certificateType.name,
      certificate_number: record.certificate.certificateNumber,
      certificateNumber: record.certificate.certificateNumber,
      'certificate.number': record.certificate.certificateNumber,
      authorityName,
      verify_url: verifyUrl,
      verifyUrl,
    };

    const subjectTpl =
      settings?.emailSubject?.trim() ||
      'Your {{certificateType}} for {{conferenceName}}';
    const bodyTpl =
      settings?.emailBodyTemplate?.trim() ||
      'Dear {{recipientName}},\n\nYour {{certificateType}} ({{certificateNumber}}) for {{conferenceName}} issued by {{authorityName}} is attached.\n\nVerify authenticity at: {{verifyUrl}}\n\nBest regards,\n{{authorityName}}';

    const subject = interpolateTemplate(subjectTpl, vars);
    const attachDirectly = pdfBytes.byteLength <= MAX_EMAIL_PDF_ATTACHMENT_BYTES;
    const textBody =
      interpolateTemplate(bodyTpl, vars) +
      (attachDirectly
        ? `\n\nVerification Link: ${verifyUrl}`
        : `\n\nDownload Certificate (time-limited link): ${signedDownloadUrl}\nVerification Link: ${verifyUrl}`);
    const htmlBody = `<div style="font-family: sans-serif; line-height: 1.5; color: #0f172a;">
      ${textBody
        .split('\n')
        .map((line) => `<p>${line.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`)
        .join('')}
    </div>`;

    const mailer = this.options.emailDelivery ?? createEmailDelivery();

    if (typeof mailer.sendCertificateEmail !== 'function') {
      return this.recordFailure({
        recordId: record.id,
        conferenceEditionId: record.conferenceEditionId,
        channel: 'EMAIL',
        attemptNumber,
        maxAttempts: record.maxAttempts,
        provider: 'smtp',
        err: new AppError('Configured email adapter does not support certificate delivery.', 503, 'EMAIL_DELIVERY_UNAVAILABLE'),
        outcomeOnPermanent: 'FAILED',
      });
    }

    try {
      const sendRes = await mailer.sendCertificateEmail({
        to: targetEmail,
        recipientName: record.certificate.recipientName,
        conferenceName,
        certificateNumber: record.certificate.certificateNumber,
        subject,
        text: textBody,
        html: htmlBody,
        ...(attachDirectly
          ? {
              attachment: {
                filename: `${record.certificate.certificateNumber}.pdf`,
                content: pdfBytes,
                contentType: 'application/pdf',
              },
            }
          : {}),
        downloadUrl: signedDownloadUrl,
      });

      if (!sendRes.accepted) {
        return this.recordFailure({
          recordId: record.id,
          conferenceEditionId: record.conferenceEditionId,
          channel: 'EMAIL',
          attemptNumber,
          maxAttempts: record.maxAttempts,
          provider: sendRes.provider,
          err: new AppError('Email provider rejected recipient address.', 502, 'PROVIDER_REJECTED'),
          forceClassification: 'PERMANENT',
          outcomeOnPermanent: 'FAILED',
        });
      }

      await this.prisma.$transaction(async (tx) => {
        await tx.certificateDeliveryRecord.update({
          where: { id: record.id },
          data: {
            state: 'ACCEPTED_BY_PROVIDER',
            provider: sendRes.provider,
            providerReference: sendRes.messageId,
            attemptCount: attemptNumber,
            lastAttemptAt: now,
            nextRetryAt: null,
            lockedAt: null,
            lockedBy: null,
            lastErrorCode: null,
            lastErrorClassification: null,
            lastErrorMessage: null,
          },
        });
        await tx.certificateDeliveryAttempt.create({
          data: {
            deliveryRecordId: record.id,
            conferenceEditionId: record.conferenceEditionId,
            attemptNumber,
            channel: 'EMAIL',
            provider: sendRes.provider,
            providerReference: sendRes.messageId,
            resultState: 'ACCEPTED_BY_PROVIDER',
            attemptedAt: now,
          },
        });
      });

      return { conferenceEditionId: record.conferenceEditionId, outcome: 'SUCCEEDED' };
    } catch (err) {
      return this.recordFailure({
        recordId: record.id,
        conferenceEditionId: record.conferenceEditionId,
        channel: 'EMAIL',
        attemptNumber,
        maxAttempts: record.maxAttempts,
        provider: 'smtp',
        err,
        outcomeOnPermanent: 'FAILED',
      });
    }
  }

  private async recordFailure(params: {
    recordId: string;
    conferenceEditionId: string;
    channel: 'PUSH' | 'EMAIL' | 'IN_APP';
    attemptNumber: number;
    maxAttempts: number;
    provider: string | null;
    err: unknown;
    forceClassification?: 'TRANSIENT' | 'PERMANENT';
    outcomeOnPermanent: 'FAILED' | 'SUPPRESSED';
  }): Promise<{ conferenceEditionId: string; outcome: 'SUPPRESSED' | 'FAILED' }> {
    const info = classifyError(params.err);
    const classification = params.forceClassification ?? info.classification;
    const exhausted = classification === 'PERMANENT' || params.attemptNumber >= params.maxAttempts;
    const nextState =
      classification === 'PERMANENT' && params.outcomeOnPermanent === 'SUPPRESSED'
        ? 'SUPPRESSED'
        : 'FAILED';
    const nextRetryAt = !exhausted ? computeNextRetryAt(params.attemptNumber) : null;
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.certificateDeliveryRecord.update({
        where: { id: params.recordId },
        data: {
          state: nextState,
          provider: params.provider,
          attemptCount: params.attemptNumber,
          lastAttemptAt: now,
          nextRetryAt,
          lockedAt: null,
          lockedBy: null,
          lastErrorCode: info.code,
          lastErrorClassification: classification,
          lastErrorMessage: info.message,
        },
      });
      await tx.certificateDeliveryAttempt.create({
        data: {
          deliveryRecordId: params.recordId,
          conferenceEditionId: params.conferenceEditionId,
          attemptNumber: params.attemptNumber,
          channel: params.channel,
          provider: params.provider,
          resultState: nextState,
          errorClassification: classification,
          errorCode: info.code,
          errorMessage: info.message,
          attemptedAt: now,
        },
      });
    });

    return {
      conferenceEditionId: params.conferenceEditionId,
      outcome: nextState === 'SUPPRESSED' ? 'SUPPRESSED' : 'FAILED',
    };
  }
}
