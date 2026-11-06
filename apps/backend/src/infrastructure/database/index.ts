import { DatabaseService } from './database.service.js';
import { prisma } from './prisma.js';

export { DatabaseService, prisma };
export const databaseService = new DatabaseService(prisma);
