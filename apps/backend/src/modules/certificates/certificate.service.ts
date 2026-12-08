import type { z } from 'zod';
import {
  Prisma,
  type CertificateAssetKind,
  type CertificateTemplateStatus,
  type PrismaClient,
} from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import {
  assertPermissions,
  type AuthorizationContext,
} from '../authorization/authorization.service.js';
import {
  CERTIFICATE_FIELD_REGISTRY,
  resolvePreviewFieldValues,
} from './certificate-field-registry.js';
import { CERTIFICATE_FONT_REGISTRY } from './certificate-fonts.js';
import {
  readCertificateAssetFile,
  storeCertificateAssetFile,
  validateCertificateImageBytes,
} from './certificate-image-storage.js';
import { renderCertificatePreviewPdf } from './certificate-pdf-renderer.service.js';
import {
  certificateFieldSchema,
  type CertificateFieldConfig,
  type createCertificateTemplateSchema,
  type listCertificateTemplatesQuerySchema,
  type previewCertificatePdfSchema,
  type updateCertificateSettingsSchema,
  type updateCertificateTemplateSchema,
} from './certificate-validation.js';

export type ParsedCreateTemplate = z.infer<typeof createCertificateTemplateSchema>;
export type ParsedUpdateTemplate = z.infer<typeof updateCertificateTemplateSchema>;
export type ParsedListTemplatesQuery = z.infer<typeof listCertificateTemplatesQuerySchema>;
export type ParsedPreviewCertificatePdf = z.infer<typeof previewCertificatePdfSchema>;
export type ParsedUpdateCertificateSettings = z.infer<typeof updateCertificateSettingsSchema>;

const ASSET_SELECT = {
  id: true,
  kind: true,
  originalFilename: true,
  mimeType: true,
  byteSize: true,
  widthPx: true,
  heightPx: true,
  sha256: true,
  createdAt: true,
} as const;

const USER_SUMMARY_SELECT = {
  id: true,
  name: true,
  email: true,
} as const;

export class CertificateService {
  constructor(private readonly client: PrismaClient) {}

  getFieldRegistry() {
    return CERTIFICATE_FIELD_REGISTRY;
  }

  getFonts() {
    return CERTIFICATE_FONT_REGISTRY;
  }

  async getOverview(context: AuthorizationContext) {
    assertPermissions(context, ['certificate.template.read', 'certificate.template.manage'], 'ANY');
    const { conferenceEditionId } = context;

    const [groupedCounts, settings, issuedCount] = await Promise.all([
      this.client.certificateTemplate.groupBy({
        by: ['status'],
        where: { conferenceEditionId },
        _count: { _all: true },
      }),
      this.client.certificateSettings.findUnique({
        where: { conferenceEditionId },
        select: {
          authorityName: true,
          authorityTitle: true,
          organizationName: true,
          signerName: true,
          signerDesignation: true,
        },
      }),
      this.client.certificate.count({
        where: { conferenceEditionId, status: 'ISSUED' },
      }),
    ]);

    const byStatus: Record<CertificateTemplateStatus, number> = {
      DRAFT: 0,
      ACTIVE: 0,
      INACTIVE: 0,
      ARCHIVED: 0,
    };
    for (const row of groupedCounts) {
      byStatus[row.status] = row._count._all;
    }

    const totalTemplates =
      byStatus.DRAFT + byStatus.ACTIVE + byStatus.INACTIVE + byStatus.ARCHIVED;

    return {
      conferenceEditionId,
      totalTemplates,
      activeTemplates: byStatus.ACTIVE,
      draftTemplates: byStatus.DRAFT,
      inactiveTemplates: byStatus.INACTIVE,
      archivedTemplates: byStatus.ARCHIVED,
      certificatesIssued: issuedCount,
      issuancePhaseSupported: true,
      issuingAuthority: settings
        ? {
            authorityName: settings.authorityName,
            authorityTitle: settings.authorityTitle,
            organizationName: settings.organizationName,
            signerName: settings.signerName,
            signerDesignation: settings.signerDesignation,
            configured: Boolean(
              settings.authorityName || settings.organizationName || settings.signerName
            ),
          }
        : null,
    };
  }

