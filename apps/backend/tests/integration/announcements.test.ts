import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { AnnouncementService } from '../../src/modules/announcements/announcement.service.js';
import { seedPlatformData } from '../../prisma/seed.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Announcement tests require the dedicated conference_platform_test database.');
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const suffix = randomUUID();
const ownedUserIds: string[] = [];
const ownedMembershipIds: string[] = [];
let organizationId = '';
let seriesId = '';
let editionId = '';
let trackId = '';
let adminToken = '';
let memberToken = '';
let dualRoleMembershipId = '';
let otherEditionToken = '';
let organizerToken = '';
let otherEditionId = '';

function app() { return createApp({ isReady: async () => true }, { client: db }); }

async function createIdentity(name: string, roleCodes: string[], targetEditionId = editionId) {
  const email = `${name.toLowerCase().replaceAll(' ', '.')}-${randomUUID().slice(0, 7)}@example.test`;
  const user = await db.user.create({ data: { email, normalizedEmail: email, name, status: 'ACTIVE', emailVerifiedAt: new Date() } });
  const membership = await db.conferenceMembership.create({
    data: { userId: user.id, conferenceEditionId: targetEditionId, registrationId: `AN-${randomUUID().replaceAll('-', '').slice(0, 12)}`, membershipType: roleCodes.includes('PARTICIPANT') ? 'PARTICIPANT' : roleCodes[0] ?? 'MEMBER', status: 'ACTIVE' },
  });
  for (const roleCode of roleCodes) {
    const role = await db.conferenceRole.findUniqueOrThrow({ where: { conferenceEditionId_code: { conferenceEditionId: targetEditionId, code: roleCode } } });
    await db.membershipRole.create({ data: { membershipId: membership.id, conferenceRoleId: role.id, conferenceEditionId: targetEditionId } });
  }
  const session = await new SessionService(db).createSession(user.id);
  const token = await accessTokenService.sign({ userId: user.id, sessionId: session.sessionId });
  ownedUserIds.push(user.id);
  ownedMembershipIds.push(membership.id);
  return { userId: user.id, membershipId: membership.id, token };
}

