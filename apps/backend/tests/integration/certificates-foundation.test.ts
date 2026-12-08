import { randomUUID } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { PDFDocument } from 'pdf-lib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { seedPlatformData } from '../../prisma/seed.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { deleteCertificateAssetFile } from '../../src/modules/certificates/certificate-image-storage.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Certificate tests require conference_platform_test.');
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
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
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
let readerAToken = '';
let adminBToken = '';
const createdUserIds: string[] = [];
const createdStorageKeys: string[] = [];

function app() {
  return createApp({ isReady: async () => true }, { client: db });
}

async function createActor(editionId: string, label: string, permCodes: string[]) {
  const email = `${label}-${suffix}@example.com`;
  const user = await db.user.create({
    data: {
      email,
      normalizedEmail: email.toLowerCase(),
      name: `${label} Admin`,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });
  createdUserIds.push(user.id);

  const membership = await db.conferenceMembership.create({
    data: {
      userId: user.id,
      conferenceEditionId: editionId,
      registrationId: `CERT-${label}-${suffix}`,
      status: 'ACTIVE',
    },
  });

  if (permCodes.length > 0) {
    const role = await db.conferenceRole.create({
      data: {
        conferenceEditionId: editionId,
        code: `CERT_${label.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase()}_${suffix.toUpperCase()}`,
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
  return { user, token };
}

describe('Certificate Management Phase 1 Foundation & Rendering Parity', () => {
  beforeAll(async () => {
    await seedPlatformData(db);

    const org = await db.organization.create({
      data: { name: `Cert Org ${suffix}`, slug: `cert-org-${suffix}`, status: 'ACTIVE' },
    });
    organizationId = org.id;

    const series = await db.conferenceSeries.create({
      data: { organizationId, name: `Cert Series ${suffix}`, slug: `cert-series-${suffix}` },
    });
    seriesId = series.id;

    const edA = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: seriesId,
        name: `IIIC Cert Edition A ${suffix}`,
        editionCode: `CERTA-${suffix}`,
        year: 2027,
        startDate: new Date('2027-01-12T00:00:00Z'),
        endDate: new Date('2027-01-14T00:00:00Z'),
        timezone: 'Asia/Kolkata',
        status: 'ACTIVE',
      },
    });
    editionAId = edA.id;

    const edB = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: seriesId,
        name: `IIIC Cert Edition B ${suffix}`,
        editionCode: `CERTB-${suffix}`,
        year: 2027,
        startDate: new Date('2027-02-01T00:00:00Z'),
        endDate: new Date('2027-02-03T00:00:00Z'),
        timezone: 'UTC',
        status: 'ACTIVE',
      },
    });
    editionBId = edB.id;

    adminAToken = (
      await createActor(editionAId, 'cert-admin-a', [
        'certificate.template.read',
        'certificate.template.manage',
        'certificate.settings.read',
        'certificate.settings.manage',
      ])
    ).token;

    readerAToken = (
      await createActor(editionAId, 'cert-reader-a', [
        'certificate.template.read',
        'certificate.settings.read',
      ])
    ).token;

    adminBToken = (
      await createActor(editionBId, 'cert-admin-b', [
        'certificate.template.read',
        'certificate.template.manage',
        'certificate.settings.read',
        'certificate.settings.manage',
      ])
    ).token;
  });

  afterAll(async () => {
    const assets = await db.certificateAsset.findMany({
      where: { conferenceEditionId: { in: [editionAId, editionBId] } },
      select: { storageKey: true },
    });
    for (const a of assets) createdStorageKeys.push(a.storageKey);

    await db.certificateTemplate.deleteMany({
      where: { conferenceEditionId: { in: [editionAId, editionBId] } },
    });
    await db.certificateSettings.deleteMany({
      where: { conferenceEditionId: { in: [editionAId, editionBId] } },
    });
    await db.certificateAsset.deleteMany({
      where: { conferenceEditionId: { in: [editionAId, editionBId] } },
    });
    await db.membershipRole.deleteMany({
      where: { conferenceEditionId: { in: [editionAId, editionBId] } },
    });
    await db.rolePermission.deleteMany({
      where: { conferenceRole: { conferenceEditionId: { in: [editionAId, editionBId] } } },
    });
    await db.conferenceRole.deleteMany({
      where: { conferenceEditionId: { in: [editionAId, editionBId] } },
    });
    await db.conferenceMembership.deleteMany({
      where: { conferenceEditionId: { in: [editionAId, editionBId] } },
    });
    await db.auditLog.deleteMany({
      where: { conferenceEditionId: { in: [editionAId, editionBId] } },
    });
    await db.conferenceEdition.deleteMany({ where: { id: { in: [editionAId, editionBId] } } });
    await db.conferenceSeries.deleteMany({ where: { id: seriesId } });
    await db.organization.deleteMany({ where: { id: organizationId } });
    await db.userSession.deleteMany({ where: { userId: { in: createdUserIds } } });
    await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
    await db.$disconnect();

    for (const key of createdStorageKeys) {
      await deleteCertificateAssetFile(key).catch(() => {});
    }
  });

  it('validates uploaded PNG signatures, dimensions, decompression bombs, and enforces edition asset isolation', async () => {
    const baseA = `/api/v1/admin/conferences/${editionAId}/certificates`;

    // Reject fake PNG signature
    const fakeRes = await request(app())
      .post(`${baseA}/assets/upload?kind=BACKGROUND&filename=fake.png`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .set('Content-Type', 'image/png')
      .send(Buffer.from('NOT_A_PNG_FILE'));
    expect(fakeRes.status).toBe(400);

    // Reject too-small dimensions (<200x200 for BACKGROUND)
    const tinyPng = createValidPng(80, 80);
    const tinyRes = await request(app())
      .post(`${baseA}/assets/upload?kind=BACKGROUND&filename=tiny.png`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .set('Content-Type', 'image/png')
      .send(tinyPng);
    expect(tinyRes.status).toBe(400);

    // Reject decompression-bomb header (6000x6000 = 36MP > 25MP limit)
    const bombHeader = createValidPng(240, 240);
    bombHeader.writeUInt32BE(6000, 16);
    bombHeader.writeUInt32BE(6000, 20);
    const bombRes = await request(app())
      .post(`${baseA}/assets/upload?kind=BACKGROUND&filename=bomb.png`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .set('Content-Type', 'image/png')
      .send(bombHeader);
    expect(bombRes.status).toBe(400);

    // Valid Canva landscape PNG
    const validLandscape = createValidPng(1200, 850);
    const okRes = await request(app())
      .post(`${baseA}/assets/upload?kind=BACKGROUND&filename=canva-bg.png`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .set('Content-Type', 'image/png')
      .send(validLandscape);
    expect(okRes.status).toBe(201);
    expect(okRes.body.data.widthPx).toBe(1200);
    expect(okRes.body.data.heightPx).toBe(850);
    const assetAId = okRes.body.data.id;

    // Cross-edition asset access denied (Admin B cannot read Edition A asset or attach it)
    const crossAssetRead = await request(app())
      .get(`/api/v1/admin/conferences/${editionBId}/certificates/assets/${assetAId}/content`)
      .set('Authorization', `Bearer ${adminBToken}`);
    expect(crossAssetRead.status).toBe(404);

    const crossTemplateCreate = await request(app())
      .post(`/api/v1/admin/conferences/${editionBId}/certificates/templates`)
      .set('Authorization', `Bearer ${adminBToken}`)
      .send({ title: 'Cross Tenant Attempt', backgroundAssetId: assetAId });
    expect(crossTemplateCreate.status).toBe(404);
  });

  it('supports full template lifecycle, versioning, optimistic concurrency, validation, PDF compatibility proof, and settings', async () => {
    const baseA = `/api/v1/admin/conferences/${editionAId}/certificates`;

    // Upload Landscape & Portrait backgrounds + Signature
    const bgLandscape = (
      await request(app())
        .post(`${baseA}/assets/upload?kind=BACKGROUND&filename=landscape.png`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .set('Content-Type', 'image/png')
        .send(createValidPng(1200, 850))
    ).body.data;

    const sigAsset = (
      await request(app())
        .post(`${baseA}/assets/upload?kind=SIGNATURE&filename=sig.png`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .set('Content-Type', 'image/png')
        .send(createValidPng(300, 120))
    ).body.data;

    // Read-only user cannot create template
    const readerCreate = await request(app())
      .post(`${baseA}/templates`)
      .set('Authorization', `Bearer ${readerAToken}`)
      .send({ title: 'Unauthorized Create' });
    expect(readerCreate.status).toBe(403);

    // Reject invalid sourceKey & out-of-bounds coordinates
    const badFieldRes = await request(app())
      .post(`${baseA}/templates`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        title: 'Bad Field Template',
        backgroundAssetId: bgLandscape.id,
        fields: [
          {
            id: 'f1',
            sourceKey: 'user.passwordHash',
            label: 'Bad',
            x: 0.9,
            y: 0.9,
            width: 0.5,
            height: 0.5,
            maxWidth: 0.5,
          },
        ],
      });
    expect(badFieldRes.status).toBe(400);

    // Create Draft template without fields -> cannot activate incomplete template
    const draftRes = await request(app())
      .post(`${baseA}/templates`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        title: 'Participant Certificate 2027',
        description: 'Official participation certificate',
        backgroundAssetId: bgLandscape.id,
        fields: [],
      });
    expect(draftRes.status).toBe(201);
    const tplId = draftRes.body.data.id;
    expect(draftRes.body.data.revision).toBe(1);

    const incompleteActivate = await request(app())
      .post(`${baseA}/templates/${tplId}/activate`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({});
    expect(incompleteActivate.status).toBe(400);

    // Add valid fields (Full Name + Conference Name + Static Text)
    const validFields = [
      {
        id: 'fld_name',
        sourceKey: 'recipient.fullName',
        label: 'Recipient Full Name',
        fieldType: 'DYNAMIC',
        x: 0.15,
        y: 0.4,
        width: 0.7,
        height: 0.1,
        maxWidth: 0.7,
        zIndex: 1,
        fontFamily: 'DEJAVU_SERIF',
        fontSize: 42,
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
        id: 'fld_conf',
        sourceKey: 'conference.name',
        label: 'Conference Name',
        fieldType: 'DYNAMIC',
        x: 0.2,
        y: 0.58,
        width: 0.6,
        height: 0.08,
        maxWidth: 0.6,
        zIndex: 2,
        fontFamily: 'DEJAVU_SANS',
        fontSize: 22,
        fontWeight: 400,
        lineHeight: 1.25,
        textAlign: 'CENTER',
        verticalAlign: 'MIDDLE',
        color: '#1F3A5C',
        overflowPolicy: 'WRAP_AND_SHRINK',
        autoShrink: true,
        visible: true,
        optional: false,
      },
      {
        id: 'fld_static',
        sourceKey: 'custom.staticText',
        label: 'Custom Text',
        fieldType: 'STATIC_TEXT',
        staticText: 'Awarded with distinction',
        x: 0.25,
        y: 0.28,
        width: 0.5,
        height: 0.06,
        maxWidth: 0.5,
        zIndex: 3,
        fontFamily: 'DEJAVU_SANS',
        fontSize: 18,
        fontWeight: 300,
        lineHeight: 1.2,
        textAlign: 'CENTER',
        verticalAlign: 'MIDDLE',
        color: '#B58846',
        overflowPolicy: 'AUTO_SHRINK',
        autoShrink: true,
        visible: true,
        optional: false,
      },
    ];

    const updatedDraft = await request(app())
      .patch(`${baseA}/templates/${tplId}`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        fields: validFields,
        expectedRevision: 1,
      });
    expect(updatedDraft.status).toBe(200);
    expect(updatedDraft.body.data.revision).toBe(2);

    // Concurrent edit with stale expectedRevision -> 409 REVISION_CONFLICT
    const conflictRes = await request(app())
      .patch(`${baseA}/templates/${tplId}`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        title: 'Stale Overwrite Attempt',
        expectedRevision: 1,
      });
    expect(conflictRes.status).toBe(409);

    // Activate valid template
    const activateRes = await request(app())
      .post(`${baseA}/templates/${tplId}/activate`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({});
    expect(activateRes.status).toBe(200);
    expect(activateRes.body.data.status).toBe('ACTIVE');
    expect(activateRes.body.data.activeVersionId).toBe(activateRes.body.data.currentVersion.id);
    const activeRev = activateRes.body.data.revision;

    // Editing an ACTIVE template creates Version 2 without mutating Version 1 snapshot
    const editActiveRes = await request(app())
      .patch(`${baseA}/templates/${tplId}`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        fields: [...validFields.slice(0, 2)],
        expectedRevision: activeRev,
      });
    expect(editActiveRes.status).toBe(200);
    expect(editActiveRes.body.data.latestVersionNumber).toBe(2);
    expect(editActiveRes.body.data.versions).toHaveLength(2);
    expect(editActiveRes.body.data.versions.find((v: any) => v.versionNumber === 1).fields).toHaveLength(3);

    // Real PDF Compatibility Proof (Standard & Long Name Stress Test)
    const pdfMetaRes = await request(app())
      .post(`${baseA}/templates/${tplId}/preview-pdf?format=metadata`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ longNameMode: true });
    expect(pdfMetaRes.status).toBe(200);
    expect(pdfMetaRes.body.data.pageWidthPt).toBe(1200 * 0.75);
    expect(pdfMetaRes.body.data.pageHeightPt).toBe(850 * 0.75);
    expect(pdfMetaRes.body.data.fieldDiagnostics[0].shrunk).toBe(true);

    // Actual binary PDF verification using pdf-lib PDFDocument.load
    const pdfBinRes = await request(app())
      .post(`${baseA}/templates/${tplId}/preview-pdf`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ longNameMode: false });
    expect(pdfBinRes.status).toBe(200);
    expect(pdfBinRes.headers['content-type']).toContain('application/pdf');
    const loadedPdf = await PDFDocument.load(pdfBinRes.body);
    expect(loadedPdf.getPageCount()).toBe(1);
    expect(loadedPdf.getPage(0).getWidth()).toBeCloseTo(900, 1);

    // Duplicate, Deactivate, Archive
    const dupRes = await request(app())
      .post(`${baseA}/templates/${tplId}/duplicate`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({});
    expect(dupRes.status).toBe(201);
    expect(dupRes.body.data.status).toBe('DRAFT');

    const deactRes = await request(app())
      .post(`${baseA}/templates/${tplId}/deactivate`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({});
    expect(deactRes.status).toBe(200);
    expect(deactRes.body.data.status).toBe('INACTIVE');

    const archRes = await request(app())
      .post(`${baseA}/templates/${tplId}/archive`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({});
    expect(archRes.status).toBe(200);
    expect(archRes.body.data.status).toBe('ARCHIVED');

    // Settings validation & persistence
    const badSettingsRes = await request(app())
      .put(`${baseA}/settings`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        emailBodyTemplate: 'Secret: {passwordHash}',
      });
    expect(badSettingsRes.status).toBe(400);

    const okSettingsRes = await request(app())
      .put(`${baseA}/settings`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        authorityName: 'IGNOU Academic Council',
        signerName: 'Prof. Registrar',
        signerDesignation: 'Conference Chair',
        signatureAssetId: sigAsset.id,
        emailSubject: 'Certificate for {conference_name}',
        emailBodyTemplate: 'Dear {name}, your certificate for {conference_edition} is ready.',
      });
    expect(okSettingsRes.status).toBe(200);
    expect(okSettingsRes.body.data.authorityName).toBe('IGNOU Academic Council');

    // Reader cannot update settings
    const readerSettingsPut = await request(app())
      .put(`${baseA}/settings`)
      .set('Authorization', `Bearer ${readerAToken}`)
      .send({ authorityName: 'Hack' });
    expect(readerSettingsPut.status).toBe(403);

    // Verify AuditLogs created
    const audits = await db.auditLog.findMany({
      where: { conferenceEditionId: editionAId, action: { startsWith: 'certificate.' } },
    });
    expect(audits.length).toBeGreaterThanOrEqual(7);
  });

  it('handles Portrait certificates and Devanagari/Unicode characters gracefully with rendering diagnostics', async () => {
    const baseA = `/api/v1/admin/conferences/${editionAId}/certificates`;

    const bgPortrait = (
      await request(app())
        .post(`${baseA}/assets/upload?kind=BACKGROUND&filename=portrait.png`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .set('Content-Type', 'image/png')
        .send(createValidPng(850, 1200))
    ).body.data;

    const portraitTpl = (
      await request(app())
        .post(`${baseA}/templates`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          title: 'Portrait Unicode Certificate',
          backgroundAssetId: bgPortrait.id,
          fields: [
            {
              id: 'fld_unicode',
              sourceKey: 'recipient.fullName',
              label: 'Recipient Name',
              fieldType: 'DYNAMIC',
              x: 0.1,
              y: 0.45,
              width: 0.8,
              height: 0.1,
              maxWidth: 0.8,
              zIndex: 1,
              fontFamily: 'DEJAVU_SANS',
              fontSize: 32,
              fontWeight: 400,
              lineHeight: 1.25,
              textAlign: 'CENTER',
              verticalAlign: 'MIDDLE',
              color: '#111827',
              overflowPolicy: 'WRAP_AND_SHRINK',
              autoShrink: true,
              visible: true,
              optional: false,
            },
          ],
        })
    ).body.data;

    expect(portraitTpl.currentVersion.orientation).toBe('PORTRAIT');

    const metaRes = await request(app())
      .post(`${baseA}/templates/${portraitTpl.id}/preview-pdf?format=metadata`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        customOverrides: {
          'recipient.fullName': 'José Ángel García — डॉ. मोहित गर्ग',
        },
      });

    expect(metaRes.status).toBe(200);
    expect(metaRes.body.data.pageWidthPt).toBeCloseTo(850 * 0.75, 1);
    expect(metaRes.body.data.pageHeightPt).toBeCloseTo(1200 * 0.75, 1);
    expect(metaRes.body.data.fieldDiagnostics[0].renderedText).toContain('José Ángel García');
    expect(metaRes.body.data.fieldDiagnostics[0].unsupportedGlyphsRemoved).toBe(true);
    expect(metaRes.body.data.warnings.length).toBeGreaterThan(0);
  });
});
