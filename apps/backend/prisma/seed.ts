import 'dotenv/config';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import type { Prisma } from '../src/generated/prisma/client.js';
import { hashPassword } from '../src/modules/auth/password.service.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://')) {
  throw new Error('DATABASE_URL must be configured for PostgreSQL before seeding.');
}

const localAdminEmail = 'admin@conference.local';
const localAdminPassword = 'ConferenceAdmin2026!';

const permissionDefinitions = [
  ['conference.read', 'Read conference information within an authorized edition.'],
  ['conference.update', 'Update conference information within an authorized edition.'],
  ['conference.manage', 'Legacy alias for conference.update.'],
  ['participant.read', 'Read participant records within an authorized edition.'],
  ['participant.create', 'Create administrator-invited participant identities and memberships.'],
  ['participant.update', 'Update participant records within an authorized edition.'],
  ['participant.suspend', 'Suspend participant memberships within an authorized edition.'],
  ['participant.revoke', 'Revoke a participant membership within an authorized edition.'],
  ['profile.read', 'Read the current membership profile.'],
  ['profile.update', 'Update the current membership profile.'],
  ['participant.profile.read.own', 'Legacy alias for profile.read.'],
  ['membership.manage', 'Manage memberships within an authorized edition.'],
  ['invitation.create', 'Issue activation invitations for memberships in an authorized edition.'],
  ['invitation.revoke', 'Revoke activation invitations in an authorized edition.'],
  ['speaker.read', 'Read speaker information within an authorized edition.'],
  ['speaker.create', 'Create speaker profiles within an authorized edition.'],
  ['speaker.update', 'Update speaker profiles within an authorized edition.'],
  ['speaker.status.manage', 'Manage speaker lifecycle status within an authorized edition.'],
  ['speaker.manage', 'Manage speakers within an authorized edition.'],
  ['programme.read', 'Read programme schedule, tracks, venues, and sessions within an authorized edition.'],
  ['programme.track.manage', 'Manage programme tracks within an authorized edition.'],
  ['programme.venue.manage', 'Manage programme venues and rooms within an authorized edition.'],
  ['programme.session.create', 'Create programme sessions within an authorized edition.'],
  ['programme.session.update', 'Update programme sessions within an authorized edition.'],
  ['programme.session.publish', 'Publish or schedule programme sessions within an authorized edition.'],
  ['programme.speaker.assign', 'Assign speakers to programme sessions within an authorized edition.'],
  ['programme.schedule.read.own', 'Read the current speaker membership’s own programme schedule.'],
  ['programme.manage', 'Full administrative management of the conference programme.'],
  ['venue.read', 'Read venue directory and location hierarchy within an authorized edition.'],
  ['venue.manage', 'Create and manage venues within an authorized edition.'],
  ['building.read', 'Read building directory within an authorized edition.'],
  ['building.manage', 'Create and manage venue buildings within an authorized edition.'],
  ['room.read', 'Read room directory within an authorized edition.'],
  ['room.manage', 'Create and manage rooms within an authorized edition.'],
  ['facility.read', 'Read venue facilities within an authorized edition.'],
  ['facility.manage', 'Create and manage venue facilities within an authorized edition.'],
  ['agenda.read', 'Read the conference agenda.'],
  ['agenda.manage', 'Manage agenda items within an authorized edition.'],
  ['schedule.personal.manage', 'Manage the current participant personal schedule.'],
  ['announcement.read', 'Read conference announcements.'],
  ['announcement.admin.read', 'Read announcement management records within an authorized edition.'],
  ['announcement.manage', 'Manage conference announcements.'],
  ['announcement.create', 'Create conference announcements.'],
  ['announcement.update', 'Edit draft conference announcements.'],
  ['announcement.publish', 'Publish conference announcements immediately.'],
  ['announcement.schedule', 'Schedule or reschedule conference announcements.'],
  ['announcement.archive', 'Archive published conference announcements.'],
  ['announcement.analytics.read', 'Read aggregate announcement readership analytics.'],
  ['announcement.target.admin', 'Target conference administrative audiences with announcements.'],
  ['attendance.read', 'Read attendance records within an authorized edition.'],
  ['attendance.manage', 'Manage attendance records within an authorized edition.'],
  ['attendance.scan', 'Record attendance scans within an authorized edition.'],
  ['attendance.event.read', 'Read event check-in records within an authorized edition.'],
  ['attendance.event.checkin', 'Check participants in at the conference venue.'],
  ['attendance.event.checkout', 'Check participants out of the conference venue.'],
  ['attendance.session.read', 'Read session attendance within an authorized edition.'],
  ['attendance.session.mark', 'Mark attendance for eligible published sessions.'],
  ['attendance.correct', 'Correct attendance records with a reason and audit history.'],
  ['attendance.report.read', 'Read aggregate attendance reports.'],
  ['transport.read', 'Read conference transport information.'],
  ['transport.manage', 'Manage conference transport information.'],
  ['transport.request.create', 'Create and cancel transport requests for the current active membership.'],
  ['transport.request.manage', 'Review and manage conference transport requests.'],
  ['transport.route.manage', 'Manage transport locations, routes, and route stops.'],
  ['transport.vehicle.manage', 'Manage conference transport vehicles.'],
  ['transport.vehicle.read', 'Read vehicle details required for transport operations.'],
  ['transport.driver.manage', 'Manage restricted transport driver information.'],
  ['transport.driver.read', 'Read driver contact details for authorized dispatch operations.'],
  ['transport.trip.manage', 'Schedule trips and assign vehicles and drivers.'],
  ['transport.allocation.manage', 'Allocate requests and read passenger manifests.'],
  ['transport.operations.manage', 'Record transport operations, boarding, no-shows, and trip status.'],
  ['transport.report.read', 'Read conference transport operational reports.'],
  ['volunteer.read', 'Read volunteer records, teams, duties, shifts, and schedules within an authorized edition.'],
  ['volunteer.manage', 'Full administrative management of conference volunteers and operations.'],
  ['volunteer.team.manage', 'Create and manage volunteer teams and team memberships.'],
  ['volunteer.duty.manage', 'Create and manage volunteer duty definitions.'],
  ['volunteer.shift.manage', 'Schedule and manage volunteer shifts.'],
  ['volunteer.assignment.manage', 'Assign, reassign, and cancel volunteer shift allocations.'],
  ['volunteer.schedule.read', 'Read volunteer schedules and operational shifts.'],
  ['volunteer.assignment.respond', 'Confirm or decline volunteer shift assignments.'],
  ['volunteer.attendance.manage', 'Record and correct volunteer shift attendance.'],
  ['volunteer.report.read', 'Read volunteer operational and coverage reports.'],
  ['volunteer.task.read', 'Read assigned volunteer tasks.'],
  ['role.read', 'Read roles and role assignments within an authorized edition.'],
  ['role.manage', 'Manage roles and role assignments within an authorized edition.'],
  ['audit.read', 'Read audit records within an authorized tenant scope.'],
  ['report.read', 'Read conference reports within an authorized edition.'],
  ['settings.manage', 'Manage conference settings within an authorized edition.'],
  ['participant.directory.read', 'Read an explicitly enabled participant directory.'],
  ['directory.read', 'Read an explicitly enabled public directory.'],
] as const;

