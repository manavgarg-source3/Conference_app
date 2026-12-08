import { createHash, createHmac, randomUUID } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { PDFDocument } from 'pdf-lib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { env } from '../../src/config/env.js';
import type { CertificateEmailMessage, EmailDelivery } from '../../src/infrastructure/email/email-delivery.js';
import { seedPlatformData } from '../../prisma/seed.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { CertificateBatchWorker } from '../../src/modules/certificates/certificate-batch-worker.js';
import { CertificateDeliveryWorker } from '../../src/modules/certificates/certificate-delivery.worker.js';
import { signCertificateEmailDownloadToken } from '../../src/modules/certificates/certificate-verification.service.js';
import { deleteCertificateAssetFile } from '../../src/modules/certificates/certificate-image-storage.js';
import { deleteCertificatePdfFile } from '../../src/modules/certificates/certificate-pdf-storage.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Certificate Phase 3 tests require conference_platform_test.');
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const suffix = randomUUID().slice(0, 8);

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]!;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function createValidPng(width: number, height: number): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const row = Buffer.alloc(1 + width * 3, 240);
  row[0] = 0;
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  const idat = deflateSync(raw);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

let organizationId = '';
let seriesId = '';
let editionAId = '';
let editionBId = '';
let adminAToken = '';
let readOnlyDeliveryToken = '';
let adminBToken = '';

let participant1Token = '';
let participant1UserId = '';
let participant1Key = '';

let participant2Token = '';
let participant2Key = '';

let activeTemplateId = '';
let participationTypeId = '';

const createdUserIds: string[] = [];
const createdAssetKeys: string[] = [];
const createdPdfKeys: string[] = [];

function app() {
  return createApp({ isReady: async () => true }, { client: db });
}