  async listTemplates(context: AuthorizationContext, query: ParsedListTemplatesQuery) {
    assertPermissions(context, ['certificate.template.read', 'certificate.template.manage'], 'ANY');
    const { conferenceEditionId } = context;

    const where: Prisma.CertificateTemplateWhereInput = {
      conferenceEditionId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.q
        ? {
            OR: [
              { title: { contains: query.q, mode: 'insensitive' } },
              { description: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const skip = (query.page - 1) * query.limit;

    const [total, items] = await Promise.all([
      this.client.certificateTemplate.count({ where }),
      this.client.certificateTemplate.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ [query.sortBy]: query.sortOrder }],
        include: {
          createdBy: { select: USER_SUMMARY_SELECT },
          updatedBy: { select: USER_SUMMARY_SELECT },
          versions: {
            orderBy: { versionNumber: 'desc' },
            take: 1,
            include: {
              backgroundAsset: { select: ASSET_SELECT },
            },
          },
        },
      }),
    ]);

    return {
      items: items.map((t) => {
        const latestVersion = t.versions[0] ?? null;
        return {
          id: t.id,
          conferenceEditionId: t.conferenceEditionId,
          title: t.title,
          description: t.description,
          status: t.status,
          currentVersionId: t.currentVersionId,
          activeVersionId: t.activeVersionId,
          latestVersionNumber: t.latestVersionNumber,
          revision: t.revision,
          createdBy: t.createdBy,
          updatedBy: t.updatedBy,
          createdAt: t.createdAt.toISOString(),
          updatedAt: t.updatedAt.toISOString(),
          currentVersion: latestVersion
            ? {
                id: latestVersion.id,
                versionNumber: latestVersion.versionNumber,
                status: latestVersion.status,
                orientation: latestVersion.orientation,
                canvasWidthPx: latestVersion.canvasWidthPx,
                canvasHeightPx: latestVersion.canvasHeightPx,
                fieldCount: Array.isArray(latestVersion.fields) ? latestVersion.fields.length : 0,
                backgroundAsset: latestVersion.backgroundAsset,
              }
            : null,
        };
      }),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    };
  }

  async getTemplate(context: AuthorizationContext, templateId: string) {
    assertPermissions(context, ['certificate.template.read', 'certificate.template.manage'], 'ANY');
    const { conferenceEditionId } = context;

    const template = await this.client.certificateTemplate.findFirst({
      where: { id: templateId, conferenceEditionId },
      include: {
        createdBy: { select: USER_SUMMARY_SELECT },
        updatedBy: { select: USER_SUMMARY_SELECT },
        versions: {
          orderBy: { versionNumber: 'desc' },
          include: {
            backgroundAsset: { select: ASSET_SELECT },
            createdBy: { select: USER_SUMMARY_SELECT },
          },
        },
      },
    });

    if (!template) {
      throw new AppError('Certificate template not found.', 404, 'TEMPLATE_NOT_FOUND');
    }

    const currentVersion =
      template.versions.find((v) => v.id === template.currentVersionId) ??
      template.versions[0] ??
      null;
    const activeVersion = template.activeVersionId
      ? template.versions.find((v) => v.id === template.activeVersionId) ?? null
      : null;

    return {
      id: template.id,
      organizationId: template.organizationId,
      conferenceEditionId: template.conferenceEditionId,
      title: template.title,
      description: template.description,
      status: template.status,
      currentVersionId: template.currentVersionId,
      activeVersionId: template.activeVersionId,
      latestVersionNumber: template.latestVersionNumber,
      revision: template.revision,
      createdBy: template.createdBy,
      updatedBy: template.updatedBy,
      createdAt: template.createdAt.toISOString(),
      updatedAt: template.updatedAt.toISOString(),
      currentVersion,
      activeVersion,
      versions: template.versions,
    };
  }

