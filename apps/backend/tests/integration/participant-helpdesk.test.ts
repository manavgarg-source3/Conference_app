import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createApp } from '../../src/app.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { seedPlatformData } from '../../prisma/seed.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { hashPassword } from '../../src/modules/auth/password.service.js';
import { HelpdeskService } from '../../src/modules/helpdesk/helpdesk.service.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Helpdesk tests require conference_platform_test database.');
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const helpdeskService = new HelpdeskService(db);

const ownedUserIds: string[] = [];
const ownedMembershipIds: string[] = [];

let organizationId = '';
let seriesId = '';
let editionId = '';
let editionId2 = '';

let participant1Token = '';
let participant1UserId = '';
let participant1MembershipId = '';

let participant2Token = '';
let participant2UserId = '';
let participant2MembershipId = '';

let adminToken = '';
let adminUserId = '';
let adminMembershipId = '';

function app() {
  return createApp(
    { isReady: async () => true },
    { client: db, helpdeskService }
  );
}

async function createMember(targetEditionId: string, roleCode: 'PARTICIPANT' | 'ADMINISTRATOR') {
  const email = `helpdesk-${roleCode.toLowerCase()}-${randomUUID().slice(0, 8)}@conf.org`;
  const passwordHash = await hashPassword('SecurePass123!');
  const user = await db.user.create({
    data: {
      email,
      normalizedEmail: email.toLowerCase(),
      name: `${roleCode === 'ADMINISTRATOR' ? 'Admin' : 'Attendee'} ${randomUUID().slice(0, 4)}`,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      passwordHash,
    },
  });

  const membership = await db.conferenceMembership.create({
    data: {
      userId: user.id,
      conferenceEditionId: targetEditionId,
      registrationId: `REG-${randomUUID().replaceAll('-', '').slice(0, 8)}`,
      status: 'ACTIVE',
    },
  });

  const role = await db.conferenceRole.findUniqueOrThrow({
    where: { conferenceEditionId_code: { conferenceEditionId: targetEditionId, code: roleCode } },
  });

  await db.membershipRole.create({
    data: { membershipId: membership.id, conferenceRoleId: role.id, conferenceEditionId: targetEditionId },
  });

  const session = await new SessionService(db).createSession(user.id);
  const token = await accessTokenService.sign({ userId: user.id, sessionId: session.sessionId });

  ownedUserIds.push(user.id);
  ownedMembershipIds.push(membership.id);
  return {
    userId: user.id,
    membershipId: membership.id,
    sessionId: session.sessionId,
    token,
  };
}

