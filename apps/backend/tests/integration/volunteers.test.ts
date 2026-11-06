import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { seedPlatformData } from '../../prisma/seed.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Volunteer integration tests require conference_platform_test.');
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const suffix = randomUUID();
let editionId = '';
let otherEditionId = '';
let adminToken = '';
let participantToken = '';
let volunteerToken = '';
let volunteerMembershipId = '';
let secondVolunteerToken = '';
let secondVolunteerMembershipId = '';
let otherEditionToken = '';

const ownedUserIds: string[] = [];
const ownedMembershipIds: string[] = [];

const app = () => createApp({ isReady: async () => true }, { client: db });

async function actor(roleCode: 'ADMINISTRATOR' | 'PARTICIPANT' | 'VOLUNTEER', scopeEditionId = editionId) {
  const identity = randomUUID();
  const email = `${roleCode.toLowerCase()}-${identity}@volunteer.invalid`;
  const user = await db.user.create({
    data: { email, normalizedEmail: email, name: `${roleCode} User`, status: 'ACTIVE', emailVerifiedAt: new Date() },
  });
  const membership = await db.conferenceMembership.create({
    data: {
      userId: user.id,
      conferenceEditionId: scopeEditionId,
      registrationId: `VOL-${roleCode}-${identity.slice(0, 8)}`,
      status: 'ACTIVE',
    },
  });
  const role = await db.conferenceRole.findUniqueOrThrow({
    where: { conferenceEditionId_code: { conferenceEditionId: scopeEditionId, code: roleCode } },
  });
  await db.membershipRole.create({
    data: { membershipId: membership.id, conferenceRoleId: role.id, conferenceEditionId: scopeEditionId },
  });
  ownedUserIds.push(user.id);
  ownedMembershipIds.push(membership.id);
  const session = await new SessionService(db).createSession(user.id);
  return {
    membershipId: membership.id,
    token: await accessTokenService.sign({ userId: user.id, sessionId: session.sessionId }),
  };
}

beforeAll(async () => {
  await db.$connect();
  editionId = (await seedPlatformData(db)).editionId;
  const mainEdition = await db.conferenceEdition.findUniqueOrThrow({
    where: { id: editionId },
    select: { organizationId: true, conferenceSeriesId: true, year: true, timezone: true },
  });

  const otherEdition = await db.conferenceEdition.create({
    data: {
      organizationId: mainEdition.organizationId,
      conferenceSeriesId: mainEdition.conferenceSeriesId,
      name: `Other Volunteer edition ${suffix}`,
      editionCode: `VOL-${suffix.slice(0, 8)}`,
      year: mainEdition.year + 1,
      startDate: new Date('2028-01-12T00:00:00.000Z'),
      endDate: new Date('2028-01-14T00:00:00.000Z'),
      timezone: mainEdition.timezone,
      status: 'DRAFT',
    },
  });
  otherEditionId = otherEdition.id;

  const adminRoleOther = await db.conferenceRole.create({
    data: { conferenceEditionId: otherEditionId, code: 'ADMINISTRATOR', name: 'Admin Other' },
  });
  const volunteerManagePerm = await db.permission.findUniqueOrThrow({ where: { code: 'volunteer.manage' } });
  await db.rolePermission.create({
    data: { conferenceEditionId: otherEditionId, conferenceRoleId: adminRoleOther.id, permissionId: volunteerManagePerm.id },
  });

  const admin = await actor('ADMINISTRATOR');
  adminToken = admin.token;

  const participant = await actor('PARTICIPANT');
  participantToken = participant.token;

  const volunteer = await actor('VOLUNTEER');
  volunteerToken = volunteer.token;
  volunteerMembershipId = volunteer.membershipId;

  const secondVolunteer = await actor('VOLUNTEER');
  secondVolunteerToken = secondVolunteer.token;
  secondVolunteerMembershipId = secondVolunteer.membershipId;

  const otherActor = await actor('ADMINISTRATOR', otherEditionId);
  otherEditionToken = otherActor.token;
});

afterAll(async () => {
  await db.volunteerShiftAttendance.deleteMany({ where: { conferenceEditionId: editionId } });
  await db.volunteerShiftAssignment.deleteMany({ where: { conferenceEditionId: editionId } });
  await db.volunteerShift.deleteMany({ where: { conferenceEditionId: editionId } });
  await db.volunteerDuty.deleteMany({ where: { conferenceEditionId: editionId } });
  await db.volunteerTeamMember.deleteMany({ where: { conferenceEditionId: editionId } });
  await db.volunteerTeam.deleteMany({ where: { conferenceEditionId: editionId } });
  await db.volunteerProfile.deleteMany({ where: { conferenceEditionId: editionId } });
  await db.auditLog.deleteMany({ where: { conferenceEditionId: editionId, entityType: { startsWith: 'Volunteer' } } });

  for (const mid of ownedMembershipIds) {
    await db.membershipRole.deleteMany({ where: { membershipId: mid } });
    await db.conferenceMembership.deleteMany({ where: { id: mid } });
  }
  await db.rolePermission.deleteMany({ where: { conferenceRole: { code: { startsWith: 'COORD_' } } } });
  await db.rolePermission.deleteMany({ where: { conferenceRole: { code: { startsWith: 'READER_' } } } });
  await db.conferenceRole.deleteMany({ where: { code: { startsWith: 'COORD_' } } });
  await db.conferenceRole.deleteMany({ where: { code: { startsWith: 'READER_' } } });
  for (const uid of ownedUserIds) {
    await db.userSession.deleteMany({ where: { userId: uid } });
    await db.user.deleteMany({ where: { id: uid } });
  }

  await db.rolePermission.deleteMany({ where: { conferenceEditionId: otherEditionId } });
  await db.conferenceRole.deleteMany({ where: { conferenceEditionId: otherEditionId } });
  await db.conferenceEdition.deleteMany({ where: { id: otherEditionId } });

  await db.$disconnect();
});