  async createDraftTemplate(context: AuthorizationContext, input: ParsedCreateTemplate) {
    assertPermissions(context, ['certificate.template.manage']);
    const { conferenceEditionId, organizationId, userId } = context;

    const createdId = await this.client.$transaction(async (tx) => {
      let canvasWidthPx = 1920;
      let canvasHeightPx = 1080;

      if (input.backgroundAssetId) {
        const asset = await tx.certificateAsset.findFirst({
          where: {
            id: input.backgroundAssetId,
            conferenceEditionId,
            kind: 'BACKGROUND',
          },
          select: { id: true, widthPx: true, heightPx: true },
        });
        if (!asset) {
          throw new AppError(
            'Background asset not found in this conference edition.',
            404,
            'BACKGROUND_ASSET_NOT_FOUND'
          );
        }
        canvasWidthPx = asset.widthPx;
        canvasHeightPx = asset.heightPx;
      }

      const orientation = canvasWidthPx >= canvasHeightPx ? 'LANDSCAPE' : 'PORTRAIT';

      const template = await tx.certificateTemplate.create({
        data: {
          organizationId,
          conferenceEditionId,
          title: input.title,
          description: input.description ?? null,
          status: 'DRAFT',
          latestVersionNumber: 1,
          revision: 1,
          createdByUserId: userId,
          updatedByUserId: userId,
        },
      });

      const version = await tx.certificateTemplateVersion.create({
        data: {
          templateId: template.id,
          conferenceEditionId,
          versionNumber: 1,
          status: 'DRAFT',
          backgroundAssetId: input.backgroundAssetId ?? null,
          canvasWidthPx,
          canvasHeightPx,
          orientation,
          fields: input.fields as unknown as Prisma.InputJsonValue,
          createdByUserId: userId,
        },
      });

      await tx.certificateTemplate.update({
        where: { id: template.id },
        data: { currentVersionId: version.id },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          conferenceEditionId,
          actorUserId: userId,
          action: 'certificate.template.create',
          entityType: 'CertificateTemplate',
          entityId: template.id,
          metadata: {
            title: input.title,
            versionNumber: 1,
            hasBackground: Boolean(input.backgroundAssetId),
            fieldCount: input.fields.length,
          },
        },
      });

      return template.id;
    });

