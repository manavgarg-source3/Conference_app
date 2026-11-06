import type { PrismaClient } from '../../src/generated/prisma/client.js';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { DatabaseService } from '../../src/infrastructure/database/database.service.js';
import { createPrismaClient, getPrismaClient, prisma } from '../../src/infrastructure/database/prisma.js';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl?.startsWith('postgresql://') || !testDatabaseUrl.includes('/conference_platform_test')) {
  throw new Error('Integration tests require the dedicated conference_platform_test database.');
}

describe('database readiness', () => {
  const testClient = createPrismaClient(testDatabaseUrl);
  const testDatabase = new DatabaseService(testClient);

  beforeAll(async () => {
    await testDatabase.connect();
  });

  afterAll(async () => {
    await testDatabase.disconnect();
  });

  it('creates one managed application client per process', () => {
    expect(getPrismaClient()).toBe(prisma);
  });

  it('connects to real PostgreSQL and reports readiness', async () => {
    await expect(testDatabase.isReady()).resolves.toBe(true);
    const response = await request(createApp(testDatabase)).get('/api/v1/ready').expect(200);
    expect(response.body).toMatchObject({
      success: true,
      message: 'Service ready',
      data: { dependencies: { database: 'available' } },
    });
  });

  it('returns a safe unavailable response when the database query fails', async () => {
    const failedClient = {
      $queryRaw: vi.fn().mockRejectedValue(new Error('private database path and credential detail')),
    } as unknown as PrismaClient;
    const response = await request(createApp(new DatabaseService(failedClient)))
      .get('/api/v1/ready')
      .expect(503);

    expect(response.body).toMatchObject({
      success: false,
      message: 'Service dependencies are unavailable',
      error: { code: 'DEPENDENCY_UNAVAILABLE' },
    });
    expect(JSON.stringify(response.body)).not.toContain('private database path');
  });
});