beforeAll(async () => {
  await seedPlatformData(db);
  const organization = await db.organization.create({ data: { name: `Announcement Org ${suffix}`, slug: `announcement-${suffix.slice(0, 12)}`, status: 'ACTIVE' } });
  organizationId = organization.id;
  const series = await db.conferenceSeries.create({ data: { organizationId, name: 'Announcement Series', slug: `announcement-series-${suffix.slice(0, 10)}` } });
  seriesId = series.id;
  const edition = await db.conferenceEdition.create({
    data: { organizationId, conferenceSeriesId: seriesId, name: 'Announcement Edition', editionCode: `AN-${suffix.slice(0, 8)}`, year: 2027, startDate: new Date('2027-01-01Z'), endDate: new Date('2027-12-31Z'), timezone: 'Asia/Kolkata', status: 'ACTIVE' },
  });
  editionId = edition.id;
  const permissions = await db.permission.findMany();
  const definitions: Array<{ code: string; permissions: string[] }> = [
    { code: 'ADMINISTRATOR', permissions: permissions.map(({ code }) => code) },
    { code: 'PARTICIPANT', permissions: ['announcement.read'] },
    { code: 'SPEAKER', permissions: ['announcement.read'] },
    { code: 'VOLUNTEER', permissions: ['announcement.read'] },
    { code: 'ORGANIZER', permissions: ['announcement.create', 'announcement.update', 'announcement.publish', 'announcement.schedule', 'announcement.archive', 'announcement.analytics.read', 'announcement.read'] },
  ];
  for (const definition of definitions) {
    const role = await db.conferenceRole.create({ data: { conferenceEditionId: editionId, code: definition.code, name: definition.code, isSystemRole: true } });
    for (const code of definition.permissions) {
      const permission = permissions.find((item) => item.code === code);
      if (permission) await db.rolePermission.create({ data: { conferenceRoleId: role.id, permissionId: permission.id, conferenceEditionId: editionId } });
    }
  }
  const track = await db.programmeTrack.create({ data: { conferenceEditionId: editionId, name: `Announcement track ${suffix}` } });
  trackId = track.id;
  const admin = await createIdentity('Announcement Admin', ['ADMINISTRATOR']);
  adminToken = admin.token;
  const member = await createIdentity('Dual Role Member', ['PARTICIPANT', 'SPEAKER']);
  memberToken = member.token;
  dualRoleMembershipId = member.membershipId;
  await db.participantProfile.create({ data: { membershipId: member.membershipId } });
  const speaker = await db.speakerProfile.create({ data: { membershipId: member.membershipId, conferenceEditionId: editionId, displayName: 'Dual Role Member', status: 'CONFIRMED' } });
  const volunteer = await createIdentity('Announcement Volunteer', ['VOLUNTEER']);
  const organizer = await createIdentity('Announcement Organizer', ['ORGANIZER']);
  organizerToken = organizer.token;
  const otherOrg = await db.organization.create({ data: { name: `Other Announcement Org ${suffix}`, slug: `other-announcement-${suffix.slice(0, 10)}`, status: 'ACTIVE' } });
  const otherSeries = await db.conferenceSeries.create({ data: { organizationId: otherOrg.id, name: 'Other Announcement Series', slug: `other-announcement-series-${suffix.slice(0, 10)}` } });
  const otherEdition = await db.conferenceEdition.create({ data: { organizationId: otherOrg.id, conferenceSeriesId: otherSeries.id, name: 'Other Announcement Edition', editionCode: `OTHER-${suffix.slice(0, 8)}`, year: 2028, startDate: new Date('2028-01-01Z'), endDate: new Date('2028-12-31Z'), timezone: 'UTC', status: 'ACTIVE' } });
  otherEditionId = otherEdition.id;
  const otherAdminRole = await db.conferenceRole.create({ data: { conferenceEditionId: otherEditionId, code: 'ADMINISTRATOR', name: 'Administrator', isSystemRole: true } });
  for (const permission of permissions) await db.rolePermission.create({ data: { conferenceRoleId: otherAdminRole.id, permissionId: permission.id, conferenceEditionId: otherEditionId } });
  const other = await createIdentity('Other Conference Admin', ['ADMINISTRATOR'], otherEditionId);
  otherEditionToken = other.token;
  await db.programmeTrackChair.create({ data: { conferenceEditionId: editionId, trackId, membershipId: organizer.membershipId } });
  await db.session.create({ data: { conferenceEditionId: editionId, trackId, title: 'Announcement test session', timezone: 'Asia/Kolkata', status: 'PUBLISHED' } }).then(async (session) => {
    await db.sessionSpeaker.create({ data: { conferenceEditionId: editionId, sessionId: session.id, speakerProfileId: speaker.id } });
  });
  void volunteer;
});

afterAll(async () => {
  if (editionId) {
    await db.announcementRecipient.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.announcementAudience.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.announcementTrack.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.announcement.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.sessionSpeaker.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.session.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.programmeTrackChair.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.programmeTrack.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.participantProfile.deleteMany({ where: { membershipId: { in: ownedMembershipIds } } });
    await db.speakerProfile.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.auditLog.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
    await db.rolePermission.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
    await db.membershipRole.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
    await db.conferenceMembership.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
    await db.conferenceRole.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
    await db.conferenceEdition.deleteMany({ where: { id: { in: [editionId, otherEditionId] } } });
    await db.conferenceSeries.deleteMany({ where: { id: { in: [seriesId] }, organizationId } });
    await db.conferenceSeries.deleteMany({ where: { organization: { id: { not: organizationId }, slug: { startsWith: 'other-announcement-' } } } });
    await db.organization.deleteMany({ where: { id: { in: [organizationId] } } });
    await db.organization.deleteMany({ where: { slug: { startsWith: 'other-announcement-' } } });
  }
  if (ownedUserIds.length) {
    await db.userSession.deleteMany({ where: { userId: { in: ownedUserIds } } });
    await db.user.deleteMany({ where: { id: { in: ownedUserIds } } });
  }
  await db.$disconnect();
});

