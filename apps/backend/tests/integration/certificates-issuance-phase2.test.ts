import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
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
import { CertificateBatchWorker } from '../../src/modules/certificates/certificate-batch-worker.js';
import { deleteCertificateAssetFile } from '../../src/modules/certificates/certificate-image-storage.js';
import { deleteCertificatePdfFile } from '../../src/modules/certificates/certificate-pdf-storage.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Certificate Phase 2 tests require conference_platform_test.');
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
let adminAMembershipId = '';
let limitedIssuerToken = '';
let readerAToken = '';
let adminBToken = '';

let activeTemplateId = '';
let participationTypeId = '';
let speakerTypeId = '';
let volunteerTypeId = '';

let checkedInParticipantKey = '';
let uncheckedParticipantKey = '';
let dualEditionParticipantKeyA = '';
let confirmedSpeakerKey = '';
let unconfirmedSpeakerKey = '';
let activeVolunteerKey = '';
let formulaParticipantKey = '';

const createdUserIds: string[] = [];
const createdAssetKeys: string[] = [];
const createdPdfKeys: string[] = [];

function app() {
  return createApp({ isReady: async () => true }, { client: db });
}

async function createActor(editionId: string, label: string, permCodes: string[]) {
  const email = `${label}-${suffix}@example.com`;
  const user = await db.user.create({
    data: {
      email,
      normalizedEmail: email.toLowerCase(),
      name: `${label} User`,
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

describe('Certificate Management Phase 2 — Issuance, Eligibility, PDFs & Batches', () => {
  beforeAll(async () => {
    await seedPlatformData(db);

    const org = await db.organization.create({
      data: { name: `Phase2 Org ${suffix}`, slug: `phase2-org-${suffix}`, status: 'ACTIVE' },
    });
    organizationId = org.id;

    const series = await db.conferenceSeries.create({
      data: { organizationId, name: `Phase2 Series ${suffix}`, slug: `phase2-series-${suffix}` },
    });
    seriesId = series.id;

    const edA = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: seriesId,
        name: `IIIC Phase2 Edition A ${suffix}`,
        editionCode: `P2A-${suffix}`,
        year: 2027,
        startDate: new Date('2027-03-10T00:00:00Z'),
        endDate: new Date('2027-03-12T00:00:00Z'),
        timezone: 'Asia/Kolkata',
        status: 'ACTIVE',
      },
    });
    editionAId = edA.id;

    const edB = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: seriesId,
        name: `IIIC Phase2 Edition B ${suffix}`,
        editionCode: `P2B-${suffix}`,
        year: 2027,
        startDate: new Date('2027-04-10T00:00:00Z'),
        endDate: new Date('2027-04-12T00:00:00Z'),
        timezone: 'UTC',
        status: 'ACTIVE',
      },
    });
    editionBId = edB.id;

    const adminActor = await createActor(editionAId, 'admin-a', [
      'certificate.template.read',
      'certificate.template.manage',
      'certificate.settings.read',
      'certificate.settings.manage',
      'certificate.issue',
      'certificate.reissue',
    ]);
    adminAToken = adminActor.token;
    adminAMembershipId = adminActor.membership.id;

    limitedIssuerToken = (
      await createActor(editionAId, 'issuer-noreissue', [
        'certificate.template.read',
        'certificate.issue',
      ])
    ).token;

    readerAToken = (
      await createActor(editionAId, 'reader-a', ['certificate.template.read'])
    ).token;

    adminBToken = (
      await createActor(editionBId, 'admin-b', [
        'certificate.template.read',
        'certificate.template.manage',
        'certificate.issue',
        'certificate.reissue',
      ])
    ).token;

    // Upload background & create ACTIVE template in Edition A
    const bgRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/assets/upload?kind=BACKGROUND&filename=bg.png`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .set('Content-Type', 'image/png')
      .send(createValidPng(1600, 1131))
      .expect(201);
    const bgAsset = bgRes.body.data;
    createdAssetKeys.push(bgAsset.storageKey);

    const tplRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/templates`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        title: `Official Phase2 Certificate ${suffix}`,
        description: 'Official conference certificate',
        backgroundAssetId: bgAsset.id,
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
            fontSize: 36,
            fontWeight: 700,
            lineHeight: 1.25,
            textAlign: 'CENTER',
            verticalAlign: 'MIDDLE',
            color: '#142642',
            overflowPolicy: 'WRAP_AND_SHRINK',
            autoShrink: true,
            visible: true,
            optional: false,
          },
          {
            id: 'fld_num',
            sourceKey: 'certificate.number',
            label: 'Certificate Number',
            fieldType: 'DYNAMIC',
            x: 0.1,
            y: 0.85,
            width: 0.35,
            height: 0.06,
            maxWidth: 0.35,
            zIndex: 2,
            fontFamily: 'DEJAVU_MONO',
            fontSize: 14,
            fontWeight: 400,
            lineHeight: 1.2,
            textAlign: 'LEFT',
            verticalAlign: 'MIDDLE',
            color: '#334155',
            overflowPolicy: 'AUTO_SHRINK',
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
            y: 0.25,
            width: 0.6,
            height: 0.08,
            maxWidth: 0.6,
            zIndex: 3,
            fontFamily: 'DEJAVU_SANS',
            fontSize: 18,
            fontWeight: 700,
            lineHeight: 1.2,
            textAlign: 'CENTER',
            verticalAlign: 'MIDDLE',
            color: '#0f172a',
            overflowPolicy: 'WRAP_AND_SHRINK',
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

    // Seed participant category
    const category = await db.participantCategory.create({
      data: {
        conferenceEditionId: editionAId,
        code: 'DELEGATE',
        name: 'Delegate',
      },
    });

    // Participant 1: Checked-in delegate
    const p1 = await createActor(editionAId, 'p-checkedin', []);
    const p1Profile = await db.participantProfile.create({
      data: {
        membershipId: p1.membership.id,
        categoryId: category.id,
        affiliation: 'IIT Kanpur',
      },
    });
    await db.eventAttendance.create({
      data: {
        conferenceEditionId: editionAId,
        membershipId: p1.membership.id,
        checkInMethod: 'MANUAL',
        checkInOperatorMembershipId: adminAMembershipId,
      },
    });
    checkedInParticipantKey = `PARTICIPANT:${p1Profile.id}`;

    // Participant 2: Not checked-in
    const p2 = await createActor(editionAId, 'p-unchecked', []);
    const p2Profile = await db.participantProfile.create({
      data: {
        membershipId: p2.membership.id,
        categoryId: category.id,
      },
    });
    uncheckedParticipantKey = `PARTICIPANT:${p2Profile.id}`;

    // Participant 3: Special formula-injection name & Unicode test
    const fUser = await db.user.create({
      data: {
        email: `formula-${suffix}@example.com`,
        normalizedEmail: `formula-${suffix}@example.com`,
        name: '=Dr. Āarav Sharma — Keynote',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });
    createdUserIds.push(fUser.id);
    const fMem = await db.conferenceMembership.create({
      data: {
        userId: fUser.id,
        conferenceEditionId: editionAId,
        registrationId: `REG-FORM-${suffix}`,
        status: 'ACTIVE',
      },
    });
    const fProf = await db.participantProfile.create({
      data: {
        membershipId: fMem.id,
        categoryId: category.id,
      },
    });
    await db.eventAttendance.create({
      data: {
        conferenceEditionId: editionAId,
        membershipId: fMem.id,
        checkInMethod: 'MANUAL',
        checkInOperatorMembershipId: adminAMembershipId,
      },
    });
    formulaParticipantKey = `PARTICIPANT:${fProf.id}`;

    // Same user enrolled in BOTH Edition A and Edition B (multi-edition isolation check)
    const dualUser = await db.user.create({
      data: {
        email: `dual-${suffix}@example.com`,
        normalizedEmail: `dual-${suffix}@example.com`,
        name: 'Prof. Dual Edition User',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });
    createdUserIds.push(dualUser.id);
    const dualMemA = await db.conferenceMembership.create({
      data: {
        userId: dualUser.id,
        conferenceEditionId: editionAId,
        registrationId: `DUAL-A-${suffix}`,
        status: 'ACTIVE',
      },
    });
    const dualProfA = await db.participantProfile.create({
      data: { membershipId: dualMemA.id, categoryId: category.id },
    });
    await db.eventAttendance.create({
      data: {
        conferenceEditionId: editionAId,
        membershipId: dualMemA.id,
        checkInMethod: 'MANUAL',
        checkInOperatorMembershipId: adminAMembershipId,
      },
    });
    dualEditionParticipantKeyA = `PARTICIPANT:${dualProfA.id}`;

    const dualMemB = await db.conferenceMembership.create({
      data: {
        userId: dualUser.id,
        conferenceEditionId: editionBId,
        registrationId: `DUAL-B-${suffix}`,
        status: 'ACTIVE',
      },
    });
    await db.participantProfile.create({
      data: { membershipId: dualMemB.id },
    });

    // Published Session + Confirmed Speaker + Unconfirmed Speaker
    const pubSession = await db.session.create({
      data: {
        conferenceEditionId: editionAId,
        title: 'AI in Clinical Cardiology',
        timezone: 'Asia/Kolkata',
        status: 'PUBLISHED',
      },
    });

    const spk1 = await createActor(editionAId, 'speaker-confirmed', []);
    const spk1Profile = await db.speakerProfile.create({
      data: {
        membershipId: spk1.membership.id,
        conferenceEditionId: editionAId,
        status: 'CONFIRMED',
        designation: 'Professor',
      },
    });
    await db.sessionSpeaker.create({
      data: {
        sessionId: pubSession.id,
        speakerProfileId: spk1Profile.id,
        conferenceEditionId: editionAId,
        role: 'KEYNOTE_SPEAKER',
      },
    });
    confirmedSpeakerKey = `SPEAKER:${spk1Profile.id}`;

    const spk2 = await createActor(editionAId, 'speaker-unconfirmed', []);
    const spk2Profile = await db.speakerProfile.create({
      data: {
        membershipId: spk2.membership.id,
        conferenceEditionId: editionAId,
        status: 'INVITED',
      },
    });
    unconfirmedSpeakerKey = `SPEAKER:${spk2Profile.id}`;

    // Volunteer + Shift Completed
    const vol = await createActor(editionAId, 'volunteer-active', []);
    const volProfile = await db.volunteerProfile.create({
      data: {
        membershipId: vol.membership.id,
        conferenceEditionId: editionAId,
        status: 'ACTIVE',
      },
    });
    const duty = await db.volunteerDuty.create({
      data: {
        conferenceEditionId: editionAId,
        code: 'REG_DESK',
        name: 'Registration Desk',
      },
    });
    const shift = await db.volunteerShift.create({
      data: {
        conferenceEditionId: editionAId,
        dutyId: duty.id,
        startTime: new Date('2027-03-10T09:00:00Z'),
        endTime: new Date('2027-03-10T12:00:00Z'),
        timezone: 'Asia/Kolkata',
      },
    });
    await db.volunteerShiftAssignment.create({
      data: {
        shiftId: shift.id,
        volunteerProfileId: volProfile.id,
        conferenceEditionId: editionAId,
        status: 'COMPLETED',
      },
    });
    activeVolunteerKey = `VOLUNTEER:${volProfile.id}`;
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

      await db.volunteerShiftAttendance.deleteMany({ where: { conferenceEditionId: editionAId } });
      await db.volunteerShiftAssignment.deleteMany({ where: { conferenceEditionId: editionAId } });
      await db.volunteerShift.deleteMany({ where: { conferenceEditionId: editionAId } });
      await db.volunteerDuty.deleteMany({ where: { conferenceEditionId: editionAId } });
      await db.volunteerProfile.deleteMany({ where: { conferenceEditionId: editionAId } });
      await db.sessionSpeaker.deleteMany({ where: { conferenceEditionId: editionAId } });
      await db.speakerProfile.deleteMany({ where: { conferenceEditionId: editionAId } });
      await db.session.deleteMany({ where: { conferenceEditionId: editionAId } });
      await db.eventAttendance.deleteMany({ where: { conferenceEditionId: editionAId } });
      await db.participantProfile.deleteMany({
        where: { membership: { conferenceEditionId: { in: [editionAId, editionBId] } } },
      });
      await db.participantCategory.deleteMany({ where: { conferenceEditionId: editionAId } });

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

  it('auto-seeds edition certificate types, allows configuring policies, and blocks cross-edition templates', async () => {
    const res = await request(app())
      .get(`/api/v1/admin/conferences/${editionAId}/certificates/types`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);

    const items = res.body.data as Array<{ id: string; code: string }>;
    expect(items.length).toBeGreaterThanOrEqual(5);
    participationTypeId = items.find((i) => i.code === 'PARTICIPATION')!.id;
    speakerTypeId = items.find((i) => i.code === 'SPEAKER')!.id;
    volunteerTypeId = items.find((i) => i.code === 'VOLUNTEER')!.id;

    await request(app())
      .patch(`/api/v1/admin/conferences/${editionAId}/certificates/types/${participationTypeId}`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        eligibilityPolicy: {
          mode: 'ALL',
          rules: [{ type: 'ACTIVE_MEMBERSHIP' }, { type: 'EVENT_CHECKED_IN' }],
        },
        defaultTemplateId: activeTemplateId,
      })
      .expect(200);

    await request(app())
      .post(`/api/v1/admin/conferences/${editionBId}/certificates/types`)
      .set('Authorization', `Bearer ${adminBToken}`)
      .send({
        code: 'CROSS_ED',
        name: 'Cross Edition',
        applicableRecipientTypes: ['PARTICIPANT'],
        defaultTemplateId: activeTemplateId,
        eligibilityPolicy: { mode: 'ALL', rules: [{ type: 'ACTIVE_MEMBERSHIP' }] },
      })
      .expect(404);
  });

  it('evaluates eligibility accurately across participants, speakers, volunteers, and multi-edition isolation', async () => {
    const pRes = await request(app())
      .get(
        `/api/v1/admin/conferences/${editionAId}/certificates/recipients/search?certificateTypeId=${participationTypeId}&limit=50`
      )
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);

    const pItems = pRes.body.data.items;
    const checked = pItems.find((r: any) => r.recipientKey === checkedInParticipantKey);
    const unchecked = pItems.find((r: any) => r.recipientKey === uncheckedParticipantKey);
    expect(checked.eligibility.status).toBe('ELIGIBLE');
    expect(unchecked.eligibility.status).toBe('INELIGIBLE');

    const sRes = await request(app())
      .get(
        `/api/v1/admin/conferences/${editionAId}/certificates/recipients/search?certificateTypeId=${speakerTypeId}&limit=50`
      )
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);
    const sItems = sRes.body.data.items;
    const confirmedSpk = sItems.find((r: any) => r.recipientKey === confirmedSpeakerKey);
    const unconfirmedSpk = sItems.find((r: any) => r.recipientKey === unconfirmedSpeakerKey);
    expect(confirmedSpk.eligibility.status).toBe('ELIGIBLE');
    expect(confirmedSpk.resolvedFieldData.sessionName).toContain('AI in Clinical Cardiology');
    expect(unconfirmedSpk.eligibility.status).toBe('INELIGIBLE');

    const vRes = await request(app())
      .get(
        `/api/v1/admin/conferences/${editionAId}/certificates/recipients/search?certificateTypeId=${volunteerTypeId}&limit=50`
      )
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);
    const volItem = vRes.body.data.items.find((r: any) => r.recipientKey === activeVolunteerKey);
    expect(volItem.eligibility.status).toBe('ELIGIBLE');

    const bTypes = await request(app())
      .get(`/api/v1/admin/conferences/${editionBId}/certificates/types`)
      .set('Authorization', `Bearer ${adminBToken}`)
      .expect(200);
    const bPartTypeId = bTypes.body.data.find((t: any) => t.code === 'PARTICIPATION').id;
    const bSearch = await request(app())
      .get(
        `/api/v1/admin/conferences/${editionBId}/certificates/recipients/search?certificateTypeId=${bPartTypeId}`
      )
      .set('Authorization', `Bearer ${adminBToken}`)
      .expect(200);
    expect(
      bSearch.body.data.items.some((r: any) => r.recipientKey === dualEditionParticipantKeyA)
    ).toBe(false);
  });

  it('supports recipient PDF preview with Unicode & server-side ALL_MATCHING snapshots scoped by creator', async () => {
    await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/selection-snapshots`)
      .set('Authorization', `Bearer ${readerAToken}`)
      .send({
        certificateTypeId: participationTypeId,
        templateId: activeTemplateId,
        mode: 'EXPLICIT',
        recipientKeys: [checkedInParticipantKey],
      })
      .expect(403);

    const previewRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/issuance/preview-recipient-pdf`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        certificateTypeId: participationTypeId,
        templateId: activeTemplateId,
        recipientKey: formulaParticipantKey,
      })
      .buffer(true)
      .expect(200);

    expect(previewRes.headers['content-type']).toContain('application/pdf');
    const pdfDoc = await PDFDocument.load(previewRes.body);
    expect(pdfDoc.getPageCount()).toBe(1);

    const snapRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/selection-snapshots`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        certificateTypeId: participationTypeId,
        templateId: activeTemplateId,
        mode: 'ALL_MATCHING',
        eligibilityStatus: 'ELIGIBLE',
        excludeAlreadyIssued: true,
      })
      .expect(201);

    const snap = snapRes.body.data;
    expect(snap.summary.totalSelected).toBeGreaterThanOrEqual(3);
    expect(snap.summary.ineligibleCount).toBe(0);

    await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/issuance/batches`)
      .set('Authorization', `Bearer ${limitedIssuerToken}`)
      .send({
        certificateTypeId: participationTypeId,
        templateId: activeTemplateId,
        selectionSnapshotId: snap.snapshotId,
      })
      .expect(403);
  });

  it('queues issuance batch, generates real PDFs via worker, enforces idempotency, and protects immutable snapshots', async () => {
    const idempotencyKey = `batch-key-${suffix}`;
    const createRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/issuance/batches`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        certificateTypeId: participationTypeId,
        templateId: activeTemplateId,
        idempotencyKey,
        recipientKeys: [
          checkedInParticipantKey,
          uncheckedParticipantKey,
          formulaParticipantKey,
          dualEditionParticipantKeyA,
        ],
      })
      .expect(201);

    expect(createRes.body.data.deduplicated).toBe(false);
    const batchId = createRes.body.data.batch.id;
    expect(createRes.body.data.batch.totalRecipients).toBe(4);
    expect(createRes.body.data.batch.eligibleRecipients).toBe(3);
    expect(createRes.body.data.batch.skippedCount).toBe(1);

    const dedupRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/issuance/batches`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        certificateTypeId: participationTypeId,
        templateId: activeTemplateId,
        idempotencyKey,
        recipientKeys: [checkedInParticipantKey],
      })
      .expect(201);
    expect(dedupRes.body.data.deduplicated).toBe(true);
    expect(dedupRes.body.data.batch.id).toBe(batchId);

    const worker = new CertificateBatchWorker(db);
    const pollResult = await worker.poll(10);
    expect(pollResult.claimed).toBe(3);
    expect(pollResult.generated).toBe(3);
    expect(pollResult.failed).toBe(0);

    const detailRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionAId}/certificates/issuance/batches/${batchId}`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);
    expect(detailRes.body.data.batch.status).toBe('COMPLETED');
    expect(detailRes.body.data.batch.successCount).toBe(3);

    const overviewRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionAId}/certificates/overview`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);
    expect(overviewRes.body.data.certificatesIssued).toBeGreaterThanOrEqual(3);

    const issuedRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionAId}/certificates/issued?limit=50`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);
    const certRecord = issuedRes.body.data.items[0];
    expect(certRecord.status).toBe('ISSUED');

    const pdfDownload = await request(app())
      .get(`/api/v1/admin/conferences/${editionAId}/certificates/issued/${certRecord.id}/pdf`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .buffer(true)
      .expect(200);

    const parsedPdf = await PDFDocument.load(pdfDownload.body);
    expect(parsedPdf.getPageCount()).toBe(1);
    const computedSha = createHash('sha256').update(pdfDownload.body).digest('hex');
    expect(computedSha).toBe(certRecord.pdfSha256);

    const diskPath = path.resolve(process.cwd(), 'storage', 'certificate-pdfs', certRecord.pdfStorageKey);
    const diskBytes = await readFile(diskPath);
    expect(diskBytes.byteLength).toBe(certRecord.pdfByteSize);

    await request(app())
      .get(`/api/v1/admin/conferences/${editionAId}/certificates/issued/${certRecord.id}/pdf`)
      .set('Authorization', `Bearer ${adminBToken}`)
      .expect(403);

    await request(app())
      .get(`/api/v1/admin/conferences/${editionBId}/certificates/issued/${certRecord.id}/pdf`)
      .set('Authorization', `Bearer ${adminBToken}`)
      .expect(404);

    const csvRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionAId}/certificates/issuance/batches/${batchId}/export-csv`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);
    expect(csvRes.text).toContain("'=Dr.");
  });

  it('prevents duplicates, enforces reissue/revoke permissions, and preserves historical certificates on template edit', async () => {
    const dupBatchRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/issuance/batches`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        certificateTypeId: participationTypeId,
        templateId: activeTemplateId,
        recipientKeys: [checkedInParticipantKey],
      })
      .expect(201);
    expect(dupBatchRes.body.data.batch.skippedCount).toBe(1);
    expect(dupBatchRes.body.data.batch.eligibleRecipients).toBe(0);

    await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/issuance/batches`)
      .set('Authorization', `Bearer ${limitedIssuerToken}`)
      .send({
        certificateTypeId: participationTypeId,
        templateId: activeTemplateId,
        recipientKeys: [checkedInParticipantKey],
        allowReissueForDuplicates: true,
        reissueReason: 'Unauthorized reissue test',
      })
      .expect(403);

    const existingDetail = await request(app())
      .get(`/api/v1/admin/conferences/${editionAId}/certificates/templates/${activeTemplateId}`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);
    const tpl = existingDetail.body.data;
    const oldCert = await db.certificate.findFirstOrThrow({
      where: {
        conferenceEditionId: editionAId,
        certificateTypeId: participationTypeId,
        recipientEntityId: checkedInParticipantKey.split(':')[1]!,
        status: 'ISSUED',
      },
    });
    const oldSha = oldCert.pdfSha256;

    await request(app())
      .patch(`/api/v1/admin/conferences/${editionAId}/certificates/templates/${activeTemplateId}`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        title: `${tpl.title} Updated`,
        fields: tpl.activeVersion.fields,
        expectedRevision: tpl.revision,
      })
      .expect(200);
    await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/templates/${activeTemplateId}/activate`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);

    const redownload = await request(app())
      .get(`/api/v1/admin/conferences/${editionAId}/certificates/issued/${oldCert.id}/pdf`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .buffer(true)
      .expect(200);
    expect(createHash('sha256').update(redownload.body).digest('hex')).toBe(oldSha);

    await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/issuance/batches`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        certificateTypeId: participationTypeId,
        templateId: activeTemplateId,
        recipientKeys: [checkedInParticipantKey],
        allowReissueForDuplicates: true,
        reissueReason: 'Updated template version v2 rollout',
      })
      .expect(201);

    const worker = new CertificateBatchWorker(db);
    const reissuePoll = await worker.poll(10);
    expect(reissuePoll.generated).toBe(1);

    const oldAfter = await db.certificate.findUniqueOrThrow({ where: { id: oldCert.id } });
    expect(oldAfter.status).toBe('SUPERSEDED');
    expect(oldAfter.isActiveForScope).toBe(false);
    expect(oldAfter.supersededByCertificateId).toBeTruthy();

    const newActiveCertId = oldAfter.supersededByCertificateId!;
    await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/issued/${newActiveCertId}/revoke`)
      .set('Authorization', `Bearer ${limitedIssuerToken}`)
      .send({ reason: 'Should fail 403' })
      .expect(403);

    const revokeRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/issued/${newActiveCertId}/revoke`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ reason: 'Revoked for administrative audit verification' })
      .expect(200);
    expect(revokeRes.body.data.status).toBe('REVOKED');
    expect(revokeRes.body.data.isActiveForScope).toBe(false);
  });

  it('recovers crashed PROCESSING items, retries failed items without duplicating succeeded ones, and cancels pending', async () => {
    const spkBatchRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/issuance/batches`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        certificateTypeId: speakerTypeId,
        templateId: activeTemplateId,
        recipientKeys: [confirmedSpeakerKey],
      })
      .expect(201);
    const spkBatchId = spkBatchRes.body.data.batch.id;

    await db.certificateBatchItem.updateMany({
      where: { batchId: spkBatchId },
      data: {
        status: 'PROCESSING',
        lockedAt: new Date(Date.now() - 120_000),
        lockedBy: 'dead-worker-pid',
      },
    });

    const recoveryWorker = new CertificateBatchWorker(db);
    const recovered = await recoveryWorker.poll(10);
    expect(recovered.claimed).toBe(1);
    expect(recovered.generated).toBe(1);

    const volBatchRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/issuance/batches`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        certificateTypeId: volunteerTypeId,
        templateId: activeTemplateId,
        recipientKeys: [activeVolunteerKey],
      })
      .expect(201);
    const volBatchId = volBatchRes.body.data.batch.id;

    await db.certificateBatchItem.updateMany({
      where: { batchId: volBatchId },
      data: {
        status: 'FAILED',
        errorClassification: 'TRANSIENT',
        failureReason: 'Simulated transient I/O error',
      },
    });
    await recoveryWorker.reconcileBatchCounters(volBatchId);

    const retryRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/issuance/batches/${volBatchId}/retry-failed`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);
    expect(retryRes.body.data.retriedCount).toBe(1);

    const cancelRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionAId}/certificates/issuance/batches/${volBatchId}/cancel-pending`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);
    expect(cancelRes.body.data.cancelledCount).toBe(1);

    const finalVolBatch = await request(app())
      .get(`/api/v1/admin/conferences/${editionAId}/certificates/issuance/batches/${volBatchId}`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .expect(200);
    expect(finalVolBatch.body.data.batch.status).toBe('CANCELLED');
  });
});
