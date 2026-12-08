import type { PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import {
  assertPermissions,
  resolveAuthorizationContext,
  type AuthorizationContext,
} from '../authorization/authorization.service.js';

export interface ParticipantCategoryRecord {
  id: string;
  conferenceEditionId: string;
  name: string;
  code: string;
  description: string | null;
  color: string | null;
  displayOrder: number;
  isActive: boolean;
  participantCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateParticipantCategoryInput {
  name: string;
  code?: string | undefined;
  description?: string | null | undefined;
  color?: string | null | undefined;
  displayOrder?: number | undefined;
  isActive?: boolean | undefined;
}

export interface UpdateParticipantCategoryInput {
  name?: string | undefined;
  description?: string | null | undefined;
  color?: string | null | undefined;
  displayOrder?: number | undefined;
  isActive?: boolean | undefined;
}

function toCategoryCode(value: string): string {
  const normalized = value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return normalized.slice(0, 60) || 'CATEGORY';
}

export class ParticipantCategoryService {
  constructor(private readonly client: PrismaClient) {}

  async list(
    context: AuthorizationContext,
    options: { search?: string | undefined; includeInactive?: boolean | undefined } = {},
  ): Promise<ParticipantCategoryRecord[]> {
    const search = options.search?.trim();
    const rows = await this.client.participantCategory.findMany({
      where: {
        conferenceEditionId: context.conferenceEditionId,
        ...(options.includeInactive ? {} : { isActive: true }),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { code: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: {
          select: { participantProfiles: true },
        },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      conferenceEditionId: row.conferenceEditionId,
      name: row.name,
      code: row.code,
      description: row.description,
      color: row.color,
      displayOrder: row.displayOrder,
      isActive: row.isActive,
      participantCount: row._count.participantProfiles,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }));
  }

  async create(
    context: AuthorizationContext,
    input: CreateParticipantCategoryInput,
  ): Promise<ParticipantCategoryRecord> {
    const name = input.name.trim();
    const code = toCategoryCode(input.code ?? name);

    const created = await this.client.$transaction(async (tx) => {
      const authorization = await resolveAuthorizationContext(tx, context, context.conferenceEditionId);
      assertPermissions(authorization, ['participant.update']);

      const existing = await tx.participantCategory.findFirst({
        where: {
          conferenceEditionId: authorization.conferenceEditionId,
          OR: [
            { code },
            { name: { equals: name, mode: 'insensitive' } },
          ],
        },
        select: { id: true },
      });
      if (existing) {
        throw new AppError(
          'A participant category with this name or code already exists in this conference edition.',
          409,
          'CATEGORY_CONFLICT',
        );
      }

      const category = await tx.participantCategory.create({
        data: {
          conferenceEditionId: authorization.conferenceEditionId,
          name,
          code,
          description: input.description?.trim() || null,
          color: input.color?.trim() || null,
          displayOrder: input.displayOrder ?? 0,
          isActive: input.isActive ?? true,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: authorization.organizationId,
          conferenceEditionId: authorization.conferenceEditionId,
          actorUserId: authorization.userId,
          action: 'participant_category.created',
          entityType: 'ParticipantCategory',
          entityId: category.id,
          metadata: { name: category.name, code: category.code },
        },
      });

      return category;
    });

    return {
      ...created,
      participantCount: 0,
    };
  }

  async update(
    context: AuthorizationContext,
    categoryId: string,
    input: UpdateParticipantCategoryInput,
  ): Promise<ParticipantCategoryRecord> {
    const updated = await this.client.$transaction(async (tx) => {
      const authorization = await resolveAuthorizationContext(tx, context, context.conferenceEditionId);
      assertPermissions(authorization, ['participant.update']);

      const existing = await tx.participantCategory.findFirst({
        where: { id: categoryId, conferenceEditionId: authorization.conferenceEditionId },
      });
      if (!existing) {
        throw new AppError('Participant category was not found in this conference.', 404, 'CATEGORY_NOT_FOUND');
      }

      const nextName = input.name !== undefined ? input.name.trim() : existing.name;
      if (nextName.toLowerCase() !== existing.name.toLowerCase()) {
        const duplicate = await tx.participantCategory.findFirst({
          where: {
            conferenceEditionId: authorization.conferenceEditionId,
            id: { not: categoryId },
            name: { equals: nextName, mode: 'insensitive' },
          },
          select: { id: true },
        });
        if (duplicate) {
          throw new AppError('Another category with this name already exists.', 409, 'CATEGORY_CONFLICT');
        }
      }

      const category = await tx.participantCategory.update({
        where: { id: categoryId },
        data: {
          ...(input.name !== undefined ? { name: nextName } : {}),
          ...(input.description !== undefined ? { description: input.description?.trim() || null } : {}),
          ...(input.color !== undefined ? { color: input.color?.trim() || null } : {}),
          ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
        include: {
          _count: { select: { participantProfiles: true } },
        },
      });

      if (input.name !== undefined && nextName !== existing.name) {
        await tx.participantProfile.updateMany({
          where: { categoryId: category.id },
          data: { participantCategory: nextName },
        });
      }

      await tx.auditLog.create({
        data: {
          organizationId: authorization.organizationId,
          conferenceEditionId: authorization.conferenceEditionId,
          actorUserId: authorization.userId,
          action: 'participant_category.updated',
          entityType: 'ParticipantCategory',
          entityId: category.id,
          metadata: { fields: Object.keys(input).sort(), isActive: category.isActive },
        },
      });

      return category;
    });

    return {
      id: updated.id,
      conferenceEditionId: updated.conferenceEditionId,
      name: updated.name,
      code: updated.code,
      description: updated.description,
      color: updated.color,
      displayOrder: updated.displayOrder,
      isActive: updated.isActive,
      participantCount: updated._count.participantProfiles,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    };
  }

  async delete(context: AuthorizationContext, categoryId: string): Promise<void> {
    await this.client.$transaction(async (tx) => {
      const authorization = await resolveAuthorizationContext(tx, context, context.conferenceEditionId);
      assertPermissions(authorization, ['participant.update']);

      const existing = await tx.participantCategory.findFirst({
        where: { id: categoryId, conferenceEditionId: authorization.conferenceEditionId },
        include: { _count: { select: { participantProfiles: true } } },
      });
      if (!existing) {
        throw new AppError('Participant category was not found in this conference.', 404, 'CATEGORY_NOT_FOUND');
      }

      const assignedByName = await tx.participantProfile.count({
        where: {
          membership: { conferenceEditionId: authorization.conferenceEditionId },
          OR: [
            { categoryId: existing.id },
            { participantCategory: existing.name },
            { participantCategory: existing.code },
          ],
        },
      });

      if (existing._count.participantProfiles > 0 || assignedByName > 0) {
        throw new AppError(
          'This category is assigned to existing participants and cannot be deleted. Deactivate it instead.',
          409,
          'CATEGORY_IN_USE',
        );
      }

      await tx.participantCategory.delete({ where: { id: categoryId } });

      await tx.auditLog.create({
        data: {
          organizationId: authorization.organizationId,
          conferenceEditionId: authorization.conferenceEditionId,
          actorUserId: authorization.userId,
          action: 'participant_category.deleted',
          entityType: 'ParticipantCategory',
          entityId: existing.id,
          metadata: { name: existing.name, code: existing.code },
        },
      });
    });
  }
}
