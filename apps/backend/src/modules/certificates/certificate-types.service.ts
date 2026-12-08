import type { CertificateRecipientType, Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import {
  assertPermissions,
  type AuthorizationContext,
} from '../authorization/authorization.service.js';
import type {
  ParsedCreateCertificateType,
  ParsedUpdateCertificateType,
} from './certificate-validation.js';

export type EligibilityRuleType =
  | 'ACTIVE_MEMBERSHIP'
  | 'EVENT_CHECKED_IN'
  | 'MIN_ATTENDANCE_PERCENTAGE'
  | 'SPEAKER_CONFIRMED'
  | 'SPEAKER_ASSIGNED_PUBLISHED_SESSION'
  | 'SESSION_CHAIR_ASSIGNED'
  | 'VOLUNTEER_ACTIVE'
  | 'VOLUNTEER_SHIFT_COMPLETED'
  | 'ORGANIZER_ROLE';

export interface EligibilityRuleConfig {
  type: EligibilityRuleType;
  minPercent?: number;
}

export interface EligibilityPolicyConfig {
  mode: 'ALL' | 'ANY';
  rules: EligibilityRuleConfig[];
}

const DEFAULT_CERTIFICATE_TYPES: Array<{
  code: string;
  name: string;
  description: string;
  applicableRecipientTypes: CertificateRecipientType[];
  eligibilityPolicy: EligibilityPolicyConfig;
  allowMultipleIssuances: boolean;
  allowReissue: boolean;
}> = [
  {
    code: 'PARTICIPATION',
    name: 'Certificate of Participation',
    description: 'Awarded to registered, active conference participants who attended the edition.',
    applicableRecipientTypes: ['PARTICIPANT'],
    eligibilityPolicy: {
      mode: 'ALL',
      rules: [{ type: 'ACTIVE_MEMBERSHIP' }],
    },
    allowMultipleIssuances: false,
    allowReissue: true,
  },
  {
    code: 'SPEAKER',
    name: 'Speaker Certificate',
    description: 'Awarded to confirmed speakers assigned to published programme sessions.',
    applicableRecipientTypes: ['SPEAKER'],
    eligibilityPolicy: {
      mode: 'ALL',
      rules: [
        { type: 'ACTIVE_MEMBERSHIP' },
        { type: 'SPEAKER_CONFIRMED' },
        { type: 'SPEAKER_ASSIGNED_PUBLISHED_SESSION' },
      ],
    },
    allowMultipleIssuances: false,
    allowReissue: true,
  },
  {
    code: 'SESSION_CHAIR',
    name: 'Session Chair Certificate',
    description: 'Awarded to track chairs and session moderators leading published sessions.',
    applicableRecipientTypes: ['SESSION_CHAIR'],
    eligibilityPolicy: {
      mode: 'ALL',
      rules: [{ type: 'ACTIVE_MEMBERSHIP' }, { type: 'SESSION_CHAIR_ASSIGNED' }],
    },
    allowMultipleIssuances: false,
    allowReissue: true,
  },
  {
    code: 'VOLUNTEER',
    name: 'Volunteer Certificate',
    description: 'Awarded to active conference volunteers supporting edition operations.',
    applicableRecipientTypes: ['VOLUNTEER'],
    eligibilityPolicy: {
      mode: 'ALL',
      rules: [{ type: 'ACTIVE_MEMBERSHIP' }, { type: 'VOLUNTEER_ACTIVE' }],
    },
    allowMultipleIssuances: false,
    allowReissue: true,
  },
  {
    code: 'ORGANIZER',
    name: 'Organizer Certificate',
    description: 'Awarded to conference organizers and administrators.',
    applicableRecipientTypes: ['ORGANIZER'],
    eligibilityPolicy: {
      mode: 'ALL',
      rules: [{ type: 'ACTIVE_MEMBERSHIP' }, { type: 'ORGANIZER_ROLE' }],
    },
    allowMultipleIssuances: false,
    allowReissue: true,
  },
  {
    code: 'APPRECIATION',
    name: 'Certificate of Appreciation',
    description: 'Flexible recognition certificate for any active conference member.',
    applicableRecipientTypes: ['PARTICIPANT', 'SPEAKER', 'VOLUNTEER', 'SESSION_CHAIR', 'ORGANIZER'],
    eligibilityPolicy: {
      mode: 'ALL',
      rules: [{ type: 'ACTIVE_MEMBERSHIP' }],
    },
    allowMultipleIssuances: true,
    allowReissue: true,
  },
];

export class CertificateTypesService {
  constructor(private readonly prisma: PrismaClient) {}

  async ensureDefaultTypesForEdition(organizationId: string, conferenceEditionId: string) {
    const existingCount = await this.prisma.certificateTypeConfig.count({
      where: { conferenceEditionId },
    });
    if (existingCount > 0) return;

    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`cert_types_seed:${conferenceEditionId}`}))`;
      const count = await tx.certificateTypeConfig.count({ where: { conferenceEditionId } });
      if (count > 0) return;

      for (const def of DEFAULT_CERTIFICATE_TYPES) {
        await tx.certificateTypeConfig.create({
          data: {
            organizationId,
            conferenceEditionId,
            code: def.code,
            name: def.name,
            description: def.description,
            applicableRecipientTypes: def.applicableRecipientTypes,
            eligibilityPolicy: def.eligibilityPolicy as unknown as Prisma.InputJsonValue,
            isActive: true,
            allowMultipleIssuances: def.allowMultipleIssuances,
            allowReissue: def.allowReissue,
          },
        });
      }
    });
  }

  async listTypes(context: AuthorizationContext, activeOnly = false) {
    assertPermissions(
      context,
      ['certificate.template.read', 'certificate.template.manage', 'certificate.issue'],
      'ANY'
    );
    await this.ensureDefaultTypesForEdition(context.organizationId, context.conferenceEditionId);

    return this.prisma.certificateTypeConfig.findMany({
      where: {
        conferenceEditionId: context.conferenceEditionId,
        ...(activeOnly ? { isActive: true } : {}),
      },
      include: {
        defaultTemplate: {
          select: { id: true, title: true, status: true },
        },
      },
      orderBy: [{ createdAt: 'asc' }],
    });
  }

  async createType(
    context: AuthorizationContext,
    input: ParsedCreateCertificateType
  ) {
    assertPermissions(context, ['certificate.template.manage', 'certificate.settings.manage'], 'ANY');
    const { organizationId, conferenceEditionId, userId } = context;

    const code = input.code.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');

    const created = await this.prisma.$transaction(async (tx) => {
      if (input.defaultTemplateId) {
        const tpl = await tx.certificateTemplate.findFirst({
          where: { id: input.defaultTemplateId, conferenceEditionId },
          select: { id: true },
        });
        if (!tpl) {
          throw new AppError('Default template not found in this conference edition.', 404, 'TEMPLATE_NOT_FOUND');
        }
      }

      const existing = await tx.certificateTypeConfig.findUnique({
        where: { conferenceEditionId_code: { conferenceEditionId, code } },
        select: { id: true },
      });
      if (existing) {
        throw new AppError(`Certificate type "${code}" already exists in this edition.`, 409, 'DUPLICATE_CERTIFICATE_TYPE');
      }

      const row = await tx.certificateTypeConfig.create({
        data: {
          organizationId,
          conferenceEditionId,
          code,
          name: input.name.trim(),
          description: input.description?.trim() || null,
          applicableRecipientTypes: input.applicableRecipientTypes,
          defaultTemplateId: input.defaultTemplateId ?? null,
          eligibilityPolicy: input.eligibilityPolicy as unknown as Prisma.InputJsonValue,
          isActive: input.isActive ?? true,
          allowMultipleIssuances: input.allowMultipleIssuances ?? false,
          allowReissue: input.allowReissue ?? true,
        },
        include: {
          defaultTemplate: { select: { id: true, title: true, status: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          conferenceEditionId,
          actorUserId: userId,
          action: 'certificate.type.create',
          entityType: 'CertificateTypeConfig',
          entityId: row.id,
          metadata: { code: row.code, name: row.name },
        },
      });

      return row;
    });

    return created;
  }

  async updateType(
    context: AuthorizationContext,
    typeId: string,
    input: ParsedUpdateCertificateType
  ) {
    assertPermissions(context, ['certificate.template.manage', 'certificate.settings.manage'], 'ANY');
    const { organizationId, conferenceEditionId, userId } = context;

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.certificateTypeConfig.findFirst({
        where: { id: typeId, conferenceEditionId },
      });
      if (!existing) {
        throw new AppError('Certificate type not found.', 404, 'CERTIFICATE_TYPE_NOT_FOUND');
      }

      if (input.defaultTemplateId) {
        const tpl = await tx.certificateTemplate.findFirst({
          where: { id: input.defaultTemplateId, conferenceEditionId },
          select: { id: true },
        });
        if (!tpl) {
          throw new AppError('Default template not found in this conference edition.', 404, 'TEMPLATE_NOT_FOUND');
        }
      }

      const updated = await tx.certificateTypeConfig.update({
        where: { id: existing.id },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.applicableRecipientTypes !== undefined
            ? { applicableRecipientTypes: input.applicableRecipientTypes }
            : {}),
          ...(input.defaultTemplateId !== undefined
            ? { defaultTemplateId: input.defaultTemplateId }
            : {}),
          ...(input.eligibilityPolicy !== undefined
            ? { eligibilityPolicy: input.eligibilityPolicy as unknown as Prisma.InputJsonValue }
            : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(input.allowMultipleIssuances !== undefined
            ? { allowMultipleIssuances: input.allowMultipleIssuances }
            : {}),
          ...(input.allowReissue !== undefined ? { allowReissue: input.allowReissue } : {}),
        },
        include: {
          defaultTemplate: { select: { id: true, title: true, status: true } },
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          conferenceEditionId,
          actorUserId: userId,
          action: 'certificate.type.update',
          entityType: 'CertificateTypeConfig',
          entityId: updated.id,
          metadata: { code: updated.code, isActive: updated.isActive },
        },
      });

      return updated;
    });
  }
}
