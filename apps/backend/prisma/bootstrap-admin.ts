import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword } from '../src/modules/auth/password.service.js';
import { seedPlatform } from './seed.js';

const databaseUrl = process.env.DATABASE_URL;
const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

if (!email && !password) {
  console.info('Admin bootstrap skipped: no bootstrap credentials configured.');
} else if (!email || !password || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
  console.error('Admin bootstrap requires a valid email and a password of at least 8 characters.');
  process.exitCode = 1;
} else if (!databaseUrl?.startsWith('postgresql://')) {
  console.error('Admin bootstrap requires DATABASE_URL.');
  process.exitCode = 1;
} else {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  try {
    const existing = await prisma.user.findUnique({ where: { normalizedEmail: email.toLowerCase() } });
    if (existing) {
      console.info('Admin bootstrap skipped: an account with this email already exists.');
    } else {
      await prisma.$transaction(async (tx) => {
        const seeded = await seedPlatform(tx);
        const normalizedEmail = email.toLowerCase();
        const user = await tx.user.create({
          data: {
            email,
            normalizedEmail,
            name: email.split('@')[0] ?? 'Conference Administrator',
            passwordHash: await hashPassword(password),
            status: 'ACTIVE',
            emailVerifiedAt: new Date(),
          },
        });
        const membership = await tx.conferenceMembership.create({
          data: {
            userId: user.id,
            conferenceEditionId: seeded.editionId,
            registrationId: `ADMIN-${randomUUID().slice(0, 8).toUpperCase()}`,
            membershipType: 'ADMINISTRATOR',
            status: 'ACTIVE',
            joinedAt: new Date(),
          },
        });
        const role = await tx.conferenceRole.findUniqueOrThrow({
          where: { conferenceEditionId_code: { conferenceEditionId: seeded.editionId, code: 'ADMINISTRATOR' } },
          select: { id: true },
        });
        await tx.membershipRole.create({
          data: {
            membershipId: membership.id,
            conferenceRoleId: role.id,
            conferenceEditionId: seeded.editionId,
          },
        });
      });
      console.info('Bootstrap administrator created for the seeded conference edition.');
    }
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : 'unknown';
    console.error(`Admin bootstrap failed (code: ${code}).`);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}
