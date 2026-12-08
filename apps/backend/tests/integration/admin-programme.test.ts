import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { AdminProgrammeService, VALID_SESSION_TRANSITIONS } from '../../src/modules/programme/admin-programme.service.js';
import { seedPlatformData } from '../../prisma/seed.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Admin programme tests require conference_platform_test; development data is never a fallback.');
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const suffix = randomUUID();
const programmeService = new AdminProgrammeService(db);

const ownedUserIds: string[] = [];
const ownedMembershipIds: string[] = [];
const ownedSpeakerIds: string[] = [];
const ownedSessionIds: string[] = [];
const ownedRoomIds: string[] = [];
const ownedVenueIds: string[] = [];
const ownedTrackIds: string[] = [];

let organizationId = '';
let seriesId = '';
let editionId = '';

let otherOrganizationId = '';
let otherSeriesId = '';
let otherEditionId = '';

let adminUserId = '';
let adminMembershipId = '';
let adminToken = '';
let otherAdminToken = '';

let participantUserId = '';
let participantMembershipId = '';
let participantToken = '';

function app() {
  return createApp({ isReady: async () => true }, { client: db, adminProgrammeService: programmeService });
}

async function createAccount(
  emailAddress: string,
  name: string,
  roleCode: 'ADMINISTRATOR' | 'PARTICIPANT' | 'ORGANIZER' | 'TRACK_CHAIR' | 'SPEAKER' | 'PUBLISHER_ONLY',
  targetEditionId = editionId,
) {
  const user = await db.user.create({
    data: {
      email: emailAddress,
      normalizedEmail: emailAddress.toLowerCase(),
      name,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });
  const membership = await db.conferenceMembership.create({
    data: {
      userId: user.id,
      conferenceEditionId: targetEditionId,
      registrationId: `ACTOR-${roleCode}-${randomUUID().replaceAll('-', '').slice(0, 10)}`,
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
  return { userId: user.id, membershipId: membership.id, sessionId: session.sessionId, token };
}

async function createSpeaker(name: string, targetEditionId = editionId) {
  const emailAddr = `speaker-${randomUUID().slice(0, 8)}@conf.org`;
  const user = await db.user.create({
    data: {
      email: emailAddr,
      normalizedEmail: emailAddr.toLowerCase(),
      name,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });
  const membership = await db.conferenceMembership.create({
    data: {
      userId: user.id,
      conferenceEditionId: targetEditionId,
      registrationId: `SPK-${randomUUID().replaceAll('-', '').slice(0, 10)}`,
      status: 'ACTIVE',
    },
  });
  const speaker = await db.speakerProfile.create({
    data: {
      membershipId: membership.id,
      conferenceEditionId: targetEditionId,
      displayName: name,
      affiliation: 'Research Lab',
      status: 'CONFIRMED',
    },
  });
  ownedUserIds.push(user.id);
  ownedMembershipIds.push(membership.id);
  ownedSpeakerIds.push(speaker.id);
  return speaker;
}

beforeAll(async () => {
  await seedPlatformData(db);

  const org = await db.organization.create({
    data: {
      name: `Programme Org ${suffix}`,
      slug: `prog-org-${suffix.slice(0, 12)}`,
      status: 'ACTIVE',
    },
  });
  organizationId = org.id;

  const series = await db.conferenceSeries.create({
    data: {
      organizationId,
      name: `Programme Series ${suffix}`,
      slug: `prog-series-${suffix.slice(0, 12)}`,
      status: 'ACTIVE',
    },
  });
  seriesId = series.id;

  const edition = await db.conferenceEdition.create({
    data: {
      organizationId,
      conferenceSeriesId: seriesId,
      name: `Programme Edition 2027 ${suffix}`,
      editionCode: `PROG-2027-${suffix.slice(0, 8)}`,
      year: 2027,
      startDate: new Date('2027-04-10T00:00:00.000Z'),
      endDate: new Date('2027-04-12T00:00:00.000Z'),
      timezone: 'Asia/Kolkata',
      status: 'SCHEDULED',
    },
  });
  editionId = edition.id;

  // Other isolated organization & edition
  const otherOrg = await db.organization.create({
    data: {
      name: `Other Org ${suffix}`,
      slug: `other-org-${suffix.slice(0, 12)}`,
      status: 'ACTIVE',
    },
  });
  otherOrganizationId = otherOrg.id;

  const otherSeries = await db.conferenceSeries.create({
    data: {
      organizationId: otherOrganizationId,
      name: `Other Series ${suffix}`,
      slug: `other-series-${suffix.slice(0, 12)}`,
      status: 'ACTIVE',
    },
  });
  otherSeriesId = otherSeries.id;

  const otherEd = await db.conferenceEdition.create({
    data: {
      organizationId: otherOrganizationId,
      conferenceSeriesId: otherSeriesId,
      name: `Other Edition 2027 ${suffix}`,
      editionCode: `OTHER-2027-${suffix.slice(0, 8)}`,
      year: 2027,
      startDate: new Date('2027-05-10T00:00:00.000Z'),
      endDate: new Date('2027-05-12T00:00:00.000Z'),
      timezone: 'Europe/London',
      status: 'SCHEDULED',
    },
  });
  otherEditionId = otherEd.id;

  // Clone roles for dynamic editions
  for (const ed of [editionId, otherEditionId]) {
    const permissions = await db.permission.findMany();
    const adminRole = await db.conferenceRole.create({
      data: {
        conferenceEditionId: ed,
        code: 'ADMINISTRATOR',
        name: 'Conference Administrator',
        isSystemRole: true,
      },
    });
    for (const p of permissions) {
      await db.rolePermission.create({
        data: { conferenceRoleId: adminRole.id, permissionId: p.id, conferenceEditionId: ed },
      });
    }

    const participantRole = await db.conferenceRole.create({
      data: {
        conferenceEditionId: ed,
        code: 'PARTICIPANT',
        name: 'Participant',
        isSystemRole: true,
      },
    });
    const readPermissions = permissions.filter((p) =>
      ['conference.read', 'profile.read', 'agenda.read'].includes(p.code),
    );
    for (const p of readPermissions) {
      await db.rolePermission.create({
        data: { conferenceRoleId: participantRole.id, permissionId: p.id, conferenceEditionId: ed },
      });
    }
    const roleDefinitions = [
      { code: 'ORGANIZER', name: 'Programme Organizer', permissionCodes: ['programme.manage'] },
      { code: 'TRACK_CHAIR', name: 'Track Chair', permissionCodes: ['programme.read', 'programme.session.update', 'programme.speaker.assign'] },
      { code: 'SPEAKER', name: 'Speaker', permissionCodes: ['programme.schedule.read.own'] },
      { code: 'PUBLISHER_ONLY', name: 'Publisher Only', permissionCodes: ['programme.session.publish'] },
    ];
    for (const definition of roleDefinitions) {
      const role = await db.conferenceRole.create({
        data: { conferenceEditionId: ed, code: definition.code, name: definition.name, isSystemRole: true },
      });
      for (const code of definition.permissionCodes) {
        const permission = permissions.find((candidate) => candidate.code === code);
        if (!permission) throw new Error(`Missing permission ${code}`);
        await db.rolePermission.create({
          data: { conferenceRoleId: role.id, permissionId: permission.id, conferenceEditionId: ed },
        });
      }
    }
  }

  const admin = await createAccount(`admin-${suffix}@conf.org`, 'Programme Admin', 'ADMINISTRATOR');
  adminUserId = admin.userId;
  adminMembershipId = admin.membershipId;
  adminToken = admin.token;
  ownedUserIds.push(adminUserId);
  ownedMembershipIds.push(adminMembershipId);
  const otherAdmin = await createAccount(`other-admin-${suffix}@conf.org`, 'Other Edition Admin', 'ADMINISTRATOR', otherEditionId);
  otherAdminToken = otherAdmin.token;
  ownedUserIds.push(otherAdmin.userId);
  ownedMembershipIds.push(otherAdmin.membershipId);

  const participant = await createAccount(`part-${suffix}@conf.org`, 'Programme Participant', 'PARTICIPANT');
  participantUserId = participant.userId;
  participantMembershipId = participant.membershipId;
  participantToken = participant.token;
  ownedUserIds.push(participantUserId);
  ownedMembershipIds.push(participantMembershipId);
});

afterAll(async () => {
  // Clean up sessions, speakers, rooms, venues, tracks, memberships, editions, orgs
  await db.sessionSpeaker.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
  await db.session.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
  await db.room.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
  await db.venue.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
  await db.programmeTrack.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
  await db.speakerProfile.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
  await db.auditLog.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
  await db.membershipPermissionOverride.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
  await db.rolePermission.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
  await db.membershipRole.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
  await db.conferenceMembership.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
  await db.conferenceRole.deleteMany({ where: { conferenceEditionId: { in: [editionId, otherEditionId] } } });
  await db.conferenceEdition.deleteMany({ where: { id: { in: [editionId, otherEditionId] } } });
  await db.conferenceSeries.deleteMany({ where: { id: { in: [seriesId, otherSeriesId] } } });
  await db.organization.deleteMany({ where: { id: { in: [organizationId, otherOrganizationId] } } });
  if (ownedUserIds.length > 0) {
    await db.userSession.deleteMany({ where: { userId: { in: ownedUserIds } } });
    await db.user.deleteMany({ where: { id: { in: ownedUserIds } } });
  }
  await db.$disconnect();
});

describe('Step 8.6: Programme & Schedule Management', () => {
  it('manages programme tracks (create, duplicate reject, update, list)', async () => {
    // Create Track
    const resCreate = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/tracks`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Artificial Intelligence & Robotics',
        description: 'Sessions exploring cutting edge AI and neural architectures',
        displayOrder: 1,
      });

    expect(resCreate.status).toBe(201);
    expect(resCreate.body.success).toBe(true);
    expect(resCreate.body.data.name).toBe('Artificial Intelligence & Robotics');
    const trackId = resCreate.body.data.id;
    ownedTrackIds.push(trackId);

    // Duplicate track in same edition rejected with 409
    const resDuplicate = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/tracks`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Artificial Intelligence & Robotics',
      });
    expect(resDuplicate.status).toBe(409);
    expect(resDuplicate.body.error.code).toBe('TRACK_ALREADY_EXISTS');

    // Update track
    const resUpdate = await request(app())
      .patch(`/api/v1/admin/conferences/${editionId}/programme/tracks/${trackId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        description: 'Updated track description',
        displayOrder: 2,
      });
    expect(resUpdate.status).toBe(200);
    expect(resUpdate.body.data.description).toBe('Updated track description');

    // List tracks
    const resList = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/tracks`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(resList.status).toBe(200);
    expect(resList.body.data.tracks.length).toBeGreaterThanOrEqual(1);
  });

  it('consumes shared Venues master data and rejects duplicate Programme venue/room mutations', async () => {
    // Duplicate Programme venue mutation route must no longer exist
    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/venues`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Duplicate Attempt' })
      .expect(404);

    // Create Venue through authoritative Locations/Venues API
    const resVenue = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/locations/venues`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Convention Center',
        venueCode: `CC-${suffix.slice(0, 6)}`,
        address: 'Sector 62, Institutional Area',
        description: 'Main conference facility',
      });
    expect(resVenue.status).toBe(201);
    const venueId = resVenue.body.data.id;
    ownedVenueIds.push(venueId);

    // Create Room in Venue through authoritative Locations/Venues API
    const resRoom = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/locations/venues/${venueId}/rooms`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Auditorium Hall A',
        roomCode: 'AUD-A',
        capacity: 500,
        description: 'Equipped with 4K projection and surround audio',
      });
    expect(resRoom.status).toBe(201);
    expect(resRoom.body.data.capacity).toBe(500);
    const roomId = resRoom.body.data.id;
    ownedRoomIds.push(roomId);

    // Reject duplicate room code in the same venue
    const resDupRoom = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/locations/venues/${venueId}/rooms`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Secondary Hall',
        roomCode: 'AUD-A',
        capacity: 200,
      });
    expect(resDupRoom.status).toBe(409);

    // Reject invalid room capacity (e.g. <= 0)
    const resInvalidCap = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/locations/venues/${venueId}/rooms`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Zero Cap Room',
        roomCode: 'ZERO-1',
        capacity: 0,
      });
    expect(resInvalidCap.status).toBe(400);

    // Update Room via authoritative Locations/Venues API
    const resUpdateRoom = await request(app())
      .patch(`/api/v1/admin/conferences/${editionId}/locations/rooms/${roomId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ capacity: 550 });
    expect(resUpdateRoom.status).toBe(200);
    expect(resUpdateRoom.body.data.capacity).toBe(550);

    // Programme read-only shared venues endpoint includes rooms
    const resListVenues = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/venues?activeOnly=true`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(resListVenues.status).toBe(200);
    const foundVenue = resListVenues.body.data.venues.find((v: { id: string }) => v.id === venueId);
    expect(foundVenue).toBeDefined();
    expect(foundVenue.rooms.length).toBe(1);
    expect(foundVenue.rooms[0].name).toBe('Auditorium Hall A');
  });

  it('creates draft sessions with incomplete schedule data, and rejects invalid time ranges', async () => {
    // Incomplete draft session (no room, no times) is valid!
    const resDraft = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Future Directions in Open Science',
        shortDescription: 'Exploratory panel discussion',
        sessionType: 'PANEL',
        status: 'DRAFT',
      });
    expect(resDraft.status).toBe(201);
    expect(resDraft.body.data.status).toBe('DRAFT');
    expect(resDraft.body.data.sessionDate).toBeNull();
    const sessionId = resDraft.body.data.id;
    ownedSessionIds.push(sessionId);

    // End time before start time is rejected with 400
    const resInvalidTimes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Time Paradox Session',
        sessionType: 'PRESENTATION',
        startTime: '2027-04-10T14:00:00.000Z',
        endTime: '2027-04-10T13:00:00.000Z', // 1 hour before start!
      });
    expect(resInvalidTimes.status).toBe(400);

    // Rejects cross-conference room assignment
    const otherVenue = await db.venue.create({
      data: { conferenceEditionId: otherEditionId, name: `Other Venue ${suffix}` },
    });
    const otherRoom = await db.room.create({
      data: { venueId: otherVenue.id, conferenceEditionId: otherEditionId, name: 'Other Room', roomCode: 'OTH-1' },
    });
    ownedVenueIds.push(otherVenue.id);
    ownedRoomIds.push(otherRoom.id);

    const resCrossRoom = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Cross Room Session',
        roomId: otherRoom.id,
      });
    expect(resCrossRoom.status).toBe(404);
    expect(resCrossRoom.body.error.code).toBe('ROOM_NOT_FOUND');
  });

  it('assigns speakers to sessions and rejects duplicate assignments', async () => {
    const speaker1 = await createSpeaker('Dr. Alan Turing');
    const speaker2 = await createSpeaker('Dr. Ada Lovelace');

    const venue = await db.venue.create({
      data: { conferenceEditionId: editionId, name: `Keynote Venue ${suffix}` },
    });
    const room = await db.room.create({
      data: { venueId: venue.id, conferenceEditionId: editionId, name: 'Main Hall', roomCode: `MH-${suffix.slice(0, 4)}` },
    });
    ownedVenueIds.push(venue.id);
    ownedRoomIds.push(room.id);

    const session = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        roomId: room.id,
        title: 'Computation and Complexity',
        sessionType: 'KEYNOTE',
        sessionDate: new Date('2027-04-10'),
        startTime: new Date('2027-04-10T09:00:00.000Z'),
        endTime: new Date('2027-04-10T10:30:00.000Z'),
        timezone: 'Asia/Kolkata',
        status: 'DRAFT',
      },
    });
    ownedSessionIds.push(session.id);

    // Assign Speaker 1 as Keynote Speaker
    const resAssign1 = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${session.id}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        speakerProfileId: speaker1.id,
        role: 'KEYNOTE_SPEAKER',
        displayOrder: 1,
      });
    expect(resAssign1.status).toBe(201);
    expect(resAssign1.body.data.role).toBe('KEYNOTE_SPEAKER');

    // Assign Speaker 2 as Moderator to same session (multiple speakers allowed!)
    const resAssign2 = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${session.id}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        speakerProfileId: speaker2.id,
        role: 'MODERATOR',
        displayOrder: 2,
        isModerator: true,
      });
    expect(resAssign2.status).toBe(201);
    expect(resAssign2.body.data.isModerator).toBe(true);

    // Duplicate speaker assignment to same session is rejected with 409
    const resDupAssign = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${session.id}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        speakerProfileId: speaker1.id,
        role: 'PRESENTER',
      });
    expect(resDupAssign.status).toBe(409);
    expect(resDupAssign.body.error.code).toBe('SPEAKER_ALREADY_ASSIGNED');

    // Reject assigning speaker from another conference edition
    const otherSpeaker = await createSpeaker('Foreign Speaker', otherEditionId);
    const resForeignAssign = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${session.id}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        speakerProfileId: otherSpeaker.id,
      });
    expect(resForeignAssign.status).toBe(404);
    expect(resForeignAssign.body.error.code).toBe('SPEAKER_NOT_FOUND');
  });

  it('detects room scheduling conflicts on overlapping intervals and allows adjacent sessions', async () => {
    const venue = await db.venue.create({
      data: { conferenceEditionId: editionId, name: `Tech Center ${suffix}` },
    });
    const room = await db.room.create({
      data: { venueId: venue.id, conferenceEditionId: editionId, name: 'Room 101', roomCode: `R101-${suffix.slice(0, 4)}` },
    });
    ownedVenueIds.push(venue.id);
    ownedRoomIds.push(room.id);

    // Session 1: 10:00 to 11:30 in Room 101
    const resSession1 = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        roomId: room.id,
        title: 'Deep Learning Architectures',
        sessionType: 'PRESENTATION',
        startTime: '2027-04-10T10:00:00.000Z',
        endTime: '2027-04-10T11:30:00.000Z',
        status: 'SCHEDULED',
      });
    expect(resSession1.status).toBe(201);
    ownedSessionIds.push(resSession1.body.data.id);

    // Overlapping Session in Room 101: 11:00 to 12:30 (overlaps by 30 mins) -> 409 SCHEDULE_CONFLICT
    const resConflict = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        roomId: room.id,
        title: 'Conflicting AI Workshop',
        sessionType: 'WORKSHOP',
        startTime: '2027-04-10T11:00:00.000Z',
        endTime: '2027-04-10T12:30:00.000Z',
        status: 'SCHEDULED',
      });
    expect(resConflict.status).toBe(409);
    expect(resConflict.body.error.code).toBe('SCHEDULE_CONFLICT');
    expect(resConflict.body.message).toContain('Room is already booked');

    // Adjacent Session in Room 101: 11:30 to 13:00 (starts exactly when previous ends) -> MUST SUCCEED!
    const resAdjacent = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        roomId: room.id,
        title: 'Adjacent Session After Break',
        sessionType: 'PRESENTATION',
        startTime: '2027-04-10T11:30:00.000Z',
        endTime: '2027-04-10T13:00:00.000Z',
        status: 'SCHEDULED',
      });
    expect(resAdjacent.status).toBe(201);
    ownedSessionIds.push(resAdjacent.body.data.id);
  });

  it('detects speaker scheduling conflicts across different rooms', async () => {
    const speaker = await createSpeaker('Dr. Claude Shannon');

    const venue = await db.venue.create({
      data: { conferenceEditionId: editionId, name: `Shannon Venue ${suffix}` },
    });
    const roomA = await db.room.create({
      data: { venueId: venue.id, conferenceEditionId: editionId, name: 'Room A', roomCode: `RA-${suffix.slice(0, 4)}` },
    });
    const roomB = await db.room.create({
      data: { venueId: venue.id, conferenceEditionId: editionId, name: 'Room B', roomCode: `RB-${suffix.slice(0, 4)}` },
    });
    ownedVenueIds.push(venue.id);
    ownedRoomIds.push(roomA.id, roomB.id);

    // Session A in Room A: 14:00 to 15:30 with Shannon assigned
    const sessionA = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        roomId: roomA.id,
        title: 'Information Theory Basics',
        sessionType: 'KEYNOTE',
        sessionDate: new Date('2027-04-10'),
        startTime: new Date('2027-04-10T14:00:00.000Z'),
        endTime: new Date('2027-04-10T15:30:00.000Z'),
        timezone: 'Asia/Kolkata',
        status: 'SCHEDULED',
      },
    });
    ownedSessionIds.push(sessionA.id);

    await db.sessionSpeaker.create({
      data: {
        sessionId: sessionA.id,
        speakerProfileId: speaker.id,
        conferenceEditionId: editionId,
        role: 'KEYNOTE_SPEAKER',
      },
    });

    // Session B in Room B: 15:00 to 16:30 (overlaps with Session A)
    const sessionB = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        roomId: roomB.id,
        title: 'Cybernetics Panel',
        sessionType: 'PANEL',
        sessionDate: new Date('2027-04-10'),
        startTime: new Date('2027-04-10T15:00:00.000Z'),
        endTime: new Date('2027-04-10T16:30:00.000Z'),
        timezone: 'Asia/Kolkata',
        status: 'DRAFT',
      },
    });
    ownedSessionIds.push(sessionB.id);

    // Assigning Shannon to overlapping Session B must be rejected with 409 SCHEDULE_CONFLICT
    const resAssignConflict = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionB.id}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        speakerProfileId: speaker.id,
        role: 'PANELIST',
      });
    expect(resAssignConflict.status).toBe(409);
    expect(resAssignConflict.body.error.code).toBe('SCHEDULE_CONFLICT');
    expect(resAssignConflict.body.message).toContain('Speaker is already scheduled');
  });

  it('enforces session lifecycle transitions and publishing prerequisites', async () => {
    const venue = await db.venue.create({
      data: { conferenceEditionId: editionId, name: `Lifecycle Venue ${suffix}` },
    });
    const room = await db.room.create({
      data: { venueId: venue.id, conferenceEditionId: editionId, name: 'Room L', roomCode: `RL-${suffix.slice(0, 4)}` },
    });
    ownedVenueIds.push(venue.id);
    ownedRoomIds.push(room.id);

    // Draft session without times or room
    const session = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        title: 'Quantum Foundations',
        sessionType: 'PRESENTATION',
        timezone: 'Asia/Kolkata',
        status: 'DRAFT',
      },
    });
    ownedSessionIds.push(session.id);

    // Attempting to publish draft without times -> rejected 400
    const resPublishFailTimes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${session.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'PUBLISHED' });
    expect(resPublishFailTimes.status).toBe(400);
    expect(resPublishFailTimes.body.error.code).toBe('SCHEDULE_TIMES_REQUIRED');

    // Add schedule times and room
    await db.session.update({
      where: { id: session.id },
      data: {
        roomId: room.id,
        sessionDate: new Date('2027-04-11'),
        startTime: new Date('2027-04-11T10:00:00.000Z'),
        endTime: new Date('2027-04-11T11:00:00.000Z'),
      },
    });

    // Attempting to publish presentation without assigned speaker -> rejected 400
    const resPublishFailSpeaker = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${session.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'PUBLISHED' });
    expect(resPublishFailSpeaker.status).toBe(400);
    expect(resPublishFailSpeaker.body.error.code).toBe('SPEAKER_REQUIRED_FOR_PUBLICATION');

    // Assign speaker
    const speaker = await createSpeaker('Dr. Max Planck');
    await db.sessionSpeaker.create({
      data: {
        sessionId: session.id,
        speakerProfileId: speaker.id,
        conferenceEditionId: editionId,
        role: 'PRESENTER',
      },
    });

    // Transition to SCHEDULED first
    const resSched = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${session.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'SCHEDULED' });
    expect(resSched.status).toBe(200);
    expect(resSched.body.data.status).toBe('SCHEDULED');

    // Now transition to PUBLISHED
    const resPublish = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${session.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'PUBLISHED' });
    expect(resPublish.status).toBe(200);
    expect(resPublish.body.data.status).toBe('PUBLISHED');

    // Cancelled sessions release conflict constraints
    const resCancel = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${session.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'CANCELLED', reason: 'Speaker travel delay' });
    expect(resCancel.status).toBe(200);
    expect(resCancel.body.data.status).toBe('CANCELLED');

    // Another session can now take the exact same slot without conflict!
    const resNewSession = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        roomId: room.id,
        title: 'Replacement Keynote',
        sessionType: 'KEYNOTE',
        startTime: '2027-04-11T10:00:00.000Z',
        endTime: '2027-04-11T11:00:00.000Z',
        status: 'SCHEDULED',
      });
    expect(resNewSession.status).toBe(201);
    ownedSessionIds.push(resNewSession.body.data.id);
  });

  it('serializes genuinely concurrent programme writes and rejects every conflicting race', async () => {
    const adminTwo = await createAccount(`second-admin-${randomUUID()}@conf.org`, 'Second Programme Admin', 'ADMINISTRATOR');
    ownedUserIds.push(adminTwo.userId);
    ownedMembershipIds.push(adminTwo.membershipId);
    const tokens = [adminToken, adminTwo.token];
    const makeRoom = async (label: string) => {
      const venue = await db.venue.create({ data: { conferenceEditionId: editionId, name: `${label} Venue ${randomUUID()}` } });
      const room = await db.room.create({
        data: { conferenceEditionId: editionId, venueId: venue.id, name: `${label} Room`, roomCode: `${label.slice(0, 3)}-${randomUUID().slice(0, 8)}` },
      });
      ownedVenueIds.push(venue.id);
      ownedRoomIds.push(room.id);
      return room;
    };
    const makeDraft = async (title: string, options: { roomId?: string | null; startTime?: string | null; endTime?: string | null } = {}) => {
      const session = await db.session.create({
        data: {
          conferenceEditionId: editionId,
          title,
          timezone: 'Asia/Kolkata',
          status: 'DRAFT',
          roomId: options.roomId ?? null,
          startTime: options.startTime ? new Date(options.startTime) : null,
          endTime: options.endTime ? new Date(options.endTime) : null,
        },
      });
      ownedSessionIds.push(session.id);
      return session;
    };

    // 1. Both administrators concurrently create an overlapping session in one room.
    const sharedRoom = await makeRoom('ConcurrentCreate');
    const createResponses = await Promise.all(tokens.map((token, index) => request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: `Concurrent Room Create ${index}`, roomId: sharedRoom.id, startTime: '2027-04-11T04:00:00.000Z', endTime: '2027-04-11T05:00:00.000Z' })));
    createResponses.forEach((response) => { if (response.status === 201) ownedSessionIds.push(response.body.data.id); });
    expect(createResponses.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(createResponses.find(({ status }) => status === 409)?.body.error.code).toBe('SCHEDULE_CONFLICT');

    // 2. The same speaker is assigned concurrently to overlapping sessions in separate rooms.
    const concurrentSpeaker = await createSpeaker('Concurrent Speaker Assignment');
    const speakerSessionA = await makeDraft('Concurrent Speaker A', { startTime: '2027-04-11T06:00:00.000Z', endTime: '2027-04-11T07:00:00.000Z' });
    const speakerSessionB = await makeDraft('Concurrent Speaker B', { startTime: '2027-04-11T06:00:00.000Z', endTime: '2027-04-11T07:00:00.000Z' });
    const assignResponses = await Promise.all([speakerSessionA, speakerSessionB].map((session, index) => request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${session.id}/speakers`)
      .set('Authorization', `Bearer ${tokens[index]}`)
      .send({ speakerProfileId: concurrentSpeaker.id })));
    expect(assignResponses.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(assignResponses.find(({ status }) => status === 409)?.body.error.code).toBe('SCHEDULE_CONFLICT');

    // 3. Distinct sessions are concurrently moved into one overlapping room slot.
    const updateRoom = await makeRoom('ConcurrentUpdate');
    const updateA = await makeDraft('Concurrent Update A');
    const updateB = await makeDraft('Concurrent Update B');
    const updateResponses = await Promise.all([updateA, updateB].map((session, index) => request(app())
      .patch(`/api/v1/admin/conferences/${editionId}/programme/sessions/${session.id}`)
      .set('Authorization', `Bearer ${tokens[index]}`)
      .send({ roomId: updateRoom.id, startTime: '2027-04-11T08:00:00.000Z', endTime: '2027-04-11T09:00:00.000Z' })));
    expect(updateResponses.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(updateResponses.find(({ status }) => status === 409)?.body.error.code).toBe('SCHEDULE_CONFLICT');

    // 4. A time change races an assignment of its speaker to another overlapping session.
    const racedSpeaker = await createSpeaker('Concurrent Time Speaker');
    const movingSession = await makeDraft('Concurrent Moving Session', { startTime: '2027-04-11T04:00:00.000Z', endTime: '2027-04-11T05:00:00.000Z' });
    const targetSession = await makeDraft('Concurrent Assignment Target', { startTime: '2027-04-11T10:00:00.000Z', endTime: '2027-04-11T11:00:00.000Z' });
    await db.sessionSpeaker.create({ data: { sessionId: movingSession.id, speakerProfileId: racedSpeaker.id, conferenceEditionId: editionId } });
    const timeAndAssignment = await Promise.all([
      request(app()).patch(`/api/v1/admin/conferences/${editionId}/programme/sessions/${movingSession.id}`)
        .set('Authorization', `Bearer ${tokens[0]}`).send({ startTime: '2027-04-11T10:00:00.000Z', endTime: '2027-04-11T11:00:00.000Z' }),
      request(app()).post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${targetSession.id}/speakers`)
        .set('Authorization', `Bearer ${tokens[1]}`).send({ speakerProfileId: racedSpeaker.id }),
    ]);
    expect(timeAndAssignment.filter(({ status }) => status === 409)).toHaveLength(1);
    expect([200, 201]).toContain(timeAndAssignment.find(({ status }) => status !== 409)?.status);
    expect(timeAndAssignment.find(({ status }) => status === 409)?.body.error.code).toBe('SCHEDULE_CONFLICT');

    // 5. Room reassignment and speaker assignment to one session both commit without losing either write.
    const roomTarget = await makeRoom('ConcurrentReassign');
    const reassignSpeaker = await createSpeaker('Concurrent Reassign Speaker');
    const reassignSession = await makeDraft('Concurrent Room and Speaker Change', { startTime: '2027-04-11T12:00:00.000Z', endTime: '2027-04-11T13:00:00.000Z' });
    const roomAndSpeaker = await Promise.all([
      request(app()).patch(`/api/v1/admin/conferences/${editionId}/programme/sessions/${reassignSession.id}`)
        .set('Authorization', `Bearer ${tokens[0]}`).send({ roomId: roomTarget.id }),
      request(app()).post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${reassignSession.id}/speakers`)
        .set('Authorization', `Bearer ${tokens[1]}`).send({ speakerProfileId: reassignSpeaker.id }),
    ]);
    expect(roomAndSpeaker.map(({ status }) => status)).toEqual([200, 201]);
    const finalSession = await db.session.findUniqueOrThrow({ where: { id: reassignSession.id }, include: { speakers: true } });
    expect(finalSession.roomId).toBe(roomTarget.id);
    expect(finalSession.speakers.map(({ speakerProfileId }) => speakerProfileId)).toContain(reassignSpeaker.id);
  });

  it('enforces Track Chair track scope, agenda visibility, speaker privacy, and action-specific publishing', async () => {
    const assignedTrack = await db.programmeTrack.create({ data: { conferenceEditionId: editionId, name: `Chair Track ${suffix}` } });
    const foreignTrack = await db.programmeTrack.create({ data: { conferenceEditionId: editionId, name: `Other Chair Track ${suffix}` } });
    ownedTrackIds.push(assignedTrack.id, foreignTrack.id);
    const chair = await createAccount(`track-chair-${suffix}@conf.org`, 'Scoped Track Chair', 'TRACK_CHAIR');
    ownedUserIds.push(chair.userId);
    ownedMembershipIds.push(chair.membershipId);

    const assignment = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/tracks/${assignedTrack.id}/chairs`)
      .set('Authorization', `Bearer ${adminToken}`).send({ membershipId: chair.membershipId }).expect(201);
    expect(assignment.body.data.trackId).toBe(assignedTrack.id);

    const chairSession = await db.session.create({
      data: { conferenceEditionId: editionId, trackId: assignedTrack.id, title: 'Chair Scoped Session', timezone: 'Asia/Kolkata', status: 'DRAFT' },
    });
    const otherTrackSession = await db.session.create({
      data: { conferenceEditionId: editionId, trackId: foreignTrack.id, title: 'Other Track Session', timezone: 'Asia/Kolkata', status: 'DRAFT' },
    });
    ownedSessionIds.push(chairSession.id, otherTrackSession.id);
    const visibleSessions = await request(app()).get(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${chair.token}`).expect(200);
    expect(visibleSessions.body.data.sessions.map((session: { id: string }) => session.id)).toContain(chairSession.id);
    expect(visibleSessions.body.data.sessions.map((session: { id: string }) => session.id)).not.toContain(otherTrackSession.id);
    await request(app()).get(`/api/v1/admin/conferences/${editionId}/programme/sessions/${otherTrackSession.id}`)
      .set('Authorization', `Bearer ${chair.token}`).expect(403);
    await request(app()).patch(`/api/v1/admin/conferences/${editionId}/programme/sessions/${otherTrackSession.id}`)
      .set('Authorization', `Bearer ${chair.token}`).send({ title: 'Unauthorized change' }).expect(403);
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${chairSession.id}/status`)
      .set('Authorization', `Bearer ${chair.token}`).send({ status: 'PUBLISHED' }).expect(403);
    const sessionBase = `/api/v1/admin/conferences/${editionId}/programme/sessions/${chairSession.id}`;
    await request(app()).post(`${sessionBase}/publish-now`)
      .set('Authorization', `Bearer ${chair.token}`).expect(403);
    await request(app()).post(`${sessionBase}/schedule-publish`)
      .set('Authorization', `Bearer ${chair.token}`)
      .send({ scheduledPublishAt: '2027-04-11T10:00:00+05:30' }).expect(403);
    await request(app()).post(`${sessionBase}/cancel-schedule`)
      .set('Authorization', `Bearer ${chair.token}`).expect(403);
    await request(app()).post(`${sessionBase}/unpublish`)
      .set('Authorization', `Bearer ${chair.token}`).send({ reason: 'Not authorized' }).expect(403);
    await request(app()).get(`/api/v1/admin/conferences/${otherEditionId}/programme/sessions`)
      .set('Authorization', `Bearer ${chair.token}`).expect(403);

    const publishedAgendaSession = await db.session.create({
      data: { conferenceEditionId: editionId, title: 'Public Published Agenda Item', timezone: 'Asia/Kolkata', status: 'PUBLISHED' },
    });
    const hiddenDraft = await db.session.create({
      data: { conferenceEditionId: editionId, title: 'Private Draft Agenda Item', timezone: 'Asia/Kolkata', status: 'DRAFT' },
    });
    ownedSessionIds.push(publishedAgendaSession.id, hiddenDraft.id);
    const participantSessions = await request(app()).get(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${participantToken}`).expect(200);
    expect(participantSessions.body.data.sessions.map((session: { id: string }) => session.id)).toContain(publishedAgendaSession.id);
    expect(participantSessions.body.data.sessions.map((session: { id: string }) => session.id)).not.toContain(hiddenDraft.id);
    await request(app()).get(`/api/v1/admin/conferences/${editionId}/programme/sessions/${hiddenDraft.id}`)
      .set('Authorization', `Bearer ${participantToken}`).expect(404);

    const assignedSpeaker = await createSpeaker('Track Chair Privacy Speaker');
    await db.sessionSpeaker.create({ data: { sessionId: chairSession.id, speakerProfileId: assignedSpeaker.id, conferenceEditionId: editionId } });
    const chairDetails = await request(app()).get(`/api/v1/admin/conferences/${editionId}/programme/sessions/${chairSession.id}`)
      .set('Authorization', `Bearer ${chair.token}`).expect(200);
    expect(chairDetails.body.data.speakers[0].speaker).not.toHaveProperty('email');
    expect(chairDetails.body.data.speakers[0]).not.toHaveProperty('speakerNotes');

    const speakerActor = await createAccount(`speaker-self-${suffix}@conf.org`, 'Speaker Self Schedule', 'SPEAKER');
    ownedUserIds.push(speakerActor.userId);
    ownedMembershipIds.push(speakerActor.membershipId);
    const ownProfile = await db.speakerProfile.create({
      data: { membershipId: speakerActor.membershipId, conferenceEditionId: editionId, displayName: 'Speaker Self Schedule', status: 'CONFIRMED' },
    });
    ownedSpeakerIds.push(ownProfile.id);
    await db.sessionSpeaker.create({ data: { sessionId: chairSession.id, speakerProfileId: ownProfile.id, conferenceEditionId: editionId } });
    const ownSchedule = await request(app()).get(`/api/v1/admin/conferences/${editionId}/programme/speakers/${ownProfile.id}/schedule`)
      .set('Authorization', `Bearer ${speakerActor.token}`).expect(200);
    expect(ownSchedule.body.data.schedule).toHaveLength(1);
    await request(app()).get(`/api/v1/admin/conferences/${editionId}/programme/speakers/${assignedSpeaker.id}/schedule`)
      .set('Authorization', `Bearer ${speakerActor.token}`).expect(404);

    const organizer = await createAccount(`organizer-${suffix}@conf.org`, 'Programme Organizer', 'ORGANIZER');
    ownedUserIds.push(organizer.userId);
    ownedMembershipIds.push(organizer.membershipId);
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${organizer.token}`).send({ title: 'Organizer Can Create' }).expect(201)
      .then(({ body }) => ownedSessionIds.push(body.data.id));

    const publisher = await createAccount(`publisher-${suffix}@conf.org`, 'Publish Only Role', 'PUBLISHER_ONLY');
    ownedUserIds.push(publisher.userId);
    ownedMembershipIds.push(publisher.membershipId);
    const publishRoomVenue = await db.venue.create({ data: { conferenceEditionId: editionId, name: `Publish Only Venue ${suffix}` } });
    const publishRoom = await db.room.create({ data: { conferenceEditionId: editionId, venueId: publishRoomVenue.id, name: 'Publish Room', roomCode: `P-${suffix.slice(0, 8)}` } });
    ownedVenueIds.push(publishRoomVenue.id);
    ownedRoomIds.push(publishRoom.id);
    const publishSpeaker = await createSpeaker('Publish Only Speaker');
    const publishSession = await db.session.create({
      data: {
        conferenceEditionId: editionId, roomId: publishRoom.id, title: 'Publish Only Session', timezone: 'Asia/Kolkata',
        startTime: new Date('2027-04-12T04:00:00.000Z'), endTime: new Date('2027-04-12T05:00:00.000Z'), status: 'DRAFT',
      },
    });
    ownedSessionIds.push(publishSession.id);
    await db.sessionSpeaker.create({ data: { sessionId: publishSession.id, speakerProfileId: publishSpeaker.id, conferenceEditionId: editionId } });
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${publishSession.id}/status`)
      .set('Authorization', `Bearer ${publisher.token}`).send({ status: 'PUBLISHED' }).expect(200);
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${publishSession.id}/status`)
      .set('Authorization', `Bearer ${publisher.token}`).send({ status: 'CANCELLED' }).expect(403);
  });

  it('uses the edition timezone, rejects mismatched offsets, and handles London DST explicitly', async () => {
    const kolkata = await request(app()).post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${adminToken}`).send({
        title: 'Kolkata Local Session', timezone: 'Asia/Kolkata', sessionDate: '2027-04-10',
        startTime: '2027-04-10T09:30:00+05:30', endTime: '2027-04-10T10:30:00+05:30',
      }).expect(201);
    ownedSessionIds.push(kolkata.body.data.id);
    expect(kolkata.body.data.timezone).toBe('Asia/Kolkata');
    expect(kolkata.body.data.startTime).toBe('2027-04-10T04:00:00.000Z');

    await request(app()).post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${adminToken}`).send({
        title: 'Wrong Conference Zone', timezone: 'Europe/London', startTime: '2027-04-10T09:30:00+01:00', endTime: '2027-04-10T10:30:00+01:00',
      }).expect(400).expect(({ body }) => expect(body.error.code).toBe('SESSION_TIMEZONE_MISMATCH'));
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${adminToken}`).send({
        title: 'Wrong Offset', timezone: 'Asia/Kolkata', startTime: '2027-04-10T09:30:00+02:00', endTime: '2027-04-10T10:30:00+02:00',
      }).expect(400).expect(({ body }) => expect(body.error.code).toBe('TIMEZONE_OFFSET_MISMATCH'));

    await request(app()).post(`/api/v1/admin/conferences/${otherEditionId}/programme/sessions`)
      .set('Authorization', `Bearer ${otherAdminToken}`).send({
        title: 'Nonexistent London Wall Time', timezone: 'Europe/London',
        startTime: '2026-03-29T01:30:00+01:00', endTime: '2026-03-29T02:30:00+01:00',
      }).expect(400).expect(({ body }) => expect(body.error.code).toBe('TIMEZONE_OFFSET_MISMATCH'));
    const ambiguousButExplicit = await request(app()).post(`/api/v1/admin/conferences/${otherEditionId}/programme/sessions`)
      .set('Authorization', `Bearer ${otherAdminToken}`).send({
        title: 'Explicit London DST Fold', timezone: 'Europe/London', sessionDate: '2026-10-25',
        startTime: '2026-10-25T01:30:00+01:00', endTime: '2026-10-25T02:30:00+00:00',
      }).expect(201);
    ownedSessionIds.push(ambiguousButExplicit.body.data.id);
    expect(ambiguousButExplicit.body.data.timezone).toBe('Europe/London');
  });

  it('deactivates resources without deleting referenced sessions and blocks new assignments', async () => {
    const venue = await db.venue.create({ data: { conferenceEditionId: editionId, name: `Lifecycle Venue ${randomUUID()}` } });
    const room = await db.room.create({
      data: { conferenceEditionId: editionId, venueId: venue.id, name: 'Lifecycle Room', roomCode: `LC-${randomUUID().slice(0, 8)}`, capacity: 120 },
    });
    const track = await db.programmeTrack.create({ data: { conferenceEditionId: editionId, name: `Lifecycle Track ${randomUUID()}` } });
    ownedVenueIds.push(venue.id);
    ownedRoomIds.push(room.id);
    ownedTrackIds.push(track.id);
    const published = await db.session.create({
      data: { conferenceEditionId: editionId, roomId: room.id, trackId: track.id, title: 'Retained Published Programme', timezone: 'Asia/Kolkata', status: 'PUBLISHED' },
    });
    ownedSessionIds.push(published.id);

    await expect(db.room.delete({ where: { id: room.id } })).rejects.toMatchObject({ code: 'P2003' });
    await expect(db.programmeTrack.delete({ where: { id: track.id } })).rejects.toMatchObject({ code: 'P2003' });
    await expect(db.venue.delete({ where: { id: venue.id } })).rejects.toMatchObject({ code: 'P2003' });

    await request(app()).patch(`/api/v1/admin/conferences/${editionId}/programme/tracks/${track.id}`)
      .set('Authorization', `Bearer ${adminToken}`).send({ isActive: false }).expect(200);
    await request(app()).patch(`/api/v1/admin/conferences/${editionId}/locations/venues/${venue.id}`)
      .set('Authorization', `Bearer ${adminToken}`).send({ isActive: false }).expect(200);
    await request(app()).patch(`/api/v1/admin/conferences/${editionId}/locations/rooms/${room.id}`)
      .set('Authorization', `Bearer ${adminToken}`).send({ isActive: false, capacity: 80 }).expect(200);
    expect(await db.session.findUnique({ where: { id: published.id } })).not.toBeNull();
    expect(await db.auditLog.count({ where: { conferenceEditionId: editionId, entityId: { in: [track.id, venue.id, room.id] }, action: { in: ['programme.track.update', 'location.venue.update', 'location.room.update'] } } })).toBeGreaterThanOrEqual(3);

    await request(app()).post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${adminToken}`).send({ title: 'Inactive Room Assignment', roomId: room.id }).expect(404);
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${adminToken}`).send({ title: 'Inactive Track Assignment', trackId: track.id }).expect(404);
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/locations/venues/${venue.id}/rooms`)
      .set('Authorization', `Bearer ${adminToken}`).send({ name: 'New Room', roomCode: 'INACTIVE-VENUE' }).expect(404);
  });

  it('provides grouped schedule views by date, track, and room', async () => {
    // Query schedule grouped by date
    const resDate = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/schedule?groupBy=date`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(resDate.status).toBe(200);
    expect(resDate.body.data.groupBy).toBe('date');
    expect(Array.isArray(resDate.body.data.groups)).toBe(true);

    // Query schedule grouped by room
    const resRoom = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/schedule?groupBy=room`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(resRoom.status).toBe(200);
    expect(resRoom.body.data.groupBy).toBe('room');

    // Query schedule grouped by track
    const resTrack = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/schedule?groupBy=track`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(resTrack.status).toBe(200);
    expect(resTrack.body.data.groupBy).toBe('track');
  });

  it('enforces RBAC and multi-conference tenant isolation', async () => {
    // Participant lacks programme.session.create permission
    const resForbidden = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({
        title: 'Unauthorized Participant Session',
      });
    expect(resForbidden.status).toBe(403);

    // Cannot access or manipulate another conference edition's sessions
    const resCrossEd = await request(app())
      .get(`/api/v1/admin/conferences/${otherEditionId}/programme/sessions`)
      .set('Authorization', `Bearer ${adminToken}`);
    // Admin in editionId has NO membership or role in otherEditionId
    expect(resCrossEd.status).toBe(403);
  });

  it('filters sessions server-side by venueId, roomId, search query, pagination totals, and cross-edition isolation', async () => {
    const uniqueKey = randomUUID().slice(0, 8);
    const venueA = await db.venue.create({
      data: { conferenceEditionId: editionId, name: `Venue Alpha ${uniqueKey}` },
    });
    const venueB = await db.venue.create({
      data: { conferenceEditionId: editionId, name: `Venue Beta ${uniqueKey}` },
    });
    const otherEdVenue = await db.venue.create({
      data: { conferenceEditionId: otherEditionId, name: `Other Edition Venue ${uniqueKey}` },
    });
    ownedVenueIds.push(venueA.id, venueB.id, otherEdVenue.id);

    const roomA1 = await db.room.create({
      data: { conferenceEditionId: editionId, venueId: venueA.id, name: 'Room A1', roomCode: `A1-${uniqueKey}` },
    });
    const roomA2 = await db.room.create({
      data: { conferenceEditionId: editionId, venueId: venueA.id, name: 'Room A2', roomCode: `A2-${uniqueKey}` },
    });
    const roomB1 = await db.room.create({
      data: { conferenceEditionId: editionId, venueId: venueB.id, name: 'Room B1', roomCode: `B1-${uniqueKey}` },
    });
    const otherRoom = await db.room.create({
      data: { conferenceEditionId: otherEditionId, venueId: otherEdVenue.id, name: 'Other Room', roomCode: `OR-${uniqueKey}` },
    });
    ownedRoomIds.push(roomA1.id, roomA2.id, roomB1.id, otherRoom.id);

    const sA1 = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        roomId: roomA1.id,
        title: `Genomics Keynote ${uniqueKey}`,
        timezone: 'Asia/Kolkata',
        status: 'PUBLISHED',
      },
    });
    const sA2 = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        roomId: roomA2.id,
        title: `Proteomics Workshop ${uniqueKey}`,
        timezone: 'Asia/Kolkata',
        status: 'DRAFT',
      },
    });
    const sB1 = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        roomId: roomB1.id,
        title: `Genomics Panel Beta ${uniqueKey}`,
        timezone: 'Asia/Kolkata',
        status: 'PUBLISHED',
      },
    });
    const sOther = await db.session.create({
      data: {
        conferenceEditionId: otherEditionId,
        roomId: otherRoom.id,
        title: `Cross Edition ${uniqueKey}`,
        timezone: 'Europe/London',
        status: 'PUBLISHED',
      },
    });
    ownedSessionIds.push(sA1.id, sA2.id, sB1.id, sOther.id);

    // 1. Filter by venueA -> only sA1 and sA2 with accurate pagination.total = 2
    const venueARes = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/sessions?venueId=${venueA.id}&limit=1&page=1`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(venueARes.body.data.pagination.total).toBe(2);
    expect(venueARes.body.data.pagination.totalPages).toBe(2);
    expect(venueARes.body.data.sessions).toHaveLength(1);
    expect([sA1.id, sA2.id]).toContain(venueARes.body.data.sessions[0].id);

    // 2. Room filtering still works independently
    const roomBRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/sessions?roomId=${roomB1.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(roomBRes.body.data.sessions.map((s: { id: string }) => s.id)).toEqual([sB1.id]);

    // 3. Consistent venueId + matching roomId returns sA1
    const matchCombo = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/sessions?venueId=${venueA.id}&roomId=${roomA1.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(matchCombo.body.data.sessions.map((s: { id: string }) => s.id)).toEqual([sA1.id]);

    // 4. Inconsistent venueId + roomId from another venue returns clean empty page
    const mismatchCombo = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/sessions?venueId=${venueA.id}&roomId=${roomB1.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(mismatchCombo.body.data.pagination.total).toBe(0);
    expect(mismatchCombo.body.data.sessions).toEqual([]);

    // 5. Search q + venueId intersect accurately
    const searchVenue = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/sessions?venueId=${venueA.id}&q=Genomics`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(searchVenue.body.data.sessions.map((s: { id: string }) => s.id)).toEqual([sA1.id]);

    // 6. Cross-edition venueId yields zero results inside editionId; invalid UUID rejected with 400
    const crossVenue = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/sessions?venueId=${otherEdVenue.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(crossVenue.body.data.pagination.total).toBe(0);

    const invalidVenue = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/sessions?venueId=not-a-uuid`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);
    expect(invalidVenue.body.success).toBe(false);
  });

  it('enforces create-as-SCHEDULED and publishing permission matrix including OR-mode and explicit DENY overrides', async () => {
    const uniqueSuffix = randomUUID().slice(0, 8);
    const venue = await db.venue.create({
      data: { conferenceEditionId: editionId, name: `Auth Matrix Venue ${uniqueSuffix}` },
    });
    const room = await db.room.create({
      data: { conferenceEditionId: editionId, venueId: venue.id, name: 'Auth Room', roomCode: `AM-${uniqueSuffix}` },
    });
    ownedVenueIds.push(venue.id);
    ownedRoomIds.push(room.id);

    const allPermissions = await db.permission.findMany({ select: { id: true, code: true } });
    const createCustomActor = async (label: string, permissionCodes: string[]) => {
      const emailAddr = `auth-matrix-${label}-${uniqueSuffix}@conf.org`;
      const user = await db.user.create({
        data: {
          email: emailAddr,
          normalizedEmail: emailAddr.toLowerCase(),
          name: `Matrix ${label}`,
          status: 'ACTIVE',
          emailVerifiedAt: new Date(),
        },
      });
      const membership = await db.conferenceMembership.create({
        data: {
          userId: user.id,
          conferenceEditionId: editionId,
          registrationId: `MX-${label}-${uniqueSuffix}`,
          status: 'ACTIVE',
        },
      });
      const role = await db.conferenceRole.create({
        data: {
          conferenceEditionId: editionId,
          code: `MX_${label}_${uniqueSuffix}`.toUpperCase(),
          name: `MX ${label}`,
        },
      });
      for (const code of permissionCodes) {
        const perm = allPermissions.find((p) => p.code === code);
        if (!perm) throw new Error(`Missing perm ${code}`);
        await db.rolePermission.create({
          data: { conferenceRoleId: role.id, permissionId: perm.id, conferenceEditionId: editionId },
        });
      }
      await db.membershipRole.create({
        data: { membershipId: membership.id, conferenceRoleId: role.id, conferenceEditionId: editionId },
      });
      const sess = await new SessionService(db).createSession(user.id);
      const token = await accessTokenService.sign({ userId: user.id, sessionId: sess.sessionId });
      ownedUserIds.push(user.id);
      ownedMembershipIds.push(membership.id);
      return { user, membership, token };
    };

    const basePayload = {
      roomId: room.id,
      sessionDate: '2027-04-15',
      timezone: 'Asia/Kolkata',
    };

    // 1. create + update ONLY -> DRAFT allowed, direct SCHEDULED forbidden (403), direct PUBLISHED forbidden (403), publish status transition forbidden (403)
    const updateOnly = await createCustomActor('update_only', ['programme.read', 'programme.session.create', 'programme.session.update']);
    const draftRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${updateOnly.token}`)
      .send({
        ...basePayload,
        title: `UpdateOnly Draft ${uniqueSuffix}`,
        startTime: '2027-04-15T03:30:00.000Z',
        endTime: '2027-04-15T04:00:00.000Z',
        status: 'DRAFT',
      })
      .expect(201);
    ownedSessionIds.push(draftRes.body.data.id);

    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${updateOnly.token}`)
      .send({
        ...basePayload,
        title: `UpdateOnly Scheduled Blocked ${uniqueSuffix}`,
        startTime: '2027-04-15T04:00:00.000Z',
        endTime: '2027-04-15T04:30:00.000Z',
        status: 'SCHEDULED',
      })
      .expect(403);

    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${updateOnly.token}`)
      .send({
        ...basePayload,
        title: `UpdateOnly Published Blocked ${uniqueSuffix}`,
        startTime: '2027-04-15T04:30:00.000Z',
        endTime: '2027-04-15T05:00:00.000Z',
        status: 'PUBLISHED',
      })
      .expect(403);

    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${draftRes.body.data.id}/status`)
      .set('Authorization', `Bearer ${updateOnly.token}`)
      .send({ status: 'PUBLISHED' })
      .expect(403);

    // 2. publish-only (without programme.manage): cannot create without programme.session.create (403); WITH create + publish can create SCHEDULED (201) & publish (200)
    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${
        (await createCustomActor('pub_no_create', ['programme.read', 'programme.session.publish'])).token
      }`)
      .send({
        ...basePayload,
        title: `PubNoCreate Blocked ${uniqueSuffix}`,
        startTime: '2027-04-15T05:00:00.000Z',
        endTime: '2027-04-15T05:30:00.000Z',
        status: 'SCHEDULED',
      })
      .expect(403);

    const matrixSpeaker = await createSpeaker(`Matrix Speaker ${uniqueSuffix}`);
    const createAndPublish = await createCustomActor('create_pub', [
      'programme.read',
      'programme.session.create',
      'programme.session.publish',
    ]);
    const pubSchedRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${createAndPublish.token}`)
      .send({
        ...basePayload,
        title: `CreatePublish Scheduled ${uniqueSuffix}`,
        startTime: '2027-04-15T05:30:00.000Z',
        endTime: '2027-04-15T06:00:00.000Z',
        status: 'SCHEDULED',
      })
      .expect(201);
    ownedSessionIds.push(pubSchedRes.body.data.id);
    expect(pubSchedRes.body.data.status).toBe('SCHEDULED');
    await db.sessionSpeaker.create({
      data: {
        sessionId: pubSchedRes.body.data.id,
        speakerProfileId: matrixSpeaker.id,
        conferenceEditionId: editionId,
      },
    });

    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${pubSchedRes.body.data.id}/status`)
      .set('Authorization', `Bearer ${createAndPublish.token}`)
      .send({ status: 'PUBLISHED' })
      .expect(200);

    // 3. programme.manage ONLY -> can create SCHEDULED (201) & publish (200)
    const manageOnly = await createCustomActor('manage_only', ['programme.manage']);
    const manageSchedRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${manageOnly.token}`)
      .send({
        ...basePayload,
        title: `ManageOnly Scheduled ${uniqueSuffix}`,
        startTime: '2027-04-15T06:30:00.000Z',
        endTime: '2027-04-15T07:00:00.000Z',
        status: 'SCHEDULED',
      })
      .expect(201);
    ownedSessionIds.push(manageSchedRes.body.data.id);
    await db.sessionSpeaker.create({
      data: {
        sessionId: manageSchedRes.body.data.id,
        speakerProfileId: matrixSpeaker.id,
        conferenceEditionId: editionId,
      },
    });

    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${manageSchedRes.body.data.id}/status`)
      .set('Authorization', `Bearer ${manageOnly.token}`)
      .send({ status: 'PUBLISHED' })
      .expect(200);

    // 4. Both publish + manage -> allowed
    const bothActor = await createCustomActor('both_pub_mgr', [
      'programme.session.publish',
      'programme.manage',
    ]);
    const bothSchedRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${bothActor.token}`)
      .send({
        ...basePayload,
        title: `Both Scheduled ${uniqueSuffix}`,
        startTime: '2027-04-15T07:30:00.000Z',
        endTime: '2027-04-15T08:00:00.000Z',
        status: 'SCHEDULED',
      })
      .expect(201);
    ownedSessionIds.push(bothSchedRes.body.data.id);

    // 5. No relevant permissions -> 403
    const noPerms = await createCustomActor('no_perms', []);
    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${noPerms.token}`)
      .send({
        ...basePayload,
        title: `NoPerms Blocked ${uniqueSuffix}`,
        startTime: '2027-04-15T08:30:00.000Z',
        endTime: '2027-04-15T09:00:00.000Z',
        status: 'SCHEDULED',
      })
      .expect(403);

    // 6. Explicit DENY override on programme.session.publish blocks create-as-SCHEDULED & lifecycle publish while keeping DRAFT creation
    const deniedActor = await createCustomActor('deny_pub', [
      'programme.read',
      'programme.session.create',
      'programme.session.publish',
    ]);
    const publishPerm = allPermissions.find((p) => p.code === 'programme.session.publish')!;
    await db.membershipPermissionOverride.create({
      data: {
        membershipId: deniedActor.membership.id,
        permissionId: publishPerm.id,
        conferenceEditionId: editionId,
        effect: 'DENY',
        reason: 'Publish privilege revoked',
      },
    });
    const deniedDraftRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${deniedActor.token}`)
      .send({
        ...basePayload,
        title: `DeniedPub Draft ${uniqueSuffix}`,
        startTime: '2027-04-15T09:30:00.000Z',
        endTime: '2027-04-15T10:00:00.000Z',
        status: 'DRAFT',
      })
      .expect(201);
    ownedSessionIds.push(deniedDraftRes.body.data.id);

    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${deniedActor.token}`)
      .send({
        ...basePayload,
        title: `DeniedPub Scheduled Blocked ${uniqueSuffix}`,
        startTime: '2027-04-15T10:30:00.000Z',
        endTime: '2027-04-15T11:00:00.000Z',
        status: 'SCHEDULED',
      })
      .expect(403);

    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${deniedDraftRes.body.data.id}/status`)
      .set('Authorization', `Bearer ${deniedActor.token}`)
      .send({ status: 'PUBLISHED' })
      .expect(403);
  });
});

