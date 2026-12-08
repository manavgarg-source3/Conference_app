import express, { Router, type Request, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { CertificateAssetKind, PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import {
  createAuthenticationMiddleware,
  createAuthorizationContextMiddleware,
  createPermissionMiddleware,
} from '../../middleware/authentication.middleware.js';
import type { CertificateService } from './certificate.service.js';
import type { CertificateBatchWorker } from './certificate-batch-worker.js';
import { CertificateDeliveryService } from './certificate-delivery.service.js';
import type { CertificateDeliveryWorker } from './certificate-delivery.worker.js';
import { CertificateEligibilityService } from './certificate-eligibility.service.js';
import { CertificateIssuanceService } from './certificate-issuance.service.js';
import { CertificateTypesService } from './certificate-types.service.js';
import { CertificateVerificationService } from './certificate-verification.service.js';
import { ParticipantCertificatesService } from './participant-certificates.service.js';
import {
  batchDetailQuerySchema,
  confirmIssuanceBatchSchema,
  createCertificateTemplateSchema,
  createCertificateTypeSchema,
  createSelectionSnapshotSchema,
  emailWebhookPayloadSchema,
  listBatchesQuerySchema,
  listCertificateTemplatesQuerySchema,
  listDeliveriesQuerySchema,
  listIssuedCertificatesQuerySchema,
  listParticipantCertificatesQuerySchema,
  previewCertificatePdfSchema,
  previewRecipientPdfSchema,
  retryDeliveryChannelSchema,
  revokeCertificateSchema,
  searchRecipientsQuerySchema,
  updateCertificateSettingsSchema,
  updateCertificateTemplateSchema,
  updateCertificateTypeSchema,
} from './certificate-validation.js';

function createCertificateLimiter(limit: number, message: string) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (request, response) =>
      response.status(429).json({
        success: false,
        message,
        error: { code: 'RATE_LIMITED' },
        requestId: request.requestId,
      }),
  });
}

