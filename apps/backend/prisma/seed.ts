import 'dotenv/config';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import type { Prisma } from '../src/generated/prisma/client.js';
import { hashPassword } from '../src/modules/auth/password.service.js';
import {
  PERMISSION_REGISTRY,
  STAFF_MINIMAL_DEFAULT_PERMISSIONS,
  syncPermissionRegistry,
} from '../src/modules/authorization/permission-registry.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://')) {
  throw new Error('DATABASE_URL must be configured for PostgreSQL before seeding.');
}

const localAdminEmail = 'admin@conference.local';
const localAdminPassword = 'ConferenceAdmin2026!';
const localDemoParticipants = [
  { email: 'test@email.com', name: 'Test Participant', password: 'test@123', registrationId: 'DEMO-TEST-2027' },
  { email: 'ukanjilal@ignou.ac.in', name: 'Uma', password: 'uma@12345', registrationId: 'DEMO-UMA-2027' },
  { email: 'archana@ignou.ac.in', name: 'Archana', password: 'archana@12345', registrationId: 'DEMO-ARCHANA-2027' },
] as const;
const localDemoSpeaker = {
  email: 'drmohitgarg09@gmail.com',
  name: 'Dr Mohit Garg',
  password: 'mohit@2026',
  registrationId: 'SPEAKER-MOHIT-GARG-2027',
} as const;

export const seedPlatform = async (tx: Prisma.TransactionClient) => {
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

  const permissions = await syncPermissionRegistry(tx);

  const roleDefinitions = [
    {
      code: 'ADMINISTRATOR',
      name: 'Conference Administrator',
      description: 'Administrative permissions scoped to this conference edition.',
      permissionCodes: PERMISSION_REGISTRY.filter((entry) => !entry.deprecated).map((entry) => entry.key),
    },
    {
      code: 'STAFF',
      name: 'Conference Staff',
      description: 'Base staff identity with minimal read-only conference access until explicit permissions are granted.',
      permissionCodes: [...STAFF_MINIMAL_DEFAULT_PERMISSIONS],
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
        'announcement.publish', 'announcement.schedule', 'announcement.archive', 'announcement.analytics.read',
        'notification.campaign.read', 'notification.campaign.create', 'notification.campaign.send', 'notification.campaign.schedule', 'notification.analytics.read'],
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

        const participantRole = await tx.conferenceRole.findUniqueOrThrow({
          where: { conferenceEditionId_code: { conferenceEditionId: seeded.editionId, code: 'PARTICIPANT' } },
          select: { id: true },
        });
        for (const participant of localDemoParticipants) {
          const normalizedEmail = participant.email.toLowerCase();
          const participantPasswordHash = await hashPassword(participant.password);
          const participantUser = await tx.user.upsert({
            where: { normalizedEmail },
            update: {
              email: participant.email,
              name: participant.name,
              passwordHash: participantPasswordHash,
              status: 'ACTIVE',
              emailVerifiedAt: new Date(),
            },
            create: {
              email: participant.email,
              normalizedEmail,
              name: participant.name,
              passwordHash: participantPasswordHash,
              status: 'ACTIVE',
              emailVerifiedAt: new Date(),
            },
          });
          const participantMembership = await tx.conferenceMembership.upsert({
            where: { userId_conferenceEditionId: { userId: participantUser.id, conferenceEditionId: seeded.editionId } },
            update: {
              registrationId: participant.registrationId,
              membershipType: 'PARTICIPANT',
              status: 'ACTIVE',
              joinedAt: new Date(),
            },
            create: {
              userId: participantUser.id,
              conferenceEditionId: seeded.editionId,
              registrationId: participant.registrationId,
              membershipType: 'PARTICIPANT',
              status: 'ACTIVE',
              joinedAt: new Date(),
            },
          });
          await tx.participantProfile.upsert({
            where: { membershipId: participantMembership.id },
            update: { participantCategory: 'PARTICIPANT' },
            create: { membershipId: participantMembership.id, participantCategory: 'PARTICIPANT' },
          });
          await tx.membershipRole.upsert({
            where: { membershipId_conferenceRoleId: { membershipId: participantMembership.id, conferenceRoleId: participantRole.id } },
            update: { conferenceEditionId: seeded.editionId },
            create: {
              membershipId: participantMembership.id,
              conferenceRoleId: participantRole.id,
              conferenceEditionId: seeded.editionId,
            },
          });
        }

        const normalizedSpeakerEmail = localDemoSpeaker.email.toLowerCase();
        const speakerPasswordHash = await hashPassword(localDemoSpeaker.password);
        const speakerUser = await tx.user.upsert({
          where: { normalizedEmail: normalizedSpeakerEmail },
          update: {
            email: localDemoSpeaker.email,
            name: localDemoSpeaker.name,
            passwordHash: speakerPasswordHash,
            status: 'ACTIVE',
            emailVerifiedAt: new Date(),
          },
          create: {
            email: localDemoSpeaker.email,
            normalizedEmail: normalizedSpeakerEmail,
            name: localDemoSpeaker.name,
            passwordHash: speakerPasswordHash,
            status: 'ACTIVE',
            emailVerifiedAt: new Date(),
          },
        });
        const speakerMembership = await tx.conferenceMembership.upsert({
          where: { userId_conferenceEditionId: { userId: speakerUser.id, conferenceEditionId: seeded.editionId } },
          update: {
            registrationId: localDemoSpeaker.registrationId,
            membershipType: 'SPEAKER',
            status: 'ACTIVE',
            joinedAt: new Date(),
          },
          create: {
            userId: speakerUser.id,
            conferenceEditionId: seeded.editionId,
            registrationId: localDemoSpeaker.registrationId,
            membershipType: 'SPEAKER',
            status: 'ACTIVE',
            joinedAt: new Date(),
          },
        });
        const speakerRole = await tx.conferenceRole.findUniqueOrThrow({
          where: { conferenceEditionId_code: { conferenceEditionId: seeded.editionId, code: 'SPEAKER' } },
          select: { id: true },
        });
        await tx.membershipRole.upsert({
          where: { membershipId_conferenceRoleId: { membershipId: speakerMembership.id, conferenceRoleId: participantRole.id } },
          update: { conferenceEditionId: seeded.editionId },
          create: {
            membershipId: speakerMembership.id,
            conferenceRoleId: participantRole.id,
            conferenceEditionId: seeded.editionId,
          },
        });
        await tx.membershipRole.upsert({
          where: { membershipId_conferenceRoleId: { membershipId: speakerMembership.id, conferenceRoleId: speakerRole.id } },
          update: { conferenceEditionId: seeded.editionId },
          create: {
            membershipId: speakerMembership.id,
            conferenceRoleId: speakerRole.id,
            conferenceEditionId: seeded.editionId,
          },
        });
        await tx.speakerProfile.upsert({
          where: { membershipId: speakerMembership.id },
          update: {
            displayName: localDemoSpeaker.name,
            designation: 'Assistant Librarian',
            affiliation: 'IIT Delhi',
            country: 'India',
            status: 'CONFIRMED',
          },
          create: {
            membershipId: speakerMembership.id,
            conferenceEditionId: seeded.editionId,
            displayName: localDemoSpeaker.name,
            designation: 'Assistant Librarian',
            affiliation: 'IIT Delhi',
            country: 'India',
            status: 'CONFIRMED',
          },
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