describe('Step 8.7 announcement management', () => {
  it('creates/edits drafts, publishes to deduplicated targets and tracks reads without leaking membership state', async () => {
    const created = await request(app()).post(`/api/v1/admin/conferences/${editionId}/announcements`).set('Authorization', `Bearer ${adminToken}`).send({
      title: 'Conference update', summary: 'The latest update', body: 'Please review the updated conference information.', priority: 'IMPORTANT',
      audiences: ['PARTICIPANTS', 'SPEAKERS', 'VOLUNTEERS'], trackIds: [],
    }).expect(201);
    const id = created.body.data.id as string;
    expect(created.body.data.status).toBe('DRAFT');
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/announcements/${id}/publish`).set('Authorization', `Bearer ${memberToken}`).send({}).expect(403);
    await request(app()).patch(`/api/v1/admin/conferences/${editionId}/announcements/${id}`).set('Authorization', `Bearer ${adminToken}`).send({ title: 'Updated conference update' }).expect(200);
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/announcements/${id}/publish`).set('Authorization', `Bearer ${adminToken}`).send({}).expect(200);
    const recipientCount = await db.announcementRecipient.count({ where: { announcementId: id } });
    expect(recipientCount).toBeGreaterThanOrEqual(2);
    expect(await db.announcementRecipient.count({ where: { announcementId: id, membershipId: dualRoleMembershipId } })).toBe(1);
    const memberPath = `/api/v1/conferences/${editionId}/announcements`;
    await request(app()).get(memberPath).set('Authorization', `Bearer ${memberToken}`).expect(200).expect(({ body }) => expect(body.data.announcements).toHaveLength(1));
    await request(app()).post(`${memberPath}/${id}/read`).set('Authorization', `Bearer ${memberToken}`).send({}).expect(200).expect(({ body }) => expect(body.data.changed).toBe(true));
    await request(app()).post(`${memberPath}/${id}/read`).set('Authorization', `Bearer ${memberToken}`).send({}).expect(200).expect(({ body }) => expect(body.data.changed).toBe(false));
    expect(await db.announcementRecipient.count({ where: { announcementId: id, membershipId: dualRoleMembershipId, readAt: { not: null } } })).toBe(1);
    expect((await request(app()).get(`/api/v1/admin/conferences/${editionId}/announcements/${id}/analytics`).set('Authorization', `Bearer ${adminToken}`).expect(200)).body.data.totalRecipients).toBe(recipientCount);
    await db.announcement.update({ where: { id }, data: { expiresAt: new Date(Date.now() - 1_000) } });
    await request(app()).get(`${memberPath}/${id}`).set('Authorization', `Bearer ${memberToken}`).expect(404);
    await request(app()).get(memberPath).set('Authorization', `Bearer ${memberToken}`).expect(200).expect(({ body }) => expect(body.data.pagination.total).toBe(0));
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/announcements/${id}/archive`).set('Authorization', `Bearer ${adminToken}`).send({}).expect(200);
    await request(app()).patch(`/api/v1/admin/conferences/${editionId}/announcements/${id}`).set('Authorization', `Bearer ${adminToken}`).send({ title: 'Cannot edit published history' }).expect(409);
    await request(app()).get(`${memberPath}/${id}`).set('Authorization', `Bearer ${memberToken}`).expect(404);
    expect(await db.auditLog.count({ where: { conferenceEditionId: editionId, entityType: 'Announcement', entityId: id } })).toBeGreaterThanOrEqual(4);
  });

  it('schedules for publication, supports cancellation and retry-safe duplicate worker polling', async () => {
    const create = async (title: string) => request(app()).post(`/api/v1/admin/conferences/${editionId}/announcements`).set('Authorization', `Bearer ${adminToken}`).send({ title, body: 'Scheduled body', audiences: ['ALL_MEMBERS'] }).expect(201);
    const scheduled = await create('Scheduled update');
    const scheduledId = scheduled.body.data.id as string;
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/announcements/${scheduledId}/schedule`)
      .set('Authorization', `Bearer ${adminToken}`).send({ scheduledAt: new Date(Date.now() + 60_000).toISOString() }).expect(200);
    const scheduledAt = new Date(Date.now() - 1_000).toISOString();
    await db.announcement.update({ where: { id: scheduledId }, data: { status: 'SCHEDULED', scheduledAt } });
    const lateMember = await createIdentity('Member added after scheduling', ['PARTICIPANT']);
    const [first, second] = await Promise.all([new AnnouncementService(db).publishDueBatch(), new AnnouncementService(db).publishDueBatch()]);
    expect(first + second).toBe(1);
    expect(await db.announcementRecipient.count({ where: { announcementId: scheduledId } })).toBeGreaterThan(0);
    expect(await db.announcementRecipient.count({ where: { announcementId: scheduledId, membershipId: lateMember.membershipId } })).toBe(1);
    const cancelled = await create('Cancelled update');
    const cancelledId = cancelled.body.data.id as string;
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/announcements/${cancelledId}/schedule`).set('Authorization', `Bearer ${adminToken}`).send({ scheduledAt: new Date(Date.now() + 60_000).toISOString() }).expect(200);
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/announcements/${cancelledId}/schedule`).set('Authorization', `Bearer ${adminToken}`).send({ scheduledAt: new Date(Date.now() + 120_000).toISOString() }).expect(200);
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/announcements/${cancelledId}/cancel`).set('Authorization', `Bearer ${adminToken}`).send({}).expect(200);
    expect(await db.announcementRecipient.count({ where: { announcementId: cancelledId } })).toBe(0);
    expect(await new AnnouncementService(db).publishDueBatch()).toBe(0);
  });

  it('validates track targets, enforces permissions and isolates conference memberships', async () => {
    const invalid = await request(app()).post(`/api/v1/admin/conferences/${editionId}/announcements`).set('Authorization', `Bearer ${adminToken}`).send({ title: 'Bad track target', body: 'Body', audiences: ['TRACK_SPECIFIC'], trackIds: [randomUUID()] }).expect(400);
    expect(invalid.body.error.code).toBe('INVALID_ANNOUNCEMENT_TRACK');
    await request(app()).get(`/api/v1/admin/conferences/${editionId}/announcements`).set('Authorization', `Bearer ${memberToken}`).expect(403);
    await request(app()).get(`/api/v1/conferences/${otherEditionId}/announcements`).set('Authorization', `Bearer ${memberToken}`).expect(403);
    await request(app()).get(`/api/v1/admin/conferences/${editionId}/announcements`).set('Authorization', `Bearer ${otherEditionToken}`).expect(403);
    const targetAdmin = await request(app()).post(`/api/v1/admin/conferences/${editionId}/announcements`).set('Authorization', `Bearer ${adminToken}`).send({ title: 'Track Chairs', body: 'Track announcement', audiences: ['TRACK_SPECIFIC'], trackIds: [trackId] }).expect(201);
    expect(targetAdmin.body.data.tracks).toHaveLength(1);
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/announcements/${targetAdmin.body.data.id}/publish`).set('Authorization', `Bearer ${adminToken}`).send({}).expect(200);
    expect(await db.announcementRecipient.count({ where: { announcementId: targetAdmin.body.data.id, membershipId: dualRoleMembershipId } })).toBe(1);
    const adminDetail = await request(app()).get(`/api/v1/admin/conferences/${editionId}/announcements/${targetAdmin.body.data.id}`).set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect(adminDetail.body.data.recipientCount).toBeGreaterThan(0);
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/announcements`).set('Authorization', `Bearer ${organizerToken}`).send({ title: 'Restricted group', body: 'Body', audiences: ['ORGANIZERS'] }).expect(403);
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/announcements`).set('Authorization', `Bearer ${adminToken}`).send({ title: 'Duplicate groups', body: 'Body', audiences: ['PARTICIPANTS', 'PARTICIPANTS'] }).expect(400);
  });

  it('rolls publication back on a database failure and recovers on a later attempt', async () => {
    await db.$executeRawUnsafe('DROP TRIGGER IF EXISTS test_reject_announcement_recipient_insert ON "AnnouncementRecipient"');
    await db.$executeRawUnsafe(`CREATE OR REPLACE FUNCTION test_reject_announcement_recipient_insert() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'injected recipient write failure'; END $$`);
    await db.$executeRawUnsafe(`CREATE TRIGGER test_reject_announcement_recipient_insert BEFORE INSERT ON "AnnouncementRecipient" FOR EACH ROW EXECUTE FUNCTION test_reject_announcement_recipient_insert()`);
    const input = { title: 'Recoverable publication', body: 'The complete publish transaction should retry.', audiences: ['ALL_MEMBERS'] };
    try {
      await request(app()).post(`/api/v1/admin/conferences/${editionId}/announcements/publish`).set('Authorization', `Bearer ${adminToken}`).send(input).expect(500);
      expect(await db.announcement.count({ where: { conferenceEditionId: editionId, title: input.title } })).toBe(0);
    } finally {
      await db.$executeRawUnsafe('DROP TRIGGER IF EXISTS test_reject_announcement_recipient_insert ON "AnnouncementRecipient"');
      await db.$executeRawUnsafe('DROP FUNCTION IF EXISTS test_reject_announcement_recipient_insert()');
    }
    const recovered = await request(app()).post(`/api/v1/admin/conferences/${editionId}/announcements/publish`).set('Authorization', `Bearer ${adminToken}`).send(input).expect(201);
    expect(recovered.body.data.status).toBe('PUBLISHED');
    expect(await db.announcementRecipient.count({ where: { announcementId: recovered.body.data.id } })).toBeGreaterThan(0);
  });
});