export function createCertificateRoutes(
  client: PrismaClient,
  service: CertificateService,
  batchWorker?: CertificateBatchWorker,
  deliveryWorker?: CertificateDeliveryWorker
) {
  const router = Router();
  const typesService = new CertificateTypesService(client);
  const eligibilityService = new CertificateEligibilityService(client);
  const issuanceService = new CertificateIssuanceService(client, batchWorker);
  const deliveryService = new CertificateDeliveryService(client, deliveryWorker);
  const participantService = new ParticipantCertificatesService(client);
  const verificationService = new CertificateVerificationService(client);
  const authenticate = createAuthenticationMiddleware(client);
  const resolveAuthorization = createAuthorizationContextMiddleware(client, (request) => {
    const val = request.params.conferenceEditionId;
    return typeof val === 'string' ? val : undefined;
  });

  const templateRead = createPermissionMiddleware(
    client,
    ['certificate.template.read', 'certificate.template.manage'],
    'ANY'
  );
  const templateManage = createPermissionMiddleware(client, ['certificate.template.manage'], 'ANY');
  const settingsRead = createPermissionMiddleware(
    client,
    [
      'certificate.settings.read',
      'certificate.settings.manage',
      'certificate.template.read',
      'certificate.template.manage',
    ],
    'ANY'
  );
  const settingsManage = createPermissionMiddleware(client, ['certificate.settings.manage'], 'ANY');
  const assetUploadPerm = createPermissionMiddleware(
    client,
    ['certificate.template.manage', 'certificate.settings.manage'],
    'ANY'
  );
  const issuePerm = createPermissionMiddleware(client, ['certificate.issue'], 'ANY');
  const issueReadPerm = createPermissionMiddleware(
    client,
    ['certificate.issue', 'certificate.template.read', 'certificate.template.manage'],
    'ANY'
  );
  const downloadPerm = createPermissionMiddleware(
    client,
    ['certificate.download', 'certificate.issue', 'certificate.template.read', 'certificate.template.manage'],
    'ANY'
  );
  const deliveryReadPerm = createPermissionMiddleware(
    client,
    ['certificate.delivery.read', 'certificate.issue', 'certificate.template.read'],
    'ANY'
  );
  const retryPushPerm = createPermissionMiddleware(
    client,
    ['certificate.delivery.retry.push', 'certificate.issue'],
    'ANY'
  );
  const retryEmailPerm = createPermissionMiddleware(
    client,
    ['certificate.delivery.retry.email', 'certificate.issue'],
    'ANY'
  );
  const deliveryExportPerm = createPermissionMiddleware(
    client,
    ['certificate.delivery.export', 'certificate.issue'],
    'ANY'
  );
  const reissuePerm = createPermissionMiddleware(client, ['certificate.reissue'], 'ANY');

  const readLimiter = createCertificateLimiter(300, 'Too many certificate read requests.');
  const writeLimiter = createCertificateLimiter(90, 'Too many certificate update requests.');
  const publicVerifyLimiter = createCertificateLimiter(60, 'Too many certificate verification requests.');

  const base = '/admin/conferences/:conferenceEditionId/certificates';

  const getParam = (request: Request, key: string): string => {
    const val = request.params[key];
    if (typeof val !== 'string' || !val) {
      throw new AppError(`Missing parameter: ${key}`, 400, 'BAD_REQUEST');
    }
    return val;
  };

  const handle =
    (action: (request: Request) => Promise<unknown> | unknown, status = 200): RequestHandler =>
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const data = await action(request);
        response.status(status).json({
          success: true,
          data,
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    };

  // Overview, Field Registry & Bundled Fonts
  router.get(
    `${base}/overview`,
    authenticate,
    resolveAuthorization,
    templateRead,
    readLimiter,
    handle((req) => service.getOverview(req.authorization!))
  );

  router.get(
    `${base}/field-registry`,
    authenticate,
    resolveAuthorization,
    templateRead,
    readLimiter,
    handle(() => ({ fields: service.getFieldRegistry() }))
  );

  router.get(
    `${base}/fonts`,
    authenticate,
    resolveAuthorization,
    templateRead,
    readLimiter,
    handle(() => ({ fonts: service.getFonts() }))
  );

  // Template Directory & CRUD
  router.get(
    `${base}/templates`,
    authenticate,
    resolveAuthorization,
    templateRead,
    readLimiter,
    handle((req) => {
      const parsed = listCertificateTemplatesQuerySchema.parse(req.query);
      return service.listTemplates(req.authorization!, parsed);
    })
  );

  router.post(
    `${base}/templates`,
    authenticate,
    resolveAuthorization,
    templateManage,
    writeLimiter,
    handle((req) => {
      const parsed = createCertificateTemplateSchema.parse(req.body);
      return service.createDraftTemplate(req.authorization!, parsed);
    }, 201)
  );

  router.get(
    `${base}/templates/:templateId`,
    authenticate,
    resolveAuthorization,
    templateRead,
    readLimiter,
    handle((req) => service.getTemplate(req.authorization!, getParam(req, 'templateId')))
  );

  router.patch(
    `${base}/templates/:templateId`,
    authenticate,
    resolveAuthorization,
    templateManage,
    writeLimiter,
    handle((req) => {
      const parsed = updateCertificateTemplateSchema.parse(req.body);
      return service.updateTemplate(req.authorization!, getParam(req, 'templateId'), parsed);
    })
  );

  router.post(
    `${base}/templates/:templateId/duplicate`,
    authenticate,
    resolveAuthorization,
    templateManage,
    writeLimiter,
    handle((req) => service.duplicateTemplate(req.authorization!, getParam(req, 'templateId')), 201)
  );

  router.post(
    `${base}/templates/:templateId/activate`,
    authenticate,
    resolveAuthorization,
    templateManage,
    writeLimiter,
    handle((req) => service.activateTemplate(req.authorization!, getParam(req, 'templateId')))
  );

  router.post(
    `${base}/templates/:templateId/deactivate`,
    authenticate,
    resolveAuthorization,
    templateManage,
    writeLimiter,
    handle((req) => service.deactivateTemplate(req.authorization!, getParam(req, 'templateId')))
  );

  router.post(
    `${base}/templates/:templateId/archive`,
    authenticate,
    resolveAuthorization,
    templateManage,
    writeLimiter,
    handle((req) => service.archiveTemplate(req.authorization!, getParam(req, 'templateId')))
  );

  router.post(
    `${base}/templates/:templateId/preview-pdf`,
    authenticate,
    resolveAuthorization,
    templateRead,
    writeLimiter,
    async (req, res, next) => {
      if (!req.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const parsed = previewCertificatePdfSchema.parse(req.body ?? {});
        const result = await service.previewTemplatePdf(
          req.authorization,
          getParam(req, 'templateId'),
          parsed
        );

        if (req.query.format === 'metadata') {
          res.status(200).json({
            success: true,
            data: {
              pageWidthPt: result.pageWidthPt,
              pageHeightPt: result.pageHeightPt,
              warnings: result.warnings,
              fieldDiagnostics: result.fieldDiagnostics,
              pdfByteLength: result.pdfBytes.byteLength,
              versionNumber: result.versionNumber,
            },
            requestId: req.requestId,
          });
          return;
        }

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader(
          'Content-Disposition',
          `inline; filename="certificate-preview-v${result.versionNumber}.pdf"`
        );
        res.setHeader('X-Certificate-Warnings', JSON.stringify(result.warnings));
        res.status(200).send(Buffer.from(result.pdfBytes));
      } catch (error) {
        next(error);
      }
    }
  );

  // Authorized Image Asset Upload & Retrieval
  router.post(
    `${base}/assets/upload`,
    authenticate,
    resolveAuthorization,
    assetUploadPerm,
    writeLimiter,
    express.raw({ type: ['image/png', 'image/jpeg', 'application/octet-stream'], limit: '11mb' }),
    handle(async (req) => {
      const kindRaw = typeof req.query.kind === 'string' ? req.query.kind.toUpperCase() : 'BACKGROUND';
      if (!['BACKGROUND', 'SIGNATURE', 'SEAL'].includes(kindRaw)) {
        throw new AppError('Invalid asset kind. Expected BACKGROUND, SIGNATURE, or SEAL.', 400, 'INVALID_ASSET_KIND');
      }
      const kind = kindRaw as CertificateAssetKind;

      let bytes: Buffer;
      let filename = typeof req.query.filename === 'string' ? req.query.filename : 'upload.png';

      if (Buffer.isBuffer(req.body)) {
        bytes = req.body;
      } else if (req.body && typeof req.body === 'object' && typeof req.body.imageBase64 === 'string') {
        const rawB64 = req.body.imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
        bytes = Buffer.from(rawB64, 'base64');
        if (typeof req.body.filename === 'string') filename = req.body.filename;
      } else {
        throw new AppError('No image binary or base64 payload provided.', 400, 'EMPTY_IMAGE_UPLOAD');
      }

      return service.uploadAsset(req.authorization!, kind, filename, bytes);
    }, 201)
  );

  router.get(
    `${base}/assets/:assetId/content`,
    authenticate,
    resolveAuthorization,
    settingsRead,
    readLimiter,
    async (req, res, next) => {
      if (!req.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const asset = await service.getAssetContent(req.authorization, getParam(req, 'assetId'));
        res.setHeader('Content-Type', asset.mimeType);
        res.setHeader('Cache-Control', 'private, max-age=3600');
        res.status(200).send(asset.bytes);
      } catch (error) {
        next(error);
      }
    }
  );

  // Settings (Issuing Authority & Email Template)
  router.get(
    `${base}/settings`,
    authenticate,
    resolveAuthorization,
    settingsRead,
    readLimiter,
    handle((req) => service.getSettings(req.authorization!))
  );

  router.put(
    `${base}/settings`,
    authenticate,
    resolveAuthorization,
    settingsManage,
    writeLimiter,
    handle((req) => {
      const parsed = updateCertificateSettingsSchema.parse(req.body);
      return service.updateSettings(req.authorization!, parsed);
    })
  );

  // ---------------------------------------------------------------------------
  // PHASE 2: CERTIFICATE TYPES, ELIGIBILITY, ISSUANCE & BATCHES
  // ---------------------------------------------------------------------------

  router.get(
    `${base}/types`,
    authenticate,
    resolveAuthorization,
    issueReadPerm,
    readLimiter,
    handle((req) => typesService.listTypes(req.authorization!, req.query.activeOnly === 'true'))
  );

  router.post(
    `${base}/types`,
    authenticate,
    resolveAuthorization,
    templateManage,
    writeLimiter,
    handle((req) => {
      const parsed = createCertificateTypeSchema.parse(req.body);
      return typesService.createType(req.authorization!, parsed);
    }, 201)
  );

  router.patch(
    `${base}/types/:typeId`,
    authenticate,
    resolveAuthorization,
    templateManage,
    writeLimiter,
    handle((req) => {
      const parsed = updateCertificateTypeSchema.parse(req.body);
      return typesService.updateType(req.authorization!, getParam(req, 'typeId'), parsed);
    })
  );

  router.get(
    `${base}/recipients/search`,
    authenticate,
    resolveAuthorization,
    issueReadPerm,
    readLimiter,
    handle((req) => {
      const parsed = searchRecipientsQuerySchema.parse(req.query);
      return eligibilityService.searchRecipients(req.authorization!, parsed);
    })
  );

  router.post(
    `${base}/selection-snapshots`,
    authenticate,
    resolveAuthorization,
    issuePerm,
    writeLimiter,
    handle((req) => {
      const parsed = createSelectionSnapshotSchema.parse(req.body);
      return eligibilityService.createSelectionSnapshot(req.authorization!, parsed);
    }, 201)
  );

  router.post(
    `${base}/issuance/preview-recipient-pdf`,
    authenticate,
    resolveAuthorization,
    issuePerm,
    writeLimiter,
    async (req, res, next) => {
      if (!req.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const parsed = previewRecipientPdfSchema.parse(req.body);
        const result = await issuanceService.previewRecipientPdf(req.authorization, parsed);
        if (req.query.format === 'metadata') {
          res.status(200).json({
            success: true,
            data: {
              recipientName: result.recipientName,
              eligibility: result.eligibility,
              duplicateStatus: result.duplicateStatus,
              pageWidthPt: result.pageWidthPt,
              pageHeightPt: result.pageHeightPt,
              warnings: result.warnings,
              pdfByteLength: result.pdfBytes.byteLength,
              fieldDiagnostics: result.fieldDiagnostics,
            },
            requestId: req.requestId,
          });
          return;
        }
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'inline; filename="recipient-preview.pdf"');
        res.status(200).send(Buffer.from(result.pdfBytes));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    `${base}/issuance/batches`,
    authenticate,
    resolveAuthorization,
    issuePerm,
    writeLimiter,
    handle((req) => {
      const parsed = confirmIssuanceBatchSchema.parse(req.body);
      return issuanceService.confirmAndCreateBatch(req.authorization!, parsed);
    }, 201)
  );

  router.get(
    `${base}/issuance/batches`,
    authenticate,
    resolveAuthorization,
    issueReadPerm,
    readLimiter,
    handle((req) => {
      const parsed = listBatchesQuerySchema.parse(req.query);
      return issuanceService.listBatches(req.authorization!, parsed);
    })
  );

  router.get(
    `${base}/issuance/batches/:batchId`,
    authenticate,
    resolveAuthorization,
    issueReadPerm,
    readLimiter,
    handle((req) => {
      const parsed = batchDetailQuerySchema.parse(req.query);
      return issuanceService.getBatchDetail(req.authorization!, getParam(req, 'batchId'), parsed);
    })
  );

  router.post(
    `${base}/issuance/batches/:batchId/retry-failed`,
    authenticate,
    resolveAuthorization,
    issuePerm,
    writeLimiter,
    handle((req) => issuanceService.retryFailedBatchItems(req.authorization!, getParam(req, 'batchId')))
  );

  router.post(
    `${base}/issuance/batches/:batchId/cancel-pending`,
    authenticate,
    resolveAuthorization,
    issuePerm,
    writeLimiter,
    handle((req) => issuanceService.cancelPendingBatch(req.authorization!, getParam(req, 'batchId')))
  );

  router.get(
    `${base}/issuance/batches/:batchId/export-csv`,
    authenticate,
    resolveAuthorization,
    issueReadPerm,
    readLimiter,
    async (req, res, next) => {
      if (!req.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const csv = await issuanceService.exportBatchCsv(req.authorization, getParam(req, 'batchId'));
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="certificate-batch-${getParam(req, 'batchId')}.csv"`);
        res.status(200).send(csv);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    `${base}/issued`,
    authenticate,
    resolveAuthorization,
    issueReadPerm,
    readLimiter,
    handle((req) => {
      const parsed = listIssuedCertificatesQuerySchema.parse(req.query);
      return issuanceService.listIssuedCertificates(req.authorization!, parsed);
    })
  );

  router.get(
    `${base}/issued/:certificateId`,
    authenticate,
    resolveAuthorization,
    issueReadPerm,
    readLimiter,
    handle((req) => issuanceService.getIssuedCertificate(req.authorization!, getParam(req, 'certificateId')))
  );

  router.get(
    `${base}/issued/:certificateId/pdf`,
    authenticate,
    resolveAuthorization,
    downloadPerm,
    readLimiter,
    async (req, res, next) => {
      if (!req.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const pdf = await issuanceService.downloadCertificatePdf(
          req.authorization,
          getParam(req, 'certificateId')
        );
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Cache-Control', 'private, no-store');
        res.setHeader('Content-Disposition', `inline; filename="${pdf.certificateNumber}.pdf"`);
        res.status(200).send(pdf.bytes);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    `${base}/issued/:certificateId/revoke`,
    authenticate,
    resolveAuthorization,
    reissuePerm,
    writeLimiter,
    handle((req) => {
      const parsed = revokeCertificateSchema.parse(req.body);
      return issuanceService.revokeCertificate(
        req.authorization!,
        getParam(req, 'certificateId'),
        parsed.reason
      );
    })
  );

  // ---------------------------------------------------------------------------
  // PHASE 3: ADMIN DELIVERY RECORDS, METRICS, RETRIES, CSV EXPORT
  // ---------------------------------------------------------------------------

  router.get(
    `${base}/deliveries/metrics`,
    authenticate,
    resolveAuthorization,
    deliveryReadPerm,
    readLimiter,
    handle((req) => deliveryService.getOperationalMetrics(req.authorization!))
  );

  router.get(
    `${base}/deliveries/export-csv`,
    authenticate,
    resolveAuthorization,
    deliveryExportPerm,
    readLimiter,
    async (req, res, next) => {
      if (!req.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const parsed = listDeliveriesQuerySchema.parse(req.query);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Cache-Control', 'private, no-store');
        res.setHeader('Content-Disposition', 'attachment; filename="certificate-deliveries.csv"');
        await deliveryService.streamDeliveryCsv(req.authorization, parsed, (chunk) => {
          res.write(chunk);
        });
        res.end();
      } catch (err) {
        if (!res.headersSent) next(err);
        else res.end();
      }
    }
  );

  router.get(
    `${base}/deliveries`,
    authenticate,
    resolveAuthorization,
    deliveryReadPerm,
    readLimiter,
    handle((req) => {
      const parsed = listDeliveriesQuerySchema.parse(req.query);
      return deliveryService.listDeliveryRecords(req.authorization!, parsed);
    })
  );

  router.get(
    `${base}/deliveries/:certificateId/history`,
    authenticate,
    resolveAuthorization,
    deliveryReadPerm,
    readLimiter,
    handle((req) => deliveryService.getDeliveryHistory(req.authorization!, getParam(req, 'certificateId')))
  );

  router.post(
    `${base}/deliveries/:certificateId/retry-push`,
    authenticate,
    resolveAuthorization,
    retryPushPerm,
    writeLimiter,
    handle((req) => {
      const parsed = retryDeliveryChannelSchema.parse(req.body ?? {});
      return deliveryService.retryChannel(req.authorization!, getParam(req, 'certificateId'), 'PUSH', parsed.reason);
    })
  );

  router.post(
    `${base}/deliveries/:certificateId/retry-email`,
    authenticate,
    resolveAuthorization,
    retryEmailPerm,
    writeLimiter,
    handle((req) => {
      const parsed = retryDeliveryChannelSchema.parse(req.body ?? {});
      return deliveryService.retryChannel(req.authorization!, getParam(req, 'certificateId'), 'EMAIL', parsed.reason);
    })
  );

  // ---------------------------------------------------------------------------
  // PHASE 3: AUTHENTICATED PARTICIPANT CERTIFICATES ("MY CERTIFICATES")
  // ---------------------------------------------------------------------------

  const participantBase = '/conferences/:conferenceEditionId/certificates';

  router.get(
    `${participantBase}/my`,
    authenticate,
    resolveAuthorization,
    readLimiter,
    handle((req) => {
      const parsed = listParticipantCertificatesQuerySchema.parse(req.query);
      return participantService.listMyCertificates(req.authorization!, parsed);
    })
  );

  router.get(
    `${participantBase}/my/:certificateId`,
    authenticate,
    resolveAuthorization,
    readLimiter,
    handle((req) => participantService.getMyCertificate(req.authorization!, getParam(req, 'certificateId')))
  );

  router.get(
    `${participantBase}/my/:certificateId/download`,
    authenticate,
    resolveAuthorization,
    readLimiter,
    async (req, res, next) => {
      if (!req.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const pdf = await participantService.downloadMyCertificatePdf(
          req.authorization,
          getParam(req, 'certificateId')
        );
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Cache-Control', 'private, no-store');
        res.setHeader('Content-Disposition', `attachment; filename="${pdf.certificateNumber}.pdf"`);
        res.status(200).send(pdf.bytes);
      } catch (err) {
        next(err);
      }
    }
  );

  // ---------------------------------------------------------------------------
  // PHASE 3: PUBLIC VERIFICATION, SIGNED EMAIL DOWNLOAD & EMAIL WEBHOOKS
  // ---------------------------------------------------------------------------

  router.get(
    '/public/certificates/verify/:verificationToken',
    publicVerifyLimiter,
    async (req, res, next) => {
      try {
        const result = await verificationService.verifyByToken(getParam(req, 'verificationToken'));
        res.setHeader('Cache-Control', 'no-store');
        res.status(200).json({ success: true, data: result, requestId: req.requestId });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/public/certificates/download',
    publicVerifyLimiter,
    async (req, res, next) => {
      try {
        const token = typeof req.query.token === 'string' ? req.query.token : '';
        if (!token) {
          throw new AppError('Download token is required.', 400, 'MISSING_DOWNLOAD_TOKEN');
        }
        const pdf = await verificationService.downloadBySignedEmailToken(token);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Cache-Control', 'private, no-store');
        res.setHeader('Content-Disposition', `attachment; filename="${pdf.certificateNumber}.pdf"`);
        res.status(200).send(pdf.bytes);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/webhooks/certificates/email',
    writeLimiter,
    async (req, res, next) => {
      try {
        const parsed = emailWebhookPayloadSchema.parse(req.body);
        const rawBody =
          typeof (req as unknown as { rawBody?: string }).rawBody === 'string'
            ? (req as unknown as { rawBody: string }).rawBody
            : JSON.stringify(req.body);
        const signatureHeader =
          typeof req.headers['x-certificate-webhook-signature'] === 'string'
            ? req.headers['x-certificate-webhook-signature']
            : undefined;
        const timestampHeader =
          typeof req.headers['x-certificate-webhook-timestamp'] === 'string'
            ? req.headers['x-certificate-webhook-timestamp']
            : undefined;

        const out = await deliveryService.handleEmailWebhook({
          rawBody,
          signatureHeader,
          timestampHeader,
          payload: parsed,
        });
        res.status(200).json({ success: true, data: out, requestId: req.requestId });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