describe('Volunteer & Operations Management Integration', () => {
  let volunteerProfileId = '';
  let secondVolunteerProfileId = '';
  let teamId = '';
  let dutyId = '';
  let shiftId1 = '';
  let shiftId2 = '';
  let adjacentShiftId = '';
  let assignmentId1 = '';

  it('assigns active conference member as volunteer and manages profile lifecycle', async () => {
    // 1. List eligible members
    const eligibleRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/volunteers/eligible-members`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(eligibleRes.status).toBe(200);
    expect(eligibleRes.body.data.items.length).toBeGreaterThan(0);

    // 2. Create volunteer profile
    const createRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/volunteers/profiles`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        membershipId: volunteerMembershipId,
        status: 'ACTIVE',
        skills: ['Registration', 'First Aid', 'Customer Service'],
        languages: ['English', 'Hindi'],
        preferredDutyAreas: ['Registration Desk', 'Help Desk'],
        availabilityNotes: 'Available all days morning to evening',
        emergencyContactName: 'Dr. Jane Doe',
        emergencyContactPhone: '+919876543210',
        adminNotes: 'Experienced previous edition volunteer coordinator',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.id).toBeDefined();
    expect(createRes.body.data.status).toBe('ACTIVE');
    volunteerProfileId = createRes.body.data.id;

    // Create 2nd volunteer profile
    const create2Res = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/volunteers/profiles`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        membershipId: secondVolunteerMembershipId,
        status: 'ACTIVE',
        skills: ['AV Technical Support', 'Audio Routing'],
      });
    expect(create2Res.status).toBe(201);
    secondVolunteerProfileId = create2Res.body.data.id;

    // 3. Reject duplicate volunteer profile creation
    const dupRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/volunteers/profiles`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ membershipId: volunteerMembershipId });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('VOLUNTEER_PROFILE_EXISTS');

    // 4. Update profile
    const updateRes = await request(app())
      .patch(`/api/v1/admin/conferences/${editionId}/volunteers/profiles/${volunteerProfileId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        languages: ['English', 'Hindi', 'French'],
        availabilityNotes: 'Available mornings preferred',
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.languages).toContain('French');

    // 5. Admin retrieves profile: sees emergency contact and admin notes
    const adminGet = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/volunteers/profiles/${volunteerProfileId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminGet.status).toBe(200);
    expect(adminGet.body.data.emergencyContactName).toBe('Dr. Jane Doe');
    expect(adminGet.body.data.adminNotes).toBe('Experienced previous edition volunteer coordinator');

    // 6. Directory listing
    const dirRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/volunteers/directory?q=Registration`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dirRes.status).toBe(200);
    expect(dirRes.body.data.items.length).toBeGreaterThan(0);
  });

  it('manages volunteer teams, departments and member allocations', async () => {
    // 1. Create team
    const teamRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/volunteers/teams`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Registration & Help Desk ${suffix}`,
        code: `REG-TEAM-${suffix.slice(0, 6)}`,
        description: 'Handles participant check-in, badges, and general questions',
        coordinatorMembershipId: volunteerMembershipId,
        isActive: true,
      });
    expect(teamRes.status).toBe(201);
    teamId = teamRes.body.data.id;

    // 2. Prevent duplicate team code
    const dupCodeRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/volunteers/teams`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Different Name ${suffix}`,
        code: `REG-TEAM-${suffix.slice(0, 6)}`,
      });
    expect(dupCodeRes.status).toBe(409);
    expect(dupCodeRes.body.error.code).toBe('TEAM_CODE_ALREADY_EXISTS');

    // 3. Add volunteer to team
    const addMemberRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/volunteers/teams/${teamId}/members`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        volunteerProfileId,
        role: 'LEAD',
        notes: 'Team Lead for Registration',
      });
    expect(addMemberRes.status).toBe(201);
    expect(addMemberRes.body.data.role).toBe('LEAD');

    // 4. List teams
    const listRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/volunteers/teams`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items.some((t: { id: string }) => t.id === teamId)).toBe(true);

    // 5. Update team
    const updateTeamRes = await request(app())
      .patch(`/api/v1/admin/conferences/${editionId}/volunteers/teams/${teamId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ description: 'Updated operational description' });
    expect(updateTeamRes.status).toBe(200);
  });

  it('manages duty definitions with required counts, skills and priority', async () => {
    // 1. Create duty
    const dutyRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/volunteers/duties`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Badge Printing & Desk ${suffix}`,
        code: `DUTY-BADGE-${suffix.slice(0, 6)}`,
        description: 'Verify registration and issue printed conference badge',
        teamId,
        requiredSkills: ['Registration', 'Customer Service'],
        requiredVolunteerCount: 1,
        priority: 'HIGH',
        isActive: true,
      });
    expect(dutyRes.status).toBe(201);
    dutyId = dutyRes.body.data.id;
    expect(dutyRes.body.data.priority).toBe('HIGH');

    // 2. Reject duplicate code
    const dupDuty = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/volunteers/duties`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Duplicate Duty ${suffix}`,
        code: `DUTY-BADGE-${suffix.slice(0, 6)}`,
      });
    expect(dupDuty.status).toBe(409);
    expect(dupDuty.body.error.code).toBe('DUTY_CODE_ALREADY_EXISTS');

    // 3. List duties
    const listDutiesRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/volunteers/duties`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listDutiesRes.status).toBe(200);
    expect(listDutiesRes.body.data.items.some((d: { id: string }) => d.id === dutyId)).toBe(true);
  });

  it('schedules shifts, enforces overlap conflict detection and capacity limits', async () => {
    // Shift 1: 09:00 - 12:00
    const shift1Res = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        dutyId,
        startTime: '2027-01-12T09:00:00.000Z',
        endTime: '2027-01-12T12:00:00.000Z',
        timezone: 'Asia/Kolkata',
        requiredVolunteerCount: 1,
        status: 'SCHEDULED',
        locationDetails: 'Foyer Registration Area',
      });
    expect(shift1Res.status).toBe(201);
    shiftId1 = shift1Res.body.data.id;

    // Shift 2: 10:00 - 13:00 (overlaps with Shift 1!)
    const shift2Res = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        dutyId,
        startTime: '2027-01-12T10:00:00.000Z',
        endTime: '2027-01-12T13:00:00.000Z',
        timezone: 'Asia/Kolkata',
        requiredVolunteerCount: 2,
        status: 'SCHEDULED',
      });
    expect(shift2Res.status).toBe(201);
    shiftId2 = shift2Res.body.data.id;

    // Adjacent Shift: 12:00 - 15:00 (starts exactly when Shift 1 ends!)
    const adjacentRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        dutyId,
        startTime: '2027-01-12T12:00:00.000Z',
        endTime: '2027-01-12T15:00:00.000Z',
        timezone: 'Asia/Kolkata',
        requiredVolunteerCount: 2,
        status: 'SCHEDULED',
      });
    expect(adjacentRes.status).toBe(201);
    adjacentShiftId = adjacentRes.body.data.id;

    // 1. Assign Volunteer 1 to Shift 1 (09:00 - 12:00)
    const assign1Res = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${shiftId1}/assignments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ volunteerProfileId });
    expect(assign1Res.status).toBe(201);
    assignmentId1 = assign1Res.body.data.id;

    // 2. Overlap Conflict Detection:
    // Attempt to assign Volunteer 1 to Shift 2 (10:00 - 13:00) -> MUST FAIL with 409 VOLUNTEER_SCHEDULE_CONFLICT
    const conflictRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${shiftId2}/assignments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ volunteerProfileId });
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.error.code).toBe('VOLUNTEER_SCHEDULE_CONFLICT');

    // 3. Adjacent Shift Check:
    // Assigning Volunteer 1 to Adjacent Shift (12:00 - 15:00) -> MUST SUCCEED (start_B = 12:00 is not < end_A = 12:00)
    const adjacentAssignRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${adjacentShiftId}/assignments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ volunteerProfileId });
    expect(adjacentAssignRes.status).toBe(201);

    // 4. Capacity Enforcement:
    // Shift 1 has requiredVolunteerCount = 1, already has 1 volunteer.
    // Attempting to assign Volunteer 2 without override -> MUST FAIL with 409 SHIFT_CAPACITY_EXCEEDED
    const capRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${shiftId1}/assignments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ volunteerProfileId: secondVolunteerProfileId, overrideCapacity: false });
    expect(capRes.status).toBe(409);
    expect(capRes.body.error.code).toBe('SHIFT_CAPACITY_EXCEEDED');

    // 5. Authorized Capacity Override:
    // Missing overrideReason when overrideCapacity: true -> 400 VALIDATION_ERROR
    const noReasonRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${shiftId1}/assignments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ volunteerProfileId: secondVolunteerProfileId, overrideCapacity: true });
    expect(noReasonRes.status).toBe(400);

    // Assigning with overrideCapacity: true and valid overrideReason -> SUCCEEDS
    const overrideRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${shiftId1}/assignments`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        volunteerProfileId: secondVolunteerProfileId,
        overrideCapacity: true,
        overrideReason: 'Surge registration crowd expected',
      });
    expect(overrideRes.status).toBe(201);
    expect(overrideRes.body.data.isCapacityOverride).toBe(true);
  });

  it('supports volunteer self-service schedule, confirmation and decline', async () => {
    // 1. Volunteer queries self-service schedule
    const selfRes = await request(app())
      .get(`/api/v1/conferences/${editionId}/me/volunteer`)
      .set('Authorization', `Bearer ${volunteerToken}`);
    expect(selfRes.status).toBe(200);
    expect(selfRes.body.data.isVolunteer).toBe(true);
    expect(selfRes.body.data.assignments.length).toBeGreaterThanOrEqual(1);

    // 2. Volunteer confirms Shift 1 assignment
    const confirmRes = await request(app())
      .post(`/api/v1/conferences/${editionId}/me/volunteer/assignments/${assignmentId1}/respond`)
      .set('Authorization', `Bearer ${volunteerToken}`)
      .send({ status: 'CONFIRMED' });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.status).toBe('CONFIRMED');
    expect(confirmRes.body.data.confirmedAt).toBeDefined();

    // 3. Second volunteer cannot respond to Volunteer 1's assignment (403 Forbidden)
    const unauthorizedRespond = await request(app())
      .post(`/api/v1/conferences/${editionId}/me/volunteer/assignments/${assignmentId1}/respond`)
      .set('Authorization', `Bearer ${secondVolunteerToken}`)
      .send({ status: 'DECLINED', reason: 'I am not this volunteer' });
    expect(unauthorizedRespond.status).toBe(403);
  });

  it('tracks shift check-in, check-out and manual attendance corrections', async () => {
    // 1. Check in volunteer for shift
    const checkInRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${shiftId1}/assignments/${assignmentId1}/check-in`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ checkInMethod: 'MANUAL', notes: 'Checked in on time' });
    expect(checkInRes.status).toBe(200);
    expect(checkInRes.body.data.status).toBe('PRESENT');
    expect(checkInRes.body.data.checkInTime).toBeDefined();
    const attendanceId = checkInRes.body.data.id;

    // 2. Check out volunteer
    const checkOutRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${shiftId1}/assignments/${assignmentId1}/check-out`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(checkOutRes.status).toBe(200);
    expect(checkOutRes.body.data.checkOutTime).toBeDefined();

    // 3. Manual attendance correction (e.g. marked LATE with correction reason)
    const correctRes = await request(app())
      .patch(`/api/v1/admin/conferences/${editionId}/volunteers/attendances/${attendanceId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'LATE',
        correctionReason: 'Arrived 15 minutes after shift start due to traffic',
      });
    expect(correctRes.status).toBe(200);
    expect(correctRes.body.data.status).toBe('LATE');
    expect(correctRes.body.data.correctionReason).toContain('Arrived 15 minutes');

    // 4. List shift attendances
    const listAttRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${shiftId1}/attendances`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listAttRes.status).toBe(200);
    expect(listAttRes.body.data.length).toBeGreaterThan(0);
  });

  it('delivers live operational metrics and reporting data', async () => {
    // 1. Dashboard metrics
    const dashRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/volunteers/dashboard`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.totalVolunteers).toBeGreaterThanOrEqual(2);
    expect(dashRes.body.data.activeVolunteers).toBeGreaterThanOrEqual(2);
    expect(dashRes.body.data.teamDistribution.length).toBeGreaterThan(0);
    expect(dashRes.body.data.attendanceStats).toBeDefined();

    // 2. Reports endpoint
    const reportRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/volunteers/reports`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.data.rows.length).toBeGreaterThan(0);
    expect(reportRes.body.data.rows[0].dutyName).toBeDefined();
    expect(reportRes.body.data.rows[0].volunteerName).toBeDefined();
  });

  it('enforces RBAC and multi-tenant conference isolation', async () => {
    // Participant cannot access volunteer admin endpoints
    const forbiddenRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/volunteers/dashboard`)
      .set('Authorization', `Bearer ${participantToken}`);
    expect(forbiddenRes.status).toBe(403);

    // Cross-conference isolation: admin of other edition cannot access this edition's volunteers
    const crossRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/volunteers/dashboard`)
      .set('Authorization', `Bearer ${otherEditionToken}`);
    expect(crossRes.status).toBe(403);
  });

  describe('Step 8.13.1 — Volunteer Assignment Security and Concurrency Review', () => {
    async function createTestVolunteer(label: string) {
      const act = await actor('VOLUNTEER');
      const createProfRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/profiles`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          membershipId: act.membershipId,
          status: 'ACTIVE',
          skills: ['Logistics', 'Crowd Control', `Skill-${label}`],
          emergencyContactName: `Emergency Contact for ${label}`,
          emergencyContactPhone: '+1-555-0199',
          adminNotes: `Confidential operational vetting notes for ${label}`,
        });
      expect(createProfRes.status).toBe(201);
      return {
        ...act,
        profileId: createProfRes.body.data.id as string,
      };
    }

    it('serializes concurrent shift assignments for the same volunteer and prevents overlapping double-bookings', async () => {
      const vol = await createTestVolunteer('Concurrency-Overlap');

      // Create two overlapping shifts under dutyId
      const shiftARes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          dutyId,
          startTime: '2027-01-13T10:00:00.000Z',
          endTime: '2027-01-13T13:00:00.000Z',
          timezone: 'Asia/Kolkata',
          requiredVolunteerCount: 5,
        });
      expect(shiftARes.status).toBe(201);
      const shiftAId = shiftARes.body.data.id;

      const shiftBRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          dutyId,
          startTime: '2027-01-13T11:00:00.000Z', // Overlaps 11:00 - 13:00 with Shift A
          endTime: '2027-01-13T14:00:00.000Z',
          timezone: 'Asia/Kolkata',
          requiredVolunteerCount: 5,
        });
      expect(shiftBRes.status).toBe(201);
      const shiftBId = shiftBRes.body.data.id;

      // Concurrently submit two assignments for the same volunteer to both overlapping shifts
      const [res1, res2] = await Promise.all([
        request(app())
          .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${shiftAId}/assignments`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ volunteerProfileId: vol.profileId }),
        request(app())
          .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${shiftBId}/assignments`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ volunteerProfileId: vol.profileId }),
      ]);

      const statuses = [res1.status, res2.status].sort();
      // Exactly one must succeed (201) and the other must be rejected due to schedule conflict (409)
      expect(statuses).toEqual([201, 409]);

      const conflictRes = res1.status === 409 ? res1 : res2;
      expect(conflictRes.body.error.code).toBe('VOLUNTEER_SCHEDULE_CONFLICT');

      // Verify at database level: only 1 assignment exists
      const assignmentsInDb = await db.volunteerShiftAssignment.findMany({
        where: {
          volunteerProfileId: vol.profileId,
          shiftId: { in: [shiftAId, shiftBId] },
          status: { in: ['ASSIGNED', 'CONFIRMED'] },
        },
      });
      expect(assignmentsInDb.length).toBe(1);
    });

    it('permits adjacent shifts and detects midnight-crossing shift overlaps', async () => {
      const vol = await createTestVolunteer('Midnight-Adjacent');

      // Shift crossing midnight: 22:00 to 02:00 next day
      const nightShiftRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          dutyId,
          startTime: '2027-01-13T22:00:00.000Z',
          endTime: '2027-01-14T02:00:00.000Z',
          timezone: 'Asia/Kolkata',
          requiredVolunteerCount: 3,
        });
      expect(nightShiftRes.status).toBe(201);
      const nightShiftId = nightShiftRes.body.data.id;

      // Assign to night shift (succeeds)
      const assignNightRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${nightShiftId}/assignments`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ volunteerProfileId: vol.profileId });
      expect(assignNightRes.status).toBe(201);

      // Overlapping early morning shift crossing midnight boundary: 01:00 to 05:00 next day (overlaps 01:00 - 02:00)
      const overlapMorningRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          dutyId,
          startTime: '2027-01-14T01:00:00.000Z',
          endTime: '2027-01-14T05:00:00.000Z',
          timezone: 'Asia/Kolkata',
          requiredVolunteerCount: 3,
        });
      expect(overlapMorningRes.status).toBe(201);
      const overlapMorningId = overlapMorningRes.body.data.id;

      // Attempt to assign (must fail with conflict)
      const failOverlapRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${overlapMorningId}/assignments`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ volunteerProfileId: vol.profileId });
      expect(failOverlapRes.status).toBe(409);
      expect(failOverlapRes.body.error.code).toBe('VOLUNTEER_SCHEDULE_CONFLICT');

      // Adjacent shift: 02:00 to 06:00 next day (starts exactly when night shift ends)
      const adjacentMorningRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          dutyId,
          startTime: '2027-01-14T02:00:00.000Z',
          endTime: '2027-01-14T06:00:00.000Z',
          timezone: 'Asia/Kolkata',
          requiredVolunteerCount: 3,
        });
      expect(adjacentMorningRes.status).toBe(201);
      const adjacentMorningId = adjacentMorningRes.body.data.id;

      // Attempt to assign to adjacent shift (must succeed without conflict)
      const succeedAdjacentRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${adjacentMorningId}/assignments`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ volunteerProfileId: vol.profileId });
      expect(succeedAdjacentRes.status).toBe(201);
    });

    it('allows assignment to overlapping window once previous assignment is cancelled or declined', async () => {
      const vol = await createTestVolunteer('Cancel-Reassign');

      // Shift 1: 15:00 - 18:00
      const shift1Res = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          dutyId,
          startTime: '2027-01-14T15:00:00.000Z',
          endTime: '2027-01-14T18:00:00.000Z',
          timezone: 'Asia/Kolkata',
          requiredVolunteerCount: 2,
        });
      expect(shift1Res.status).toBe(201);
      const shift1Id = shift1Res.body.data.id;

      // Assign vol to Shift 1
      const assign1Res = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${shift1Id}/assignments`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ volunteerProfileId: vol.profileId });
      expect(assign1Res.status).toBe(201);
      const assignment1Id = assign1Res.body.data.id;

      // Shift 2: 16:00 - 19:00 (overlaps Shift 1)
      const shift2Res = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          dutyId,
          startTime: '2027-01-14T16:00:00.000Z',
          endTime: '2027-01-14T19:00:00.000Z',
          timezone: 'Asia/Kolkata',
          requiredVolunteerCount: 2,
        });
      expect(shift2Res.status).toBe(201);
      const shift2Id = shift2Res.body.data.id;

      // Shift 2 assignment fails while Shift 1 is active
      const attemptBeforeCancel = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${shift2Id}/assignments`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ volunteerProfileId: vol.profileId });
      expect(attemptBeforeCancel.status).toBe(409);

      // Cancel Shift 1 assignment
      const cancelRes = await request(app())
        .delete(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${shift1Id}/assignments/${assignment1Id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(cancelRes.status).toBe(200);

      // Now assignment to Shift 2 succeeds because previous assignment is CANCELLED
      const assign2Res = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${shift2Id}/assignments`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ volunteerProfileId: vol.profileId });
      expect(assign2Res.status).toBe(201);
    });

    it('serializes concurrent capacity allocations and prevents over-allocation past requiredVolunteerCount', async () => {
      const volA = await createTestVolunteer('Capacity-A');
      const volB = await createTestVolunteer('Capacity-B');

      // Create shift with capacity exactly 1
      const singleSlotShiftRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          dutyId,
          startTime: '2027-01-14T08:00:00.000Z',
          endTime: '2027-01-14T10:00:00.000Z',
          timezone: 'Asia/Kolkata',
          requiredVolunteerCount: 1, // Only 1 spot!
        });
      expect(singleSlotShiftRes.status).toBe(201);
      const singleSlotShiftId = singleSlotShiftRes.body.data.id;

      // Concurrently assign volA and volB to the single available slot
      const [resA, resB] = await Promise.all([
        request(app())
          .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${singleSlotShiftId}/assignments`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ volunteerProfileId: volA.profileId }),
        request(app())
          .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${singleSlotShiftId}/assignments`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ volunteerProfileId: volB.profileId }),
      ]);

      const statuses = [resA.status, resB.status].sort();
      // Exactly one must succeed (201) and one must be rejected (409 SHIFT_CAPACITY_EXCEEDED)
      expect(statuses).toEqual([201, 409]);

      const rejectedRes = resA.status === 409 ? resA : resB;
      expect(rejectedRes.body.error.code).toBe('SHIFT_CAPACITY_EXCEEDED');

      // Verify at database level: exactly 1 active assignment
      const activeCount = await db.volunteerShiftAssignment.count({
        where: {
          shiftId: singleSlotShiftId,
          status: { in: ['ASSIGNED', 'CONFIRMED'] },
        },
      });
      expect(activeCount).toBe(1);
    });

    it('requires volunteer.manage for capacity overrides and records comprehensive audit trail', async () => {
      const volA = await createTestVolunteer('Override-A');
      const volB = await createTestVolunteer('Override-B');

      // Create shift with capacity 1
      const capShiftRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          dutyId,
          startTime: '2027-01-14T10:30:00.000Z',
          endTime: '2027-01-14T12:30:00.000Z',
          timezone: 'Asia/Kolkata',
          requiredVolunteerCount: 1,
        });
      expect(capShiftRes.status).toBe(201);
      const capShiftId = capShiftRes.body.data.id;

      // Fill the shift to capacity
      const firstAssign = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${capShiftId}/assignments`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ volunteerProfileId: volA.profileId });
      expect(firstAssign.status).toBe(201);

      // Create an assignment coordinator who has volunteer.assignment.manage but NOT volunteer.manage
      const coordIdentity = randomUUID();
      const coordEmail = `coord-${coordIdentity}@volunteer.invalid`;
      const coordUser = await db.user.create({
        data: { email: coordEmail, normalizedEmail: coordEmail, name: 'Coordinator User', status: 'ACTIVE', emailVerifiedAt: new Date() },
      });
      const coordMembership = await db.conferenceMembership.create({
        data: { userId: coordUser.id, conferenceEditionId: editionId, registrationId: `COORD-${coordIdentity.slice(0, 6)}`, status: 'ACTIVE' },
      });
      const coordRole = await db.conferenceRole.create({
        data: { conferenceEditionId: editionId, code: `COORD_${coordIdentity.slice(0, 8).toUpperCase().replace(/-/g, '_')}`, name: 'Shift Coordinator', isSystemRole: false },
      });
      const assignManagePerm = await db.permission.findUniqueOrThrow({ where: { code: 'volunteer.assignment.manage' } });
      await db.rolePermission.create({
        data: { conferenceEditionId: editionId, conferenceRoleId: coordRole.id, permissionId: assignManagePerm.id },
      });
      await db.membershipRole.create({
        data: { conferenceEditionId: editionId, conferenceRoleId: coordRole.id, membershipId: coordMembership.id },
      });
      ownedUserIds.push(coordUser.id);
      ownedMembershipIds.push(coordMembership.id);
      const coordSession = await new SessionService(db).createSession(coordUser.id);
      const coordToken = await accessTokenService.sign({ userId: coordUser.id, sessionId: coordSession.sessionId });

      // Coordinator attempts capacity override -> 403 FORBIDDEN (requires volunteer.manage)
      const coordOverrideRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${capShiftId}/assignments`)
        .set('Authorization', `Bearer ${coordToken}`)
        .send({
          volunteerProfileId: volB.profileId,
          overrideCapacity: true,
          overrideReason: 'Coordinator surge request',
        });
      expect(coordOverrideRes.status).toBe(403);

      // Administrator (with volunteer.manage) attempts capacity override -> 201 CREATED
      const adminOverrideRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${capShiftId}/assignments`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          volunteerProfileId: volB.profileId,
          overrideCapacity: true,
          overrideReason: 'VIP keynote security escort surge',
        });
      expect(adminOverrideRes.status).toBe(201);
      const overrideAssignmentId = adminOverrideRes.body.data.id;

      // Verify audit trail captures override parameters
      const auditLog = await db.auditLog.findFirst({
        where: {
          conferenceEditionId: editionId,
          entityId: overrideAssignmentId,
          action: 'volunteer.assignment.created',
        },
      });
      expect(auditLog).toBeDefined();
      const meta = auditLog!.metadata as any;
      expect(meta.isCapacityOverride).toBe(true);
      expect(meta.overrideReason).toBe('VIP keynote security escort surge');
      expect(meta.configuredCapacity).toBe(1);
      expect(meta.resultingStaffingCount).toBe(2);
      expect(meta.operatorMembershipId).toBeDefined();
    });

    it('enforces volunteer isolation: self-service access only, no unrestricted rosters, and tamper-proof responses', async () => {
      const vol1 = await createTestVolunteer('Self-1');
      const vol2 = await createTestVolunteer('Self-2');

      // Create shift and assign to vol2
      const shiftRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          dutyId,
          startTime: '2027-01-14T13:00:00.000Z',
          endTime: '2027-01-14T15:00:00.000Z',
          timezone: 'Asia/Kolkata',
          requiredVolunteerCount: 2,
        });
      expect(shiftRes.status).toBe(201);
      const sId = shiftRes.body.data.id;

      const assign2Res = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${sId}/assignments`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ volunteerProfileId: vol2.profileId });
      expect(assign2Res.status).toBe(201);
      const assign2Id = assign2Res.body.data.id;

      // 1. Volunteer 1 cannot access volunteer directory
      const dirRes = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/volunteers/directory`)
        .set('Authorization', `Bearer ${vol1.token}`);
      expect(dirRes.status).toBe(403);

      // 2. Volunteer 1 cannot access administrative shift listings
      const shiftsRes = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/volunteers/shifts`)
        .set('Authorization', `Bearer ${vol1.token}`);
      expect(shiftsRes.status).toBe(403);

      // 3. Volunteer 1 cannot access administrative teams
      const teamsRes = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/volunteers/teams`)
        .set('Authorization', `Bearer ${vol1.token}`);
      expect(teamsRes.status).toBe(403);

      // 4. Volunteer 1 can access only their own self-service information
      const selfRes = await request(app())
        .get(`/api/v1/conferences/${editionId}/me/volunteer`)
        .set('Authorization', `Bearer ${vol1.token}`);
      expect(selfRes.status).toBe(200);
      expect(selfRes.body.data.isVolunteer).toBe(true);
      expect(selfRes.body.data.profile.id).toBe(vol1.profileId);
      // Emergency contact and admin notes are omitted from self-service
      expect(selfRes.body.data.profile.emergencyContactName).toBeUndefined();
      expect(selfRes.body.data.profile.adminNotes).toBeUndefined();

      // 5. Volunteer 1 cannot confirm or decline Volunteer 2's assignment
      const tamperRes = await request(app())
        .post(`/api/v1/conferences/${editionId}/me/volunteer/assignments/${assign2Id}/respond`)
        .set('Authorization', `Bearer ${vol1.token}`)
        .send({ status: 'DECLINED', reason: 'Malicious cancellation attempt' });
      expect(tamperRes.status).toBe(403);
      expect(tamperRes.body.error.code).toBe('FORBIDDEN');

      // 6. Volunteer 2 can confirm their own assignment
      const validRespondRes = await request(app())
        .post(`/api/v1/conferences/${editionId}/me/volunteer/assignments/${assign2Id}/respond`)
        .set('Authorization', `Bearer ${vol2.token}`)
        .send({ status: 'CONFIRMED' });
      expect(validRespondRes.status).toBe(200);
      expect(validRespondRes.body.data.status).toBe('CONFIRMED');
    });

    it('masks sensitive emergency contacts and admin notes from callers lacking volunteer.manage', async () => {
      const vol = await createTestVolunteer('Sensitive-Masking');

      // Create an auditor role with volunteer.read (and report.read) but NOT volunteer.manage
      const readerIdentity = randomUUID();
      const readerEmail = `reader-${readerIdentity}@volunteer.invalid`;
      const readerUser = await db.user.create({
        data: { email: readerEmail, normalizedEmail: readerEmail, name: 'Reader User', status: 'ACTIVE', emailVerifiedAt: new Date() },
      });
      const readerMembership = await db.conferenceMembership.create({
        data: { userId: readerUser.id, conferenceEditionId: editionId, registrationId: `READ-${readerIdentity.slice(0, 6)}`, status: 'ACTIVE' },
      });
      const readerRole = await db.conferenceRole.create({
        data: { conferenceEditionId: editionId, code: `READER_${readerIdentity.slice(0, 8).toUpperCase().replace(/-/g, '_')}`, name: 'Volunteer Reader', isSystemRole: false },
      });
      const readPerm = await db.permission.findUniqueOrThrow({ where: { code: 'volunteer.read' } });
      await db.rolePermission.create({
        data: { conferenceEditionId: editionId, conferenceRoleId: readerRole.id, permissionId: readPerm.id },
      });
      await db.membershipRole.create({
        data: { conferenceEditionId: editionId, conferenceRoleId: readerRole.id, membershipId: readerMembership.id },
      });
      ownedUserIds.push(readerUser.id);
      ownedMembershipIds.push(readerMembership.id);
      const readerSession = await new SessionService(db).createSession(readerUser.id);
      const readerToken = await accessTokenService.sign({ userId: readerUser.id, sessionId: readerSession.sessionId });

      // 1. Directory query: sensitive fields masked for volunteer.read
      const dirRes = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/volunteers/directory?q=Skill-Sensitive-Masking`)
        .set('Authorization', `Bearer ${readerToken}`);
      expect(dirRes.status).toBe(200);
      const targetVol = dirRes.body.data.items.find((i: { id: string }) => i.id === vol.profileId);
      expect(targetVol).toBeDefined();
      expect(targetVol.emergencyContactName).toBeUndefined();
      expect(targetVol.emergencyContactPhone).toBeUndefined();
      expect(targetVol.adminNotes).toBeUndefined();

      // 2. Directory query: unmasked for volunteer.manage
      const adminDirRes = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/volunteers/directory?q=Skill-Sensitive-Masking`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminDirRes.status).toBe(200);
      const adminTargetVol = adminDirRes.body.data.items.find((i: { id: string }) => i.id === vol.profileId);
      expect(adminTargetVol).toBeDefined();
      expect(adminTargetVol.emergencyContactName).toContain('Emergency Contact');
      expect(adminTargetVol.emergencyContactPhone).toBe('+1-555-0199');
      expect(adminTargetVol.adminNotes).toContain('Confidential operational vetting');

      // 3. Detail query: sensitive fields masked for reader
      const detailRes = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/volunteers/profiles/${vol.profileId}`)
        .set('Authorization', `Bearer ${readerToken}`);
      expect(detailRes.status).toBe(200);
      expect(detailRes.body.data.emergencyContactName).toBeUndefined();
      expect(detailRes.body.data.emergencyContactPhone).toBeUndefined();
      expect(detailRes.body.data.adminNotes).toBeUndefined();

      // 4. Detail query: unmasked for administrator
      const adminDetailRes = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/volunteers/profiles/${vol.profileId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminDetailRes.status).toBe(200);
      expect(adminDetailRes.body.data.emergencyContactName).toContain('Emergency Contact');
      expect(adminDetailRes.body.data.adminNotes).toContain('Confidential operational vetting');
    });

    it('enforces attendance integrity: prevents cancelled check-in, duplicate check-in/out, and requires correction reasons', async () => {
      const vol = await createTestVolunteer('Attendance-Integrity');

      // Create shift and assignment
      const shiftRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          dutyId,
          startTime: '2027-01-14T19:00:00.000Z',
          endTime: '2027-01-14T21:00:00.000Z',
          timezone: 'Asia/Kolkata',
          requiredVolunteerCount: 2,
        });
      expect(shiftRes.status).toBe(201);
      const sId = shiftRes.body.data.id;

      const assignRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${sId}/assignments`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ volunteerProfileId: vol.profileId });
      expect(assignRes.status).toBe(201);
      const assignId = assignRes.body.data.id;

      // 1. Initial Check-In succeeds
      const checkIn1 = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${sId}/assignments/${assignId}/check-in`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ checkInMethod: 'MANUAL', notes: 'First check-in' });
      expect(checkIn1.status).toBe(200);
      expect(checkIn1.body.data.status).toBe('PRESENT');
      const attendanceId = checkIn1.body.data.id;

      // 2. Duplicate Check-In fails with 409 ALREADY_CHECKED_IN
      const dupCheckIn = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${sId}/assignments/${assignId}/check-in`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ checkInMethod: 'MANUAL' });
      expect(dupCheckIn.status).toBe(409);
      expect(dupCheckIn.body.error.code).toBe('ALREADY_CHECKED_IN');

      // 3. Initial Check-Out succeeds
      const checkOut1 = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${sId}/assignments/${assignId}/check-out`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(checkOut1.status).toBe(200);
      expect(checkOut1.body.data.checkOutTime).toBeDefined();

      // 4. Duplicate Check-Out fails with 409 ALREADY_CHECKED_OUT
      const dupCheckOut = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${sId}/assignments/${assignId}/check-out`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(dupCheckOut.status).toBe(409);
      expect(dupCheckOut.body.error.code).toBe('ALREADY_CHECKED_OUT');

      // 5. Subsequent Check-In on already checked-out assignment fails with 409 ALREADY_CHECKED_OUT
      const postCheckoutCheckin = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${sId}/assignments/${assignId}/check-in`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ checkInMethod: 'MANUAL' });
      expect(postCheckoutCheckin.status).toBe(409);
      expect(postCheckoutCheckin.body.error.code).toBe('ALREADY_CHECKED_OUT');

      // 6. Manual attendance correction requires a non-empty correctionReason
      const noReasonCorrection = await request(app())
        .patch(`/api/v1/admin/conferences/${editionId}/volunteers/attendances/${attendanceId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'EXCUSED' });
      expect(noReasonCorrection.status).toBe(400);

      // 7. Valid attendance correction with reason updates status and records audit
      const validCorrection = await request(app())
        .patch(`/api/v1/admin/conferences/${editionId}/volunteers/attendances/${attendanceId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'EXCUSED', correctionReason: 'Medical dispensation approved by Lead' });
      expect(validCorrection.status).toBe(200);
      expect(validCorrection.body.data.status).toBe('EXCUSED');

      const auditLog = await db.auditLog.findFirst({
        where: {
          conferenceEditionId: editionId,
          entityId: attendanceId,
          action: 'volunteer.attendance.corrected',
        },
      });
      expect(auditLog).toBeDefined();
      const meta = auditLog!.metadata as any;
      expect(meta.previousStatus).toBe('PRESENT');
      expect(meta.newStatus).toBe('EXCUSED');
      expect(meta.correctionReason).toBe('Medical dispensation approved by Lead');
      expect(meta.operatorMembershipId).toBeDefined();

      // 8. Cancelled assignment cannot create new attendance records
      const volCancelled = await createTestVolunteer('Cancelled-Attendance');
      const assignCancelledRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${sId}/assignments`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ volunteerProfileId: volCancelled.profileId });
      expect(assignCancelledRes.status).toBe(201);
      const cancelledAssignId = assignCancelledRes.body.data.id;

      // Cancel the assignment
      await request(app())
        .delete(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${sId}/assignments/${cancelledAssignId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      // Attempt check-in on cancelled assignment -> 409 ASSIGNMENT_INACTIVE
      const checkInCancelledRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/volunteers/shifts/${sId}/assignments/${cancelledAssignId}/check-in`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ checkInMethod: 'MANUAL' });
      expect(checkInCancelledRes.status).toBe(409);
      expect(checkInCancelledRes.body.error.code).toBe('ASSIGNMENT_INACTIVE');
    });
  });
});
