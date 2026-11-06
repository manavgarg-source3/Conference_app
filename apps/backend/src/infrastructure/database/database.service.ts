import type { PrismaClient } from '../../generated/prisma/client.js';
import { logger } from '../../common/logger/logger.js';

function safeErrorFields(error: unknown): { errorName: string; errorCode?: string } {
  if (!(error instanceof Error)) return { errorName: 'UnknownError' };
  const code = 'code' in error && typeof error.code === 'string' ? error.code : undefined;
  return code ? { errorName: error.name, errorCode: code } : { errorName: error.name };
}

export class DatabaseService {
  constructor(private readonly client: PrismaClient) {}

  async connect(): Promise<void> {
    try {
      await this.client.$connect();
      await this.client.$queryRaw`SELECT 1`;
      logger.info('PostgreSQL database connection established');
    } catch (error) {
      logger.error(safeErrorFields(error), 'Database connection failed');
      throw error;
    }
  }

  async isReady(): Promise<boolean> {
    try {
      await this.client.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      logger.warn(safeErrorFields(error), 'Database readiness check failed');
      return false;
    }
  }

  async disconnect(): Promise<void> {
    try {
      await this.client.$disconnect();
      logger.info('Database connection closed');
    } catch (error) {
      logger.error(safeErrorFields(error), 'Database disconnection failed');
      throw error;
    }
  }
}