const seedPlatform = async (tx: Prisma.TransactionClient) => {
  const organization = await tx.organization.upsert({
    where: { slug: 'ignou' },
    update: { name: 'Indira Gandhi National Open University', website: 'https://www.ignou.ac.in' },
    create: {
      name: 'Indira Gandhi National Open University',
      slug: 'ignou',
      website: 'https://www.ignou.ac.in',
      status: 'ACTIVE',
    },
  });

  const series = await tx.conferenceSeries.upsert({
    where: { organizationId_slug: { organizationId: organization.id, slug: 'innovation-information-conclave' } },
    update: { name: 'Innovation Information Conclave', status: 'ACTIVE' },
    create: {
      organizationId: organization.id,
      name: 'Innovation Information Conclave',
      slug: 'innovation-information-conclave',
      status: 'ACTIVE',
    },
  });

  const edition = await tx.conferenceEdition.upsert({
    where: { conferenceSeriesId_editionCode: { conferenceSeriesId: series.id, editionCode: 'IIIC-2027' } },
    update: {
      name: 'IGNOU Innovation Information Conclave 2027',
      year: 2027,
      startDate: new Date('2027-01-12T00:00:00.000Z'),
      endDate: new Date('2027-01-14T00:00:00.000Z'),
      timezone: 'Asia/Kolkata',
      status: 'SCHEDULED',
    },
    create: {
      organizationId: organization.id,
      conferenceSeriesId: series.id,
      name: 'IGNOU Innovation Information Conclave 2027',
      editionCode: 'IIIC-2027',
      year: 2027,
      startDate: new Date('2027-01-12T00:00:00.000Z'),
      endDate: new Date('2027-01-14T00:00:00.000Z'),
      timezone: 'Asia/Kolkata',
      status: 'SCHEDULED',
    },
  });

  const permissions = new Map<string, string>();
  for (const [code, description] of permissionDefinitions) {
    const permission = await tx.permission.upsert({
      where: { code },
      update: { description },
      create: { code, description },
    });
    permissions.set(code, permission.id);
  }

  const roleDefinitions = [
    {
      code: 'ADMINISTRATOR',
      name: 'Conference Administrator',
      description: 'Administrative permissions scoped to this conference edition.',
      permissionCodes: permissionDefinitions.map(([code]) => code).filter((code) =>
        code !== 'conference.manage' && code !== 'participant.profile.read.own'
        && code !== 'participant.directory.read' && code !== 'directory.read'),
    },
    {
      code: 'PARTICIPANT',
      name: 'Participant',
      description: 'Participant access scoped to an active membership in this edition.',
      permissionCodes: ['conference.read', 'profile.read', 'profile.update', 'agenda.read', 'schedule.personal.manage',
        'announcement.read', 'transport.request.create'],
    },
    {
      code: 'VOLUNTEER',
      name: 'Volunteer',
      description: 'Volunteer access scoped to this conference edition.',
      permissionCodes: ['conference.read', 'attendance.read', 'attendance.scan', 'attendance.event.read', 'attendance.event.checkin', 'attendance.event.checkout', 'attendance.session.read', 'attendance.session.mark', 'attendance.report.read', 'announcement.read', 'transport.read', 'volunteer.task.read', 'volunteer.schedule.read', 'volunteer.assignment.respond'],
    },
    {
      code: 'ORGANIZER',
      name: 'Programme Organizer',
      description: 'Full programme management within this conference edition.',
      permissionCodes: ['programme.manage', 'venue.read', 'building.read', 'room.read', 'facility.read', 'announcement.read', 'announcement.admin.read', 'announcement.create', 'announcement.update',
        'announcement.publish', 'announcement.schedule', 'announcement.archive', 'announcement.analytics.read'],
    },
    {
      code: 'TRANSPORT_OPERATOR',
      name: 'Transport Operator',
      description: 'Dispatch transport trips and manage passenger operations in this edition.',
      permissionCodes: ['transport.read', 'transport.request.manage', 'transport.route.manage', 'transport.vehicle.read', 'transport.driver.read', 'transport.trip.manage', 'transport.allocation.manage', 'transport.operations.manage', 'transport.report.read'],
    },
    {
      code: 'TRACK_CHAIR',
      name: 'Track Chair',
      description: 'Manage only programme tracks assigned to this membership.',
      permissionCodes: ['programme.read', 'programme.session.update', 'programme.speaker.assign'],
    },
    {
      code: 'SPEAKER',
      name: 'Speaker',
      description: 'Read the speaker’s own assigned programme schedule.',
      permissionCodes: ['programme.schedule.read.own', 'announcement.read'],
    },
  ] as const;

  for (const definition of roleDefinitions) {
    const role = await tx.conferenceRole.upsert({
      where: { conferenceEditionId_code: { conferenceEditionId: edition.id, code: definition.code } },
      update: {
        name: definition.name,
        description: definition.description,
        isSystemRole: true,
        isActive: true,
      },
      create: {
        conferenceEditionId: edition.id,
        name: definition.name,
        code: definition.code,
        description: definition.description,
        isSystemRole: true,
        isActive: true,
      },
    });

    for (const code of definition.permissionCodes) {
      const permissionId = permissions.get(code);
      if (!permissionId) throw new Error(`Seed permission is missing: ${code}`);

      await tx.rolePermission.upsert({
        where: { conferenceRoleId_permissionId: { conferenceRoleId: role.id, permissionId } },
        update: { conferenceEditionId: edition.id },
        create: { conferenceRoleId: role.id, permissionId, conferenceEditionId: edition.id },
      });
    }
    // Seed grants are additive so a rerun never removes edition-specific or
    // customized grants attached to a system role.
  }

  return { organizationId: organization.id, seriesId: series.id, editionId: edition.id };
};