describe('Participant Helpdesk & Support Management API (Step 9.10)', () => {
  beforeAll(async () => {
    await seedPlatformData(db);

    const org = await db.organization.create({
      data: {
        name: `Helpdesk Org ${randomUUID().slice(0, 6)}`,
        slug: `helpdesk-org-${randomUUID().slice(0, 6)}`,
      },
    });
    organizationId = org.id;

    const series = await db.conferenceSeries.create({
      data: {
        organizationId,
        name: 'Helpdesk Conclave Series',
        slug: `helpdesk-series-${randomUUID().slice(0, 6)}`,
      },
    });
    seriesId = series.id;

    const ed1 = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: seriesId,
        name: 'Conclave Edition 2027',
        editionCode: `HD-2027-${randomUUID().slice(0, 4)}`,
        year: 2027,
        startDate: new Date('2027-10-01'),
        endDate: new Date('2027-10-04'),
        timezone: 'Asia/Kolkata',
        status: 'ACTIVE',
      },
    });
    editionId = ed1.id;

    const ed2 = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: seriesId,
        name: 'Conclave Edition 2028',
        editionCode: `HD-2028-${randomUUID().slice(0, 4)}`,
        year: 2028,
        startDate: new Date('2028-10-01'),
        endDate: new Date('2028-10-04'),
        timezone: 'Asia/Kolkata',
        status: 'ACTIVE',
      },
    });
    editionId2 = ed2.id;

    // Seed standard conference roles for both editions
    for (const ed of [ed1, ed2]) {
      await db.conferenceRole.createMany({
        data: [
          {
            conferenceEditionId: ed.id,
            code: 'PARTICIPANT',
            name: 'Conference Participant',
            isSystemRole: true,
          },
          {
            conferenceEditionId: ed.id,
            code: 'ADMINISTRATOR',
            name: 'Conference Administrator',
            isSystemRole: true,
          },
        ],
        skipDuplicates: true,
      });

      // Grant only the module permissions exercised by this support-staff fixture.
      const adminRole = await db.conferenceRole.findUniqueOrThrow({
        where: { conferenceEditionId_code: { conferenceEditionId: ed.id, code: 'ADMINISTRATOR' } },
      });
      const allPermissions = await db.permission.findMany({
        where: {
          code: {
            in: ['helpdesk.ticket.read', 'helpdesk.ticket.manage', 'participant.read'],
          },
        },
      });
      for (const p of allPermissions) {
        await db.rolePermission.upsert({
          where: { conferenceRoleId_permissionId: { conferenceRoleId: adminRole.id, permissionId: p.id } },
          create: { conferenceRoleId: adminRole.id, permissionId: p.id, conferenceEditionId: ed.id },
          update: {},
        });
      }
    }

    const p1 = await createMember(editionId, 'PARTICIPANT');
    participant1Token = p1.token;
    participant1UserId = p1.userId;
    participant1MembershipId = p1.membershipId;

    const p2 = await createMember(editionId, 'PARTICIPANT');
    participant2Token = p2.token;
    participant2UserId = p2.userId;
    participant2MembershipId = p2.membershipId;

    const admin = await createMember(editionId, 'ADMINISTRATOR');
    adminToken = admin.token;
    adminUserId = admin.userId;
    adminMembershipId = admin.membershipId;
  });

  afterAll(async () => {
    if (ownedMembershipIds.length > 0) {
      await db.supportAttachment.deleteMany({
        where: { uploadedByMembershipId: { in: ownedMembershipIds } },
      });
      await db.supportMessage.deleteMany({
        where: { senderMembershipId: { in: ownedMembershipIds } },
      });
      await db.supportTicketHistory.deleteMany({
        where: { actorMembershipId: { in: ownedMembershipIds } },
      });
      await db.supportTicket.deleteMany({
        where: { membershipId: { in: ownedMembershipIds } },
      });
      await db.membershipRole.deleteMany({
        where: { membershipId: { in: ownedMembershipIds } },
      });
      await db.conferenceMembership.deleteMany({
        where: { id: { in: ownedMembershipIds } },
      });
    }
    if (ownedUserIds.length > 0) {
      await db.userSession.deleteMany({ where: { userId: { in: ownedUserIds } } });
      await db.user.deleteMany({ where: { id: { in: ownedUserIds } } });
    }
    if (editionId && editionId2) {
      await db.rolePermission.deleteMany({ where: { conferenceEditionId: { in: [editionId, editionId2] } } });
      await db.conferenceRole.deleteMany({ where: { conferenceEditionId: { in: [editionId, editionId2] } } });
      await db.conferenceEdition.deleteMany({ where: { id: { in: [editionId, editionId2] } } });
    }
    if (seriesId) await db.conferenceSeries.deleteMany({ where: { id: seriesId } });
    if (organizationId) await db.organization.deleteMany({ where: { id: organizationId } });
    await db.$disconnect();
  });

  // -------------------------------------------------------------------------
  // 1. Authentication & Membership Guards
  // -------------------------------------------------------------------------

  it('rejects unauthenticated requests to create a ticket', async () => {
    const res = await request(app())
      .post(`/api/v1/conferences/${editionId}/helpdesk/tickets`)
      .send({
        subject: 'Cannot login to Wi-Fi',
        category: 'TECHNICAL_PROBLEM',
        description: 'Wi-Fi keeps dropping in the auditorium lobby.',
      });

    expect(res.status).toBe(401);
  });

  it('rejects ticket creation if user has no membership in the conference edition', async () => {
    const rawEmail = `foreign-${randomUUID().toLowerCase().slice(0, 8)}@conf.org`;
    const foreignUser = await db.user.create({
      data: {
        email: rawEmail,
        normalizedEmail: rawEmail,
        name: 'Foreign User',
        status: 'ACTIVE',
      },
    });
    ownedUserIds.push(foreignUser.id);
    const session = await new SessionService(db).createSession(foreignUser.id);
    const foreignToken = await accessTokenService.sign({ userId: foreignUser.id, sessionId: session.sessionId });

    const res = await request(app())
      .post(`/api/v1/conferences/${editionId}/helpdesk/tickets`)
      .set('Authorization', `Bearer ${foreignToken}`)
      .send({
        subject: 'Foreign Access Request',
        category: 'OTHER',
        description: 'Trying to open a ticket in a conference I am not enrolled in.',
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  // -------------------------------------------------------------------------
  // 2. Participant Ticket Lifecycle
  // -------------------------------------------------------------------------

  let createdTicketId = '';
  let createdTicketNumber = '';

  it('allows participant to create a support ticket with valid data and attachment', async () => {
    const res = await request(app())
      .post(`/api/v1/conferences/${editionId}/helpdesk/tickets`)
      .set('Authorization', `Bearer ${participant1Token}`)
      .send({
        subject: 'Conference badge name misspelling',
        category: 'REGISTRATION',
        priority: 'NORMAL',
        description: 'My printed badge has a typo in my affiliation name. Please correct to MIT Research.',
        attachment: {
          fileName: 'badge_photo.png',
          fileUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
          mimeType: 'image/png',
          fileSize: 1024,
        },
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.ticket).toBeDefined();
    expect(res.body.data.ticket.ticketNumber).toMatch(/^TICK-[A-Z0-9]+-[A-Z0-9]+$/);
    expect(res.body.data.ticket.subject).toBe('Conference badge name misspelling');
    expect(res.body.data.ticket.status).toBe('OPEN');
    expect(res.body.data.ticket.category).toBe('REGISTRATION');

    createdTicketId = res.body.data.ticket.id;
    createdTicketNumber = res.body.data.ticket.ticketNumber;
  });

  it('validates required fields: subject must be at least 3 chars and description at least 10 chars', async () => {
    const res = await request(app())
      .post(`/api/v1/conferences/${editionId}/helpdesk/tickets`)
      .set('Authorization', `Bearer ${participant1Token}`)
      .send({
        subject: 'Hi',
        category: 'REGISTRATION',
        description: 'Short',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('lists participant tickets and includes latest public response', async () => {
    const res = await request(app())
      .get(`/api/v1/conferences/${editionId}/helpdesk/tickets?status=OPEN`)
      .set('Authorization', `Bearer ${participant1Token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.tickets).toBeInstanceOf(Array);
    expect(res.body.data.tickets.length).toBeGreaterThanOrEqual(1);

    const ticket = res.body.data.tickets.find((t: any) => t.id === createdTicketId);
    expect(ticket).toBeDefined();
    expect(ticket.ticketNumber).toBe(createdTicketNumber);
    expect(ticket.messageCount).toBe(1);
    expect(ticket.attachmentCount).toBe(1);
  });

  it('retrieves full ticket detail for participant including conversation messages', async () => {
    const res = await request(app())
      .get(`/api/v1/conferences/${editionId}/helpdesk/tickets/${createdTicketId}`)
      .set('Authorization', `Bearer ${participant1Token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const t = res.body.data.ticket;
    expect(t.id).toBe(createdTicketId);
    expect(t.messages).toHaveLength(1);
    expect(t.messages[0].message).toContain('My printed badge has a typo');
    expect(t.messages[0].isSupport).toBe(false);
    expect(t.attachments).toHaveLength(1);
    expect(t.attachments[0].fileName).toBe('badge_photo.png');
  });

  it('allows participant to reply to ticket and handles clientSubmissionId idempotency', async () => {
    const submissionId = randomUUID();

    // First submission
    const res1 = await request(app())
      .post(`/api/v1/conferences/${editionId}/helpdesk/tickets/${createdTicketId}/messages`)
      .set('Authorization', `Bearer ${participant1Token}`)
      .send({
        message: 'Also my designation was listed as Student instead of Postdoc.',
        clientSubmissionId: submissionId,
      });

    expect(res1.status).toBe(201);
    expect(res1.body.data.message.message).toBe('Also my designation was listed as Student instead of Postdoc.');

    // Duplicate submission with same clientSubmissionId
    const res2 = await request(app())
      .post(`/api/v1/conferences/${editionId}/helpdesk/tickets/${createdTicketId}/messages`)
      .set('Authorization', `Bearer ${participant1Token}`)
      .send({
        message: 'Also my designation was listed as Student instead of Postdoc.',
        clientSubmissionId: submissionId,
      });

    expect(res2.status).toBe(201);
    expect(res2.body.data.message.id).toBe(res1.body.data.message.id);

    // Verify message count is 2 (not 3)
    const detailRes = await request(app())
      .get(`/api/v1/conferences/${editionId}/helpdesk/tickets/${createdTicketId}`)
      .set('Authorization', `Bearer ${participant1Token}`);
    expect(detailRes.body.data.ticket.messages).toHaveLength(2);
  });

  // -------------------------------------------------------------------------
  // 3. Admin & Support Staff Operations
  // -------------------------------------------------------------------------

  it('allows support staff to view helpdesk operational metrics', async () => {
    const res = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/helpdesk/metrics`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const m = res.body.data.metrics;
    expect(m.totalTickets).toBeGreaterThanOrEqual(1);
    expect(m.openTickets).toBeGreaterThanOrEqual(1);
  });

  it('allows support staff to list conference staff members for ticket assignment', async () => {
    const res = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/helpdesk/staff`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.staff).toBeInstanceOf(Array);
    const foundAdmin = res.body.data.staff.find((s: any) => s.membershipId === adminMembershipId);
    expect(foundAdmin).toBeDefined();
  });

  it('allows support staff to list tickets with filters and search', async () => {
    const res = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/helpdesk/tickets?category=REGISTRATION`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.tickets).toBeInstanceOf(Array);
    const ticket = res.body.data.tickets.find((t: any) => t.id === createdTicketId);
    expect(ticket).toBeDefined();
    expect(ticket.participant.email).toBeDefined();
  });

  it('allows support staff to assign ticket and updates status to ASSIGNED', async () => {
    const res = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/helpdesk/tickets/${createdTicketId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedToMembershipId: adminMembershipId });

    expect(res.status).toBe(200);
    expect(res.body.data.ticket.assignedToMembershipId).toBe(adminMembershipId);
    expect(res.body.data.ticket.status).toBe('ASSIGNED');
  });

  it('allows support staff to add an internal note; INTERNAL NOTES ARE NEVER VISIBLE TO PARTICIPANT', async () => {
    // 1. Staff adds internal note
    const noteRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/helpdesk/tickets/${createdTicketId}/notes`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ message: 'Verified participant registration in database; re-print batch #4 queued.' });

    expect(noteRes.status).toBe(201);
    expect(noteRes.body.data.note.isInternal).toBe(true);

    // 2. Staff views admin detail: note is present
    const adminDetailRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/helpdesk/tickets/${createdTicketId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    const internalNote = adminDetailRes.body.data.ticket.messages.find((m: any) => m.isInternal === true);
    expect(internalNote).toBeDefined();
    expect(internalNote.message).toContain('re-print batch #4 queued');

    // 3. Participant views their detail: note MUST NOT be present!
    const participantDetailRes = await request(app())
      .get(`/api/v1/conferences/${editionId}/helpdesk/tickets/${createdTicketId}`)
      .set('Authorization', `Bearer ${participant1Token}`);

    const leakedNote = participantDetailRes.body.data.ticket.messages.find(
      (m: any) => m.message.includes('re-print batch #4')
    );
    expect(leakedNote).toBeUndefined();
  });

  it('allows support staff to reply to participant and updates status to WAITING_FOR_PARTICIPANT', async () => {
    const res = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/helpdesk/tickets/${createdTicketId}/messages`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        message: 'We have updated your records and your replacement badge is ready at Desk 2.',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.message.ticketStatus).toBe('WAITING_FOR_PARTICIPANT');

    // Participant sees support reply
    const participantDetailRes = await request(app())
      .get(`/api/v1/conferences/${editionId}/helpdesk/tickets/${createdTicketId}`)
      .set('Authorization', `Bearer ${participant1Token}`);

    const reply = participantDetailRes.body.data.ticket.messages.find(
      (m: any) => m.isSupport === true
    );
    expect(reply).toBeDefined();
    expect(reply.message).toContain('replacement badge is ready');
  });

  it('allows participant to reply when waiting for response, updating status back to IN_PROGRESS', async () => {
    const res = await request(app())
      .post(`/api/v1/conferences/${editionId}/helpdesk/tickets/${createdTicketId}/messages`)
      .set('Authorization', `Bearer ${participant1Token}`)
      .send({ message: 'Thank you! I will pick it up at lunch.' });

    expect(res.status).toBe(201);
    expect(res.body.data.message.ticketStatus).toBe('IN_PROGRESS');
  });

  it('allows support staff to resolve ticket', async () => {
    const res = await request(app())
      .patch(`/api/v1/admin/conferences/${editionId}/helpdesk/tickets/${createdTicketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'RESOLVED' });

    expect(res.status).toBe(200);
    expect(res.body.data.ticket.status).toBe('RESOLVED');
  });

  it('allows participant to reopen resolved ticket', async () => {
    const res = await request(app())
      .post(`/api/v1/conferences/${editionId}/helpdesk/tickets/${createdTicketId}/reopen`)
      .set('Authorization', `Bearer ${participant1Token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.ticket.status).toBe('REOPENED');
  });

  it('allows participant to close their ticket', async () => {
    const res = await request(app())
      .post(`/api/v1/conferences/${editionId}/helpdesk/tickets/${createdTicketId}/close`)
      .set('Authorization', `Bearer ${participant1Token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.ticket.status).toBe('CLOSED');
  });

  it('rejects participant reply to a closed ticket', async () => {
    const res = await request(app())
      .post(`/api/v1/conferences/${editionId}/helpdesk/tickets/${createdTicketId}/messages`)
      .set('Authorization', `Bearer ${participant1Token}`)
      .send({ message: 'Trying to reply to a closed ticket' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('TICKET_CLOSED');
  });

  // -------------------------------------------------------------------------
  // 4. Cross-Tenant and Cross-Participant Isolation
  // -------------------------------------------------------------------------

  it('isolates tickets between participants: Participant B cannot view Participant A ticket', async () => {
    const res = await request(app())
      .get(`/api/v1/conferences/${editionId}/helpdesk/tickets/${createdTicketId}`)
      .set('Authorization', `Bearer ${participant2Token}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('TICKET_NOT_FOUND');
  });

  it('isolates tickets between conference editions: cannot access ticket via Edition 2 route', async () => {
    const res = await request(app())
      .get(`/api/v1/conferences/${editionId2}/helpdesk/tickets/${createdTicketId}`)
      .set('Authorization', `Bearer ${participant1Token}`);

    expect(res.status).toBe(403);
  });
});