async function createActor(editionId: string, label: string, permCodes: string[], customName?: string) {
  const email = `${label}-${suffix}@example.com`;
  const user = await db.user.create({
    data: {
      email,
      normalizedEmail: email.toLowerCase(),
      name: customName ?? `${label} User`,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });
  createdUserIds.push(user.id);

  const membership = await db.conferenceMembership.create({
    data: {
      userId: user.id,
      conferenceEditionId: editionId,
      registrationId: `REG-${label.toUpperCase()}-${suffix}`,
      status: 'ACTIVE',
    },
  });

  if (permCodes.length > 0) {
    const role = await db.conferenceRole.create({
      data: {
        conferenceEditionId: editionId,
        code: `ROLE_${label.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase()}_${suffix.toUpperCase()}`,
        name: `${label} Role`,
      },
    });
    const perms = await db.permission.findMany({
      where: { code: { in: permCodes } },
      select: { id: true },
    });
    for (const p of perms) {
      await db.rolePermission.create({
        data: { conferenceRoleId: role.id, permissionId: p.id, conferenceEditionId: editionId },
      });
    }
    await db.membershipRole.create({
      data: { membershipId: membership.id, conferenceRoleId: role.id, conferenceEditionId: editionId },
    });
  }

  const sess = await new SessionService(db).createSession(user.id);
  const token = await accessTokenService.sign({ userId: user.id, sessionId: sess.sessionId });
  return { user, membership, token };
}

describe('Certificate Management Phase 3 — Delivery, Mobile, Retries, Verification & Audit', () => {
  beforeAll(async () => {
    await seedPlatformData(db);

    const org = await db.organization.create({
      data: { name: `Phase3 Org ${suffix}`, slug: `phase3-org-${suffix}`, status: 'ACTIVE' },
    });
    organizationId = org.id;

    const series = await db.conferenceSeries.create({
      data: { organizationId, name: `Phase3 Series ${suffix}`, slug: `phase3-series-${suffix}` },
    });
    seriesId = series.id;

    const edA = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: seriesId,
        name: `IIIC Phase3 Edition A ${suffix}`,
        editionCode: `P3A-${suffix}`,
        year: 2027,
        startDate: new Date('2027-05-10T00:00:00Z'),
        endDate: new Date('2027-05-12T00:00:00Z'),
        timezone: 'Asia/Kolkata',
        status: 'ACTIVE',
      },
    });
    editionAId = edA.id;

    const edB = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: seriesId,
        name: `IIIC Phase3 Edition B ${suffix}`,
        editionCode: `P3B-${suffix}`,
        year: 2027,
        startDate: new Date('2027-06-10T00:00:00Z'),
        endDate: new Date('2027-06-12T00:00:00Z'),
        timezone: 'UTC',
        status: 'ACTIVE',
      },
    });
    editionBId = edB.id;

    adminAToken = (
      await createActor(editionAId, 'p3-admin-a', [
        'certificate.template.read',
        'certificate.template.manage',
        'certificate.settings.read',
        'certificate.settings.manage',
        'certificate.issue',
        'certificate.reissue',
        'certificate.delivery.read',
        'certificate.delivery.retry.push',
        'certificate.delivery.retry.email',
        'certificate.delivery.export',
        'certificate.download',
      ])
    ).token;

    readOnlyDeliveryToken = (
      await createActor(editionAId, 'p3-reader-a', ['certificate.delivery.read'])
    ).token;

    adminBToken = (
      await createActor(editionBId, 'p3-admin-b', [
        'certificate.delivery.read',
        'certificate.download',
      ])
    ).token;

    const bgRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/assets/upload?kind=BACKGROUND&filename=bg3.png`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .set('Content-Type', 'image/png')
      .send(createValidPng(1600, 1131))
      .expect(201);
    createdAssetKeys.push(bgRes.body.data.storageKey);

    const tplRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/templates`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        title: `Phase3 QR Certificate ${suffix}`,
        backgroundAssetId: bgRes.body.data.id,
        fields: [
          {
            id: 'fld_name',
            sourceKey: 'recipient.fullName',
            label: 'Recipient Full Name',
            fieldType: 'DYNAMIC',
            x: 0.15,
            y: 0.4,
            width: 0.7,
            height: 0.12,
            maxWidth: 0.7,
            zIndex: 1,
            fontFamily: 'DEJAVU_SERIF',
            fontSize: 34,
            fontWeight: 700,
            lineHeight: 1.2,
            textAlign: 'CENTER',
            verticalAlign: 'MIDDLE',
            color: '#142642',
            overflowPolicy: 'WRAP_AND_SHRINK',
            autoShrink: true,
            visible: true,
            optional: false,
          },
          {
            id: 'fld_qr',
            sourceKey: 'certificate.verificationQr',
            label: 'Verification QR',
            fieldType: 'DYNAMIC',
            x: 0.8,
            y: 0.75,
            width: 0.14,
            height: 0.18,
            maxWidth: 0.14,
            zIndex: 2,
            fontFamily: 'DEJAVU_SANS',
            fontSize: 12,
            fontWeight: 400,
            lineHeight: 1.2,
            textAlign: 'CENTER',
            verticalAlign: 'MIDDLE',
            color: '#0f172a',
            overflowPolicy: 'AUTO_SHRINK',
            autoShrink: true,
            visible: true,
            optional: false,
          },
        ],
      })
      .expect(201);
    activeTemplateId = tplRes.body.data.id;

    await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/templates/${activeTemplateId}/activate`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);

    // Configure settings with email template placeholders & authority
    await request(app())
      .put(`/api/v1/admin/conferences/${editionAId}/certificates/settings`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        organizationName: 'IIIC Official Authority',
        emailSubject: 'Certificate {certificate_number} for {conference_name}',
        emailBodyTemplate: 'Hello {name}, your {certificate_type} ({certificate_number}) is verified at {verify_url}.',
        showRecipientNameOnPublicVerify: false,
      })
      .expect(200);

    const typesRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionAId}/certificates/types`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);
    participationTypeId = typesRes.body.data.find((t: any) => t.code === 'PARTICIPATION').id;

    // Participant 1 with 2 active device tokens (1 valid, 1 invalid for token deactivation test)
    const p1 = await createActor(editionAId, 'p3-part1', [], '=Dr. Aarav Formula');
    participant1Token = p1.token;
    participant1UserId = p1.user.id;
    const p1Prof = await db.participantProfile.create({ data: { membershipId: p1.membership.id } });
    participant1Key = `PARTICIPANT:${p1Prof.id}`;

    await db.deviceToken.create({
      data: {
        userId: p1.user.id,
        token: `valid-token-${suffix}`,
        platform: 'ANDROID',
        isActive: true,
      },
    });
    await db.deviceToken.create({
      data: {
        userId: p1.user.id,
        token: `invalid-token-${suffix}`,
        platform: 'IOS',
        isActive: true,
      },
    });

    // Participant 2 (also enrolled in Edition B for cross-edition isolation)
    const p2 = await createActor(editionAId, 'p3-part2', [], 'Dr. Meera Nair');
    participant2Token = p2.token;
    const p2Prof = await db.participantProfile.create({ data: { membershipId: p2.membership.id } });
    participant2Key = `PARTICIPANT:${p2Prof.id}`;
    await db.conferenceMembership.create({
      data: {
        userId: p2.user.id,
        conferenceEditionId: editionBId,
        registrationId: `REG-P2-EDB-${suffix}`,
        status: 'ACTIVE',
      },
    });
  });

  afterAll(async () => {
    const certs = await db.certificate.findMany({
      where: { organizationId },
      select: { pdfStorageKey: true },
    });
    for (const c of certs) createdPdfKeys.push(c.pdfStorageKey);

    for (const key of createdPdfKeys) await deleteCertificatePdfFile(key).catch(() => {});
    for (const key of createdAssetKeys) await deleteCertificateAssetFile(key).catch(() => {});

    if (organizationId) {
      await db.certificateEmailWebhookEvent.deleteMany({ where: { deliveryRecord: { organizationId } } });
      await db.certificateDeliveryAttempt.deleteMany({ where: { conferenceEditionId: { in: [editionAId, editionBId] } } });
      await db.certificateDeliveryRecord.deleteMany({ where: { organizationId } });
      await db.certificateBatchItem.deleteMany({ where: { batch: { organizationId } } });
      await db.certificate.deleteMany({ where: { organizationId } });
      await db.certificateBatch.deleteMany({ where: { organizationId } });
      await db.certificateSelectionSnapshot.deleteMany({ where: { organizationId } });
      await db.certificateTypeConfig.deleteMany({ where: { organizationId } });
      await db.certificateTemplate.updateMany({
        where: { organizationId },
        data: { activeVersionId: null },
      });
      await db.certificateTemplateVersion.deleteMany({
        where: { conferenceEditionId: { in: [editionAId, editionBId] } },
      });
      await db.certificateTemplate.deleteMany({ where: { organizationId } });
      await db.certificateAsset.deleteMany({ where: { organizationId } });
      await db.certificateSettings.deleteMany({ where: { organizationId } });
      await db.auditLog.deleteMany({ where: { organizationId } });

      await db.notificationDelivery.deleteMany({ where: { notification: { conferenceEditionId: editionAId } } });
      await db.notification.deleteMany({ where: { conferenceEditionId: editionAId } });
      await db.notificationOutbox.deleteMany({ where: { conferenceEditionId: editionAId } });
      await db.deviceToken.deleteMany({ where: { userId: { in: createdUserIds } } });

      await db.participantProfile.deleteMany({
        where: { membership: { conferenceEditionId: { in: [editionAId, editionBId] } } },
      });
      await db.membershipRole.deleteMany({ where: { conferenceEditionId: { in: [editionAId, editionBId] } } });
      await db.rolePermission.deleteMany({ where: { conferenceEditionId: { in: [editionAId, editionBId] } } });
      await db.conferenceRole.deleteMany({ where: { conferenceEditionId: { in: [editionAId, editionBId] } } });
      await db.conferenceMembership.deleteMany({ where: { conferenceEditionId: { in: [editionAId, editionBId] } } });
      await db.conferenceEdition.deleteMany({ where: { organizationId } });
      await db.conferenceSeries.deleteMany({ where: { organizationId } });
      await db.organization.delete({ where: { id: organizationId } });
    }
    if (createdUserIds.length > 0) {
      await db.userSession.deleteMany({ where: { userId: { in: createdUserIds } } });
      await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await db.$disconnect();
  });

  it('issues QR-embedded PDFs, isolates independent delivery channels, handles push/email acceptance & failures, and retries safely without regenerating PDFs', async () => {
    // 1. Preflight snapshot includes reachability summary
    const snapRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/selection-snapshots`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        certificateTypeId: participationTypeId,
        templateId: activeTemplateId,
        mode: 'EXPLICIT',
        recipientKeys: [participant1Key, participant2Key],
      })
      .expect(201);
    expect(snapRes.body.data.summary.appAccountCount).toBe(2);
    expect(snapRes.body.data.summary.activePushDeviceCount).toBe(1);
    expect(snapRes.body.data.summary.verifiedEmailCount).toBe(2);

    // 2. Confirm Batch
    const batchRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/issuance/batches`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        certificateTypeId: participationTypeId,
        templateId: activeTemplateId,
        selectionSnapshotId: snapRes.body.data.snapshotId,
        enableInAppAvailability: true,
        enablePushNotification: true,
        enableEmailDelivery: true,
      })
      .expect(201);

    const batchWorker = new CertificateBatchWorker(db);
    const batchPoll = await batchWorker.poll(10);
    expect(batchPoll.generated).toBe(2);

    const certs = await db.certificate.findMany({
      where: { batchId: batchRes.body.data.batch.id },
      orderBy: [{ recipientEmail: 'asc' }],
    });
    expect(certs).toHaveLength(2);
    const cert1 = certs.find((c) => c.recipientUserId === participant1UserId)!;
    const originalSha = cert1.pdfSha256;

    // 3. First delivery cycle WITHOUT Firebase configured & failing transient SMTP -> honestly marks FAILED (NEVER fake ACCEPTED_BY_PROVIDER)
    const failingMailer: EmailDelivery = {
      async sendInvitation() {},
      async sendCertificateEmail() {
        throw new Error('SMTP connection timed out');
      },
    };
    const failingWorker = new CertificateDeliveryWorker(db, {
      emailDelivery: failingMailer,
      messagingProvider: () => null,
    });
    await failingWorker.poll(10);

    const recListAfterFail = await request(app())
      .get(`/api/v1/admin/conferences/${editionAId}/certificates/deliveries`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);
    const row1Fail = recListAfterFail.body.data.items.find(
      (i: any) => i.certificateId === cert1.id
    );
    expect(row1Fail.channels.IN_APP.state).toBe('AVAILABLE');
    expect(row1Fail.channels.PUSH.state).toBe('FAILED');
    expect(row1Fail.channels.PUSH.lastErrorCode).toBe('FCM_NOT_CONFIGURED');
    expect(row1Fail.channels.EMAIL.state).toBe('FAILED');

    // Reader without retry permissions gets 403 on retry-push & retry-email
    await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/deliveries/${cert1.id}/retry-push`)
      .set('Authorization', `Bearer ${readOnlyDeliveryToken}`)
      .expect(403);
    await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/deliveries/${cert1.id}/retry-email`)
      .set('Authorization', `Bearer ${readOnlyDeliveryToken}`)
      .expect(403);

    // 4. Channel-specific retries: Retry PUSH only + Retry EMAIL only with healthy providers
    await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/deliveries/${cert1.id}/retry-push`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ reason: 'FCM enabled' })
      .expect(200);
    await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/deliveries/${cert1.id}/retry-email`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ reason: 'SMTP restored' })
      .expect(200);

    const sentEmails: CertificateEmailMessage[] = [];
    const healthyMailer: EmailDelivery = {
      async sendInvitation() {},
      async sendCertificateEmail(msg) {
        sentEmails.push(msg);
        return {
          provider: 'smtp-test',
          messageId: `msg-${msg.certificateNumber}`,
          accepted: true,
        };
      },
    };
    const mockMessaging = {
      async sendEachForMulticast(msg: { tokens: string[] }) {
        return {
          successCount: 1,
          failureCount: 1,
          responses: msg.tokens.map((tok) =>
            tok.startsWith('valid-token')
              ? { success: true, messageId: `fcm-ok-${suffix}` }
              : {
                  success: false,
                  error: {
                    code: 'messaging/registration-token-not-registered',
                    message: 'Unregistered',
                  },
                }
          ),
        };
      },
    } as any;

    const healthyWorker = new CertificateDeliveryWorker(db, {
      emailDelivery: healthyMailer,
      messagingProvider: () => mockMessaging,
    });
    await healthyWorker.poll(10);

    // Invalid token must be deactivated automatically
    const inactiveDev = await db.deviceToken.findUniqueOrThrow({
      where: { token: `invalid-token-${suffix}` },
    });
    expect(inactiveDev.isActive).toBe(false);

    // Verify email was sent with attached PDF matching exact original SHA (no second PDF created!)
    const emailForCert1 = sentEmails.find((e) => e.certificateNumber === cert1.certificateNumber)!;
    expect(emailForCert1.subject).toContain(cert1.certificateNumber);
    expect(emailForCert1.attachment?.content).toBeInstanceOf(Buffer);
    const attachedHash = createHash('sha256')
      .update(emailForCert1.attachment!.content)
      .digest('hex');
    expect(attachedHash).toBe(originalSha);

    // Check only ONE Notification inbox row was created for cert1 despite retry
    const notifCount = await db.notification.count({
      where: {
        recipientUserId: participant1UserId,
        type: 'CERTIFICATE',
        data: { path: ['certificateId'], equals: cert1.id },
      },
    });
    expect(notifCount).toBe(1);

    // Attempt history reflects retries accurately
    const histRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionAId}/certificates/deliveries/${cert1.id}/history`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);
    const pushHist = histRes.body.data.channels.find((c: any) => c.channel === 'PUSH');
    const emailHist = histRes.body.data.channels.find((c: any) => c.channel === 'EMAIL');
    expect(pushHist.state).toBe('ACCEPTED_BY_PROVIDER');
    expect(pushHist.attempts.length).toBeGreaterThanOrEqual(2);
    expect(emailHist.state).toBe('ACCEPTED_BY_PROVIDER');
    expect(emailHist.attempts.length).toBeGreaterThanOrEqual(2);

    // CSV export formula escaping check
    const csvRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionAId}/certificates/deliveries/export-csv`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);
    expect(csvRes.text).toContain("'=Dr. Aarav Formula");
  });

  it('reconciles email webhook signatures, blocks replays, enforces participant isolation, public verification privacy, and revocation', async () => {
    const cert = await db.certificate.findFirstOrThrow({
      where: { conferenceEditionId: editionAId, recipientUserId: participant1UserId },
    });

    // 1. Participant ownership & IDOR protection
    const myList = await request(app())
      .get(`/api/v1/conferences/${editionAId}/certificates/my`)
      .set('Authorization', `Bearer ${participant1Token}`)
      .expect(200);
    expect(myList.body.data.items.some((i: any) => i.id === cert.id)).toBe(true);

    // Participant 2 cannot view or download Participant 1's certificate (same edition or cross-edition!)
    await request(app())
      .get(`/api/v1/conferences/${editionAId}/certificates/my/${cert.id}`)
      .set('Authorization', `Bearer ${participant2Token}`)
      .expect(404);
    await request(app())
      .get(`/api/v1/conferences/${editionBId}/certificates/my/${cert.id}`)
      .set('Authorization', `Bearer ${participant2Token}`)
      .expect(404);

    // Admin from Edition B cannot view or download Edition A deliveries or PDF
    await request(app())
      .get(`/api/v1/admin/conferences/${editionAId}/certificates/deliveries`)
      .set('Authorization', `Bearer ${adminBToken}`)
      .expect(403);

    // Authorized participant download matches SHA-256 & %PDF- header
    const dlRes = await request(app())
      .get(`/api/v1/conferences/${editionAId}/certificates/my/${cert.id}/download`)
      .set('Authorization', `Bearer ${participant1Token}`)
      .buffer(true)
      .expect(200);
    const parsedPdf = await PDFDocument.load(dlRes.body);
    expect(parsedPdf.getPageCount()).toBe(1);
    expect(createHash('sha256').update(dlRes.body).digest('hex')).toBe(cert.pdfSha256);

    // 2. Public verification privacy: hides recipientName when showRecipientNameOnPublicVerify = false
    const pubAnon = await request(app())
      .get(`/api/v1/public/certificates/verify/${cert.verificationToken}`)
      .expect(200);
    expect(pubAnon.body.data.status).toBe('VALID');
    expect(pubAnon.body.data.recipientName).toBeNull();
    expect(JSON.stringify(pubAnon.body.data)).not.toContain('example.com');

    // Invalid token -> NOT_FOUND
    const badVerify = await request(app())
      .get('/api/v1/public/certificates/verify/NonExistentToken999')
      .expect(200);
    expect(badVerify.body.data.status).toBe('NOT_FOUND');

    // Signed email download token works before revocation
    const dlToken = await signCertificateEmailDownloadToken({
      certificateId: cert.id,
      conferenceEditionId: editionAId,
    });
    await request(app())
      .get(`/api/v1/public/certificates/download?token=${encodeURIComponent(dlToken)}`)
      .buffer(true)
      .expect(200);

    // 3. Signed Email Webhook transition (ACCEPTED_BY_PROVIDER -> DELIVERED) + deduplication
    const prevSecret = process.env.EMAIL_WEBHOOK_SECRET;
    process.env.EMAIL_WEBHOOK_SECRET = 'test-webhook-secret-value-12345';
    try {
      const ts = new Date().toISOString();
      const bodyObj = {
        provider: 'smtp-test',
        eventId: `evt-deliv-${suffix}`,
        eventType: 'DELIVERED',
        providerMessageId: `msg-${cert.certificateNumber}`,
        timestamp: ts,
      };
      const raw = JSON.stringify(bodyObj);
      const validSig = createHmac('sha256', 'test-webhook-secret-value-12345')
        .update(`${ts}.${raw}`)
        .digest('hex');

      // Invalid signature rejected
      await request(app())
        .post('/api/v1/webhooks/certificates/email')
        .set('x-certificate-webhook-timestamp', ts)
        .set('x-certificate-webhook-signature', 'bad-sig')
        .set('Content-Type', 'application/json')
        .send(raw)
        .expect(401);

      // Valid webhook accepted
      const hookOk = await request(app())
        .post('/api/v1/webhooks/certificates/email')
        .set('x-certificate-webhook-timestamp', ts)
        .set('x-certificate-webhook-signature', validSig)
        .set('Content-Type', 'application/json')
        .send(raw)
        .expect(200);
      expect(hookOk.body.data.state).toBe('DELIVERED');

      // Duplicate replay is idempotent
      const hookDup = await request(app())
        .post('/api/v1/webhooks/certificates/email')
        .set('x-certificate-webhook-timestamp', ts)
        .set('x-certificate-webhook-signature', validSig)
        .set('Content-Type', 'application/json')
        .send(raw)
        .expect(200);
      expect(hookDup.body.data.deduplicated).toBe(true);
    } finally {
      if (prevSecret === undefined) delete process.env.EMAIL_WEBHOOK_SECRET;
      else process.env.EMAIL_WEBHOOK_SECRET = prevSecret;
    }

    // 4. Revocation updates public verification, blocks participant & signed downloads, blocks retries, keeps status visible
    await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/issued/${cert.id}/revoke`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ reason: 'Revoked during Phase 3 verification' })
      .expect(200);

    const pubRevoked = await request(app())
      .get(`/api/v1/public/certificates/verify/${cert.verificationToken}`)
      .expect(200);
    expect(pubRevoked.body.data.status).toBe('REVOKED');

    // Participant detail sync reveals REVOKED while download is blocked
    const myRevokedDetail = await request(app())
      .get(`/api/v1/conferences/${editionAId}/certificates/my/${cert.id}`)
      .set('Authorization', `Bearer ${participant1Token}`)
      .expect(200);
    expect(myRevokedDetail.body.data.status).toBe('REVOKED');

    await request(app())
      .get(`/api/v1/conferences/${editionAId}/certificates/my/${cert.id}/download`)
      .set('Authorization', `Bearer ${participant1Token}`)
      .expect(403);

    await request(app())
      .get(`/api/v1/public/certificates/download?token=${encodeURIComponent(dlToken)}`)
      .expect(403);

    await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/deliveries/${cert.id}/retry-push`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(409);

    // Metrics reflect real DB counts
    const metricsRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionAId}/certificates/deliveries/metrics`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);
    expect(metricsRes.body.data.issuance.revokedCount).toBeGreaterThanOrEqual(1);
    expect(metricsRes.body.data.email.delivered).toBeGreaterThanOrEqual(1);
  });
});