    return this.getTemplate(context, createdId);
  }

  async updateTemplate(
    context: AuthorizationContext,
    templateId: string,
    input: ParsedUpdateTemplate
  ) {
    assertPermissions(context, ['certificate.template.manage']);
    const { conferenceEditionId, organizationId, userId } = context;

    await this.client.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`cert_template:${templateId}`}))`;

      const existing = await tx.certificateTemplate.findFirst({
        where: { id: templateId, conferenceEditionId },
        include: {
          versions: {
            orderBy: { versionNumber: 'desc' },
            take: 1,
          },
        },
      });

      if (!existing) {
        throw new AppError('Certificate template not found.', 404, 'TEMPLATE_NOT_FOUND');
      }
      if (existing.status === 'ARCHIVED') {
        throw new AppError('Archived templates cannot be modified.', 400, 'TEMPLATE_ARCHIVED');
      }
      if (existing.revision !== input.expectedRevision) {
        throw new AppError(
          'This template was updated by another administrator. Please reload to review the latest version.',
          409,
          'REVISION_CONFLICT'
        );
      }

      const currentVersion =
        (existing.currentVersionId
          ? await tx.certificateTemplateVersion.findUnique({
              where: { id: existing.currentVersionId },
            })
          : null) ?? existing.versions[0];

      if (!currentVersion) {
        throw new AppError('Template version snapshot missing.', 500, 'TEMPLATE_VERSION_MISSING');
      }

      let nextBgId = currentVersion.backgroundAssetId;
      let nextWidth = currentVersion.canvasWidthPx;
      let nextHeight = currentVersion.canvasHeightPx;
      let backgroundChanged = false;

      if (input.backgroundAssetId !== undefined) {
        if (input.backgroundAssetId === null) {
          if (existing.status === 'ACTIVE') {
            throw new AppError(
              'Active templates require a background image.',
              400,
              'BACKGROUND_REQUIRED'
            );
          }
          nextBgId = null;
        } else {
          const asset = await tx.certificateAsset.findFirst({
            where: {
              id: input.backgroundAssetId,
              conferenceEditionId,
              kind: 'BACKGROUND',
            },
            select: { id: true, widthPx: true, heightPx: true },
          });
          if (!asset) {
            throw new AppError(
              'Background asset not found in this conference edition.',
              404,
              'BACKGROUND_ASSET_NOT_FOUND'
            );
          }
          backgroundChanged = asset.id !== currentVersion.backgroundAssetId;
          nextBgId = asset.id;
          nextWidth = asset.widthPx;
          nextHeight = asset.heightPx;
        }
      }

      const nextOrientation = nextWidth >= nextHeight ? 'LANDSCAPE' : 'PORTRAIT';
      const nextFields = input.fields !== undefined ? input.fields : currentVersion.fields;

      let nextCurrentVersionId = currentVersion.id;
      let nextLatestVersionNumber = existing.latestVersionNumber;

      const designChanged =
        input.backgroundAssetId !== undefined || input.fields !== undefined;

      if (designChanged) {
        // Keep ACTIVE / SUPERSEDED snapshots immutable; edit DRAFT snapshot in place,
        // or fork a new version snapshot when modifying an ACTIVE template.
        if (currentVersion.status === 'DRAFT' && existing.status !== 'ACTIVE') {
          await tx.certificateTemplateVersion.update({
            where: { id: currentVersion.id },
            data: {
              backgroundAssetId: nextBgId,
              canvasWidthPx: nextWidth,
              canvasHeightPx: nextHeight,
              orientation: nextOrientation,
              fields: nextFields as unknown as Prisma.InputJsonValue,
            },
          });
        } else {
          nextLatestVersionNumber = existing.latestVersionNumber + 1;
          const newVersion = await tx.certificateTemplateVersion.create({
            data: {
              templateId: existing.id,
              conferenceEditionId,
              versionNumber: nextLatestVersionNumber,
              status: existing.status === 'ACTIVE' ? 'ACTIVE' : 'DRAFT',
              backgroundAssetId: nextBgId,
              canvasWidthPx: nextWidth,
              canvasHeightPx: nextHeight,
              orientation: nextOrientation,
              fields: nextFields as unknown as Prisma.InputJsonValue,
              createdByUserId: userId,
            },
          });

          if (existing.status === 'ACTIVE' && currentVersion.status === 'ACTIVE') {
            await tx.certificateTemplateVersion.update({
              where: { id: currentVersion.id },
              data: { status: 'SUPERSEDED' },
            });
          }
          nextCurrentVersionId = newVersion.id;
        }
      }

      await tx.certificateTemplate.update({
        where: { id: existing.id },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          currentVersionId: nextCurrentVersionId,
          ...(existing.status === 'ACTIVE' ? { activeVersionId: nextCurrentVersionId } : {}),
          latestVersionNumber: nextLatestVersionNumber,
          revision: { increment: 1 },
          updatedByUserId: userId,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          conferenceEditionId,
          actorUserId: userId,
          action: backgroundChanged
            ? 'certificate.template.background_replaced'
            : 'certificate.template.update',
          entityType: 'CertificateTemplate',
          entityId: existing.id,
          metadata: {
            previousRevision: existing.revision,
            newRevision: existing.revision + 1,
            versionNumber: nextLatestVersionNumber,
            backgroundChanged,
            fieldCount: Array.isArray(nextFields) ? nextFields.length : 0,
          },
        },
      });
    });

    return this.getTemplate(context, templateId);
  }

  async duplicateTemplate(context: AuthorizationContext, templateId: string) {
    assertPermissions(context, ['certificate.template.manage']);
    const { conferenceEditionId, organizationId, userId } = context;

    const duplicatedId = await this.client.$transaction(async (tx) => {
      const source = await tx.certificateTemplate.findFirst({
        where: { id: templateId, conferenceEditionId },
        include: {
          versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
        },
      });
      if (!source) {
        throw new AppError('Certificate template not found.', 404, 'TEMPLATE_NOT_FOUND');
      }

      const sourceVersion =
        (source.currentVersionId
          ? await tx.certificateTemplateVersion.findUnique({ where: { id: source.currentVersionId } })
          : null) ?? source.versions[0];

      const copy = await tx.certificateTemplate.create({
        data: {
          organizationId,
          conferenceEditionId,
          title: `${source.title.slice(0, 190)} (Copy)`,
          description: source.description,
          status: 'DRAFT',
          latestVersionNumber: 1,
          revision: 1,
          createdByUserId: userId,
          updatedByUserId: userId,
        },
      });

      const version = await tx.certificateTemplateVersion.create({
        data: {
          templateId: copy.id,
          conferenceEditionId,
          versionNumber: 1,
          status: 'DRAFT',
          backgroundAssetId: sourceVersion?.backgroundAssetId ?? null,
          canvasWidthPx: sourceVersion?.canvasWidthPx ?? 1920,
          canvasHeightPx: sourceVersion?.canvasHeightPx ?? 1080,
          orientation: sourceVersion?.orientation ?? 'LANDSCAPE',
          fields: (sourceVersion?.fields ?? []) as Prisma.InputJsonValue,
          createdByUserId: userId,
        },
      });

      await tx.certificateTemplate.update({
        where: { id: copy.id },
        data: { currentVersionId: version.id },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          conferenceEditionId,
          actorUserId: userId,
          action: 'certificate.template.duplicate',
          entityType: 'CertificateTemplate',
          entityId: copy.id,
          metadata: { sourceTemplateId: source.id },
        },
      });

      return copy.id;
    });

    return this.getTemplate(context, duplicatedId);
  }

  async activateTemplate(context: AuthorizationContext, templateId: string) {
    assertPermissions(context, ['certificate.template.manage']);
    const { conferenceEditionId, organizationId, userId } = context;

    await this.client.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`cert_template:${templateId}`}))`;

      const template = await tx.certificateTemplate.findFirst({
        where: { id: templateId, conferenceEditionId },
      });
      if (!template) {
        throw new AppError('Certificate template not found.', 404, 'TEMPLATE_NOT_FOUND');
      }
      if (template.status === 'ARCHIVED') {
        throw new AppError('Archived templates cannot be activated.', 400, 'TEMPLATE_ARCHIVED');
      }
      if (!template.currentVersionId) {
        throw new AppError('Template has no version to activate.', 400, 'TEMPLATE_INCOMPLETE');
      }

      const version = await tx.certificateTemplateVersion.findUnique({
        where: { id: template.currentVersionId },
      });
      if (!version || !version.backgroundAssetId) {
        throw new AppError(
          'A valid Canva PNG or JPEG background image is required before activating a template.',
          400,
          'BACKGROUND_REQUIRED_FOR_ACTIVATION'
        );
      }

      const rawFields = Array.isArray(version.fields) ? version.fields : [];
      if (rawFields.length === 0) {
        throw new AppError(
          'At least one dynamic or static field must be placed on the template before activation.',
          400,
          'FIELDS_REQUIRED_FOR_ACTIVATION'
        );
      }

      for (const f of rawFields) {
        const parsed = certificateFieldSchema.safeParse(f);
        if (!parsed.success) {
          throw new AppError(
            'Template contains invalid field configuration; fix field validation errors before activation.',
            400,
            'INVALID_TEMPLATE_FIELDS'
          );
        }
      }

      await tx.certificateTemplateVersion.updateMany({
        where: { templateId: template.id, status: 'ACTIVE' },
        data: { status: 'SUPERSEDED' },
      });

      await tx.certificateTemplateVersion.update({
        where: { id: version.id },
        data: { status: 'ACTIVE' },
      });

      await tx.certificateTemplate.update({
        where: { id: template.id },
        data: {
          status: 'ACTIVE',
          activeVersionId: version.id,
          revision: { increment: 1 },
          updatedByUserId: userId,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          conferenceEditionId,
          actorUserId: userId,
          action: 'certificate.template.activate',
          entityType: 'CertificateTemplate',
          entityId: template.id,
          metadata: {
            activatedVersionId: version.id,
            versionNumber: version.versionNumber,
          },
        },
      });
    });

    return this.getTemplate(context, templateId);
  }

  async deactivateTemplate(context: AuthorizationContext, templateId: string) {
    assertPermissions(context, ['certificate.template.manage']);
    const { conferenceEditionId, organizationId, userId } = context;

    await this.client.$transaction(async (tx) => {
      const template = await tx.certificateTemplate.findFirst({
        where: { id: templateId, conferenceEditionId },
      });
      if (!template) {
        throw new AppError('Certificate template not found.', 404, 'TEMPLATE_NOT_FOUND');
      }
      if (template.status !== 'ACTIVE') {
        throw new AppError('Only active templates can be deactivated.', 400, 'TEMPLATE_NOT_ACTIVE');
      }

      await tx.certificateTemplate.update({
        where: { id: template.id },
        data: {
          status: 'INACTIVE',
          revision: { increment: 1 },
          updatedByUserId: userId,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          conferenceEditionId,
          actorUserId: userId,
          action: 'certificate.template.deactivate',
          entityType: 'CertificateTemplate',
          entityId: template.id,
          metadata: { previousStatus: template.status, newStatus: 'INACTIVE' },
        },
      });
    });

    return this.getTemplate(context, templateId);
  }

  async archiveTemplate(context: AuthorizationContext, templateId: string) {
    assertPermissions(context, ['certificate.template.manage']);
    const { conferenceEditionId, organizationId, userId } = context;

    await this.client.$transaction(async (tx) => {
      const template = await tx.certificateTemplate.findFirst({
        where: { id: templateId, conferenceEditionId },
      });
      if (!template) {
        throw new AppError('Certificate template not found.', 404, 'TEMPLATE_NOT_FOUND');
      }
      if (template.status === 'ARCHIVED') {
        return;
      }

      await tx.certificateTemplate.update({
        where: { id: template.id },
        data: {
          status: 'ARCHIVED',
          revision: { increment: 1 },
          updatedByUserId: userId,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          conferenceEditionId,
          actorUserId: userId,
          action: 'certificate.template.archive',
          entityType: 'CertificateTemplate',
          entityId: template.id,
          metadata: { previousStatus: template.status, newStatus: 'ARCHIVED' },
        },
      });
    });

    return this.getTemplate(context, templateId);
  }

  async uploadAsset(
    context: AuthorizationContext,
    kind: CertificateAssetKind,
    originalFilename: string,
    bytes: Buffer
  ) {
    assertPermissions(
      context,
      kind === 'BACKGROUND'
        ? ['certificate.template.manage']
        : ['certificate.settings.manage', 'certificate.template.manage'],
      'ANY'
    );

    const { conferenceEditionId, organizationId, userId } = context;
    const meta = await validateCertificateImageBytes(bytes, kind);
    const storageKey = await storeCertificateAssetFile(bytes, meta.extension);

    const safeFilename =
      pathSafeFilename(originalFilename) || `certificate-${kind.toLowerCase()}.${meta.extension}`;

    const asset = await this.client.certificateAsset.create({
      data: {
        organizationId,
        conferenceEditionId,
        kind,
        storageKey,
        originalFilename: safeFilename,
        mimeType: meta.mimeType,
        byteSize: meta.byteSize,
        widthPx: meta.widthPx,
        heightPx: meta.heightPx,
        sha256: meta.sha256,
        uploadedByUserId: userId,
      },
      select: ASSET_SELECT,
    });

    await this.client.auditLog.create({
      data: {
        organizationId,
        conferenceEditionId,
        actorUserId: userId,
        action: 'certificate.asset.upload',
        entityType: 'CertificateAsset',
        entityId: asset.id,
        metadata: {
          kind,
          mimeType: asset.mimeType,
          widthPx: asset.widthPx,
          heightPx: asset.heightPx,
          byteSize: asset.byteSize,
        },
      },
    });

    return asset;
  }

  async getAssetContent(context: AuthorizationContext, assetId: string) {
    assertPermissions(
      context,
      [
        'certificate.template.read',
        'certificate.template.manage',
        'certificate.settings.read',
        'certificate.settings.manage',
      ],
      'ANY'
    );

    const asset = await this.client.certificateAsset.findFirst({
      where: {
        id: assetId,
        conferenceEditionId: context.conferenceEditionId,
      },
      select: {
        id: true,
        storageKey: true,
        mimeType: true,
        originalFilename: true,
      },
    });

    if (!asset) {
      throw new AppError('Certificate asset not found in this conference edition.', 404, 'ASSET_NOT_FOUND');
    }

    const bytes = await readCertificateAssetFile(asset.storageKey);
    return {
      bytes,
      mimeType: asset.mimeType,
      originalFilename: asset.originalFilename,
    };
  }

  async previewTemplatePdf(
    context: AuthorizationContext,
    templateId: string,
    input: ParsedPreviewCertificatePdf
  ) {
    assertPermissions(context, ['certificate.template.read', 'certificate.template.manage'], 'ANY');
    const { conferenceEditionId } = context;

    const [template, edition] = await Promise.all([
      this.client.certificateTemplate.findFirst({
        where: { id: templateId, conferenceEditionId },
      }),
      this.client.conferenceEdition.findUnique({
        where: { id: conferenceEditionId },
        select: {
          name: true,
          editionCode: true,
          startDate: true,
          endDate: true,
          timezone: true,
          venueName: true,
        },
      }),
    ]);

    if (!template || !edition) {
      throw new AppError('Certificate template not found.', 404, 'TEMPLATE_NOT_FOUND');
    }

    const targetVersionId = input.versionId ?? template.currentVersionId;
    if (!targetVersionId) {
      throw new AppError('Template has no version to preview.', 400, 'TEMPLATE_VERSION_MISSING');
    }

    const version = await this.client.certificateTemplateVersion.findFirst({
      where: { id: targetVersionId, templateId: template.id, conferenceEditionId },
      include: { backgroundAsset: true },
    });

    if (!version || !version.backgroundAsset) {
      throw new AppError(
        'Upload a background image before generating a PDF compatibility preview.',
        400,
        'BACKGROUND_REQUIRED_FOR_PREVIEW'
      );
    }

    const parsedFields: CertificateFieldConfig[] = [];
    const rawFields = Array.isArray(version.fields) ? version.fields : [];
    for (const f of rawFields) {
      const check = certificateFieldSchema.safeParse(f);
      if (check.success) parsedFields.push(check.data);
    }

    const resolvedValues = {
      ...resolvePreviewFieldValues({
        conferenceName: edition.name,
        editionCode: edition.editionCode,
        startDate: edition.startDate,
        endDate: edition.endDate,
        timezone: edition.timezone,
        venueName: edition.venueName,
        longNameMode: input.longNameMode,
      }),
      ...(input.customOverrides ?? {}),
    };

    const rendered = await renderCertificatePreviewPdf({
      backgroundMimeType:
        version.backgroundAsset.mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png',
      backgroundStorageKey: version.backgroundAsset.storageKey,
      canvasWidthPx: version.canvasWidthPx,
      canvasHeightPx: version.canvasHeightPx,
      fields: parsedFields,
      resolvedValues,
    });

    return {
      ...rendered,
      templateTitle: template.title,
      versionNumber: version.versionNumber,
    };
  }

  async getSettings(context: AuthorizationContext) {
    assertPermissions(
      context,
      ['certificate.settings.read', 'certificate.settings.manage', 'certificate.template.read'],
      'ANY'
    );
    const { conferenceEditionId } = context;

    const settings = await this.client.certificateSettings.findUnique({
      where: { conferenceEditionId },
      include: {
        signatureAsset: { select: ASSET_SELECT },
        sealAsset: { select: ASSET_SELECT },
        updatedBy: { select: USER_SUMMARY_SELECT },
      },
    });

    if (!settings) {
      return {
        conferenceEditionId,
        authorityName: null,
        authorityTitle: null,
        organizationName: null,
        signerName: null,
        signerDesignation: null,
        signatureAssetId: null,
        signatureAsset: null,
        sealAssetId: null,
        sealAsset: null,
        emailSubject: null,
        emailBodyTemplate: null,
        showRecipientNameOnPublicVerify: false,
        gradientPresets: [],
        revision: 0,
        updatedBy: null,
        updatedAt: null,
      };
    }

    return settings;
  }

  async updateSettings(context: AuthorizationContext, input: ParsedUpdateCertificateSettings) {
    assertPermissions(context, ['certificate.settings.manage']);
    const { conferenceEditionId, organizationId, userId } = context;

    const updated = await this.client.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`cert_settings:${conferenceEditionId}`}))`;

      const existing = await tx.certificateSettings.findUnique({
        where: { conferenceEditionId },
      });

      if (
        existing &&
        input.expectedRevision !== undefined &&
        existing.revision !== input.expectedRevision
      ) {
        throw new AppError(
          'Certificate settings were updated by another administrator. Please reload before saving.',
          409,
          'REVISION_CONFLICT'
        );
      }

      if (input.signatureAssetId) {
        const sig = await tx.certificateAsset.findFirst({
          where: {
            id: input.signatureAssetId,
            conferenceEditionId,
            kind: 'SIGNATURE',
          },
          select: { id: true },
        });
        if (!sig) {
          throw new AppError(
            'Signature asset not found in this conference edition.',
            404,
            'SIGNATURE_ASSET_NOT_FOUND'
          );
        }
      }

      if (input.sealAssetId) {
        const seal = await tx.certificateAsset.findFirst({
          where: {
            id: input.sealAssetId,
            conferenceEditionId,
            kind: 'SEAL',
          },
          select: { id: true },
        });
        if (!seal) {
          throw new AppError(
            'Seal/logo asset not found in this conference edition.',
            404,
            'SEAL_ASSET_NOT_FOUND'
          );
        }
      }

      const data = {
        ...(input.authorityName !== undefined ? { authorityName: input.authorityName } : {}),
        ...(input.authorityTitle !== undefined ? { authorityTitle: input.authorityTitle } : {}),
        ...(input.organizationName !== undefined ? { organizationName: input.organizationName } : {}),
        ...(input.signerName !== undefined ? { signerName: input.signerName } : {}),
        ...(input.signerDesignation !== undefined ? { signerDesignation: input.signerDesignation } : {}),
        ...(input.signatureAssetId !== undefined ? { signatureAssetId: input.signatureAssetId } : {}),
        ...(input.sealAssetId !== undefined ? { sealAssetId: input.sealAssetId } : {}),
        ...(input.emailSubject !== undefined ? { emailSubject: input.emailSubject } : {}),
        ...(input.emailBodyTemplate !== undefined ? { emailBodyTemplate: input.emailBodyTemplate } : {}),
        ...(input.showRecipientNameOnPublicVerify !== undefined
          ? { showRecipientNameOnPublicVerify: input.showRecipientNameOnPublicVerify }
          : {}),
        updatedByUserId: userId,
      };

      const saved = existing
        ? await tx.certificateSettings.update({
            where: { conferenceEditionId },
            data: { ...data, revision: { increment: 1 } },
            include: {
              signatureAsset: { select: ASSET_SELECT },
              sealAsset: { select: ASSET_SELECT },
              updatedBy: { select: USER_SUMMARY_SELECT },
            },
          })
        : await tx.certificateSettings.create({
            data: {
              organizationId,
              conferenceEditionId,
              ...data,
              revision: 1,
            },
            include: {
              signatureAsset: { select: ASSET_SELECT },
              sealAsset: { select: ASSET_SELECT },
              updatedBy: { select: USER_SUMMARY_SELECT },
            },
          });

      await tx.auditLog.create({
        data: {
          organizationId,
          conferenceEditionId,
          actorUserId: userId,
          action: 'certificate.settings.update',
          entityType: 'CertificateSettings',
          entityId: saved.id,
          metadata: {
            revision: saved.revision,
            updatedFields: Object.keys(input).filter((k) => k !== 'expectedRevision'),
          },
        },
      });

      return saved;
    });

    return updated;
  }
}

function pathSafeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 200);
}
