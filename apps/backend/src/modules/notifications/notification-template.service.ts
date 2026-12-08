import {
  Prisma,
  type PrismaClient,
  type NotificationCategory,
  type NotificationPriority,
  type NotificationChannel,
} from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';

export interface CreateTemplateInput {
  name: string;
  description?: string | undefined;
  category?: NotificationCategory | undefined;
  title: string;
  body: string;
  defaultPriority?: NotificationPriority | undefined;
  channels?: NotificationChannel[] | undefined;
  deepLink?: string | undefined;
  variables?: string[] | undefined;
}

export interface UpdateTemplateInput {
  name?: string | undefined;
  description?: string | null | undefined;
  category?: NotificationCategory | undefined;
  title?: string | undefined;
  body?: string | undefined;
  defaultPriority?: NotificationPriority | undefined;
  channels?: NotificationChannel[] | undefined;
  deepLink?: string | null | undefined;
  variables?: string[] | undefined;
}

export class NotificationTemplateService {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Lists notification templates available for a given conference edition (including global templates).
   */
  async listTemplates(editionId: string, category?: NotificationCategory) {
    const where: Prisma.NotificationTemplateWhereInput = {
      OR: [{ conferenceEditionId: editionId }, { conferenceEditionId: null }],
      ...(category ? { category } : {}),
    };

    return this.prisma.notificationTemplate.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }],
    });
  }

  /**
   * Retrieves a single template by ID.
   */
  async getTemplate(templateId: string, editionId: string) {
    const template = await this.prisma.notificationTemplate.findFirst({
      where: {
        id: templateId,
        OR: [{ conferenceEditionId: editionId }, { conferenceEditionId: null }],
      },
    });

    if (!template) {
      throw new AppError('Notification template not found', 404, 'NOT_FOUND');
    }

    return template;
  }

  /**
   * Creates a new notification template for a conference edition.
   */
  async createTemplate(editionId: string, input: CreateTemplateInput) {
    return this.prisma.notificationTemplate.create({
      data: {
        conferenceEditionId: editionId,
        name: input.name,
        description: input.description ?? null,
        category: input.category ?? 'GENERAL',
        title: input.title,
        body: input.body,
        defaultPriority: input.defaultPriority ?? 'NORMAL',
        channels: input.channels && input.channels.length > 0 ? input.channels : ['PUSH', 'IN_APP'],
        deepLink: input.deepLink ?? null,
        variables: input.variables ? (input.variables as Prisma.InputJsonValue) : Prisma.JsonNull,
      },
    });
  }

  /**
   * Updates an existing template.
   */
  async updateTemplate(templateId: string, editionId: string, input: UpdateTemplateInput) {
    const existing = await this.prisma.notificationTemplate.findFirst({
      where: { id: templateId, conferenceEditionId: editionId },
    });

    if (!existing) {
      throw new AppError('Notification template not found or cannot be modified', 404, 'NOT_FOUND');
    }

    return this.prisma.notificationTemplate.update({
      where: { id: templateId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.body !== undefined ? { body: input.body } : {}),
        ...(input.defaultPriority !== undefined ? { defaultPriority: input.defaultPriority } : {}),
        ...(input.channels !== undefined ? { channels: input.channels } : {}),
        ...(input.deepLink !== undefined ? { deepLink: input.deepLink } : {}),
        ...(input.variables !== undefined
          ? { variables: input.variables as Prisma.InputJsonValue }
          : {}),
      },
    });
  }

  /**
   * Deletes a template.
   */
  async deleteTemplate(templateId: string, editionId: string) {
    const existing = await this.prisma.notificationTemplate.findFirst({
      where: { id: templateId, conferenceEditionId: editionId },
    });

    if (!existing) {
      throw new AppError('Notification template not found or cannot be deleted', 404, 'NOT_FOUND');
    }

    await this.prisma.notificationTemplate.delete({
      where: { id: templateId },
    });

    return { success: true, deletedId: templateId };
  }

  /**
   * Safely interpolates placeholders in template text (e.g. {{participantName}}).
   */
  renderText(text: string, variables: Record<string, string | number | undefined | null>): string {
    if (!text) return '';
    return text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
      const val = variables[key];
      if (val !== undefined && val !== null) {
        return String(val);
      }
      return match; // Keep unresolved tokens visible or unreplaced
    });
  }
}