export async function seedPlatformData(client?: PrismaClient, options: { createDevelopmentAdmin?: boolean } = {}) {
  const ownsClient = client === undefined;
  const activeClient = client ?? new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  try {
    return await activeClient.$transaction(async (tx) => {
      const seeded = await seedPlatform(tx);
      if (options.createDevelopmentAdmin) {
        const host = new URL(databaseUrl!).hostname.toLowerCase();
        if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(host)) {
          throw new Error('The development admin seed is only allowed for a local PostgreSQL database.');
        }
        const passwordHash = await hashPassword(localAdminPassword);
        const user = await tx.user.upsert({
          where: { normalizedEmail: localAdminEmail },
          // Preserve credentials and account state when the local seed is rerun.
          update: {},
          create: {
            email: localAdminEmail,
            normalizedEmail: localAdminEmail,
            name: 'Local Development Administrator',
            passwordHash,
            status: 'ACTIVE',
            emailVerifiedAt: new Date(),
          },
        });
        const membership = await tx.conferenceMembership.upsert({
          where: { userId_conferenceEditionId: { userId: user.id, conferenceEditionId: seeded.editionId } },
          update: { registrationId: 'DEV-ADMIN-2027', membershipType: 'ADMINISTRATOR', status: 'ACTIVE', joinedAt: new Date() },
          create: {
            userId: user.id,
            conferenceEditionId: seeded.editionId,
            registrationId: 'DEV-ADMIN-2027',
            membershipType: 'ADMINISTRATOR',
            status: 'ACTIVE',
            joinedAt: new Date(),
          },
        });
        const administratorRole = await tx.conferenceRole.findUniqueOrThrow({
          where: { conferenceEditionId_code: { conferenceEditionId: seeded.editionId, code: 'ADMINISTRATOR' } },
          select: { id: true },
        });
        await tx.membershipRole.upsert({
          where: { membershipId_conferenceRoleId: { membershipId: membership.id, conferenceRoleId: administratorRole.id } },
          update: { conferenceEditionId: seeded.editionId },
          create: { membershipId: membership.id, conferenceRoleId: administratorRole.id, conferenceEditionId: seeded.editionId },
        });
      }
      return seeded;
    });
  } finally {
    if (ownsClient) await activeClient.$disconnect();
  }
}

if (process.argv[1]?.toLowerCase().endsWith('seed.ts')) {
  const createDevelopmentAdmin = process.env.NODE_ENV === 'development';
  seedPlatformData(undefined, { createDevelopmentAdmin })
    .then(() => console.info(createDevelopmentAdmin
      ? 'Conference reference data and local development admin seeded.'
      : 'Conference platform reference data seeded.'))
    .catch((error: unknown) => {
      const errorCode = error && typeof error === 'object' && 'code' in error ? String(error.code) : 'unknown';
      console.error(`Conference platform seed failed (code: ${errorCode}).`);
      process.exitCode = 1;
    });
}
