import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';
import { env } from '../../config/env.js';

export function createPrismaClient(databaseUrl: string): PrismaClient {
  const adapter = new PrismaPg({ connectionString: databaseUrl });
  return new PrismaClient({ adapter });
}

let singleton: PrismaClient | undefined;

export function getPrismaClient(): PrismaClient {
  singleton ??= createPrismaClient(env.DATABASE_URL);
  return singleton;
}

export const prisma = getPrismaClient();
