import { z } from 'zod';
import { CERTIFICATE_FIELD_REGISTRY, isValidCertificateSourceKey } from './certificate-field-registry.js';
import { isSupportedFontFamilyAndWeight } from './certificate-fonts.js';

export const CANONICAL_REFERENCE_WIDTH = 1000;

export const CERTIFICATE_TEXT_ALIGNS = ['LEFT', 'CENTER', 'RIGHT'] as const;
export const CERTIFICATE_VERTICAL_ALIGNS = ['TOP', 'MIDDLE', 'BOTTOM'] as const;
export const CERTIFICATE_OVERFLOW_POLICIES = ['WRAP', 'AUTO_SHRINK', 'WRAP_AND_SHRINK'] as const;
export const CERTIFICATE_FIELD_TYPES = ['DYNAMIC', 'STATIC_TEXT'] as const;

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export const certificateFieldSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    sourceKey: z
      .string()
      .trim()
      .refine((key) => isValidCertificateSourceKey(key), {
        message: `Unknown certificate field sourceKey. Supported keys: ${CERTIFICATE_FIELD_REGISTRY.map((f) => f.sourceKey).join(', ')}`,
      }),
    label: z.string().trim().min(1).max(120),
    fieldType: z.enum(CERTIFICATE_FIELD_TYPES).default('DYNAMIC'),
    staticText: z.string().max(500).nullable().optional(),
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    width: z.number().gt(0).max(1),
    height: z.number().gt(0).max(1),
    maxWidth: z.number().gt(0).max(1),
    zIndex: z.number().int().min(0).max(500).default(1),
    fontFamily: z.enum(['DEJAVU_SANS', 'DEJAVU_SERIF', 'DEJAVU_MONO']).default('DEJAVU_SERIF'),
    fontSize: z.number().min(6).max(200).default(32),
    fontWeight: z.union([z.literal(300), z.literal(400), z.literal(700)]).default(400),
    lineHeight: z.number().min(0.8).max(3.0).default(1.25),
    textAlign: z.enum(CERTIFICATE_TEXT_ALIGNS).default('CENTER'),
    verticalAlign: z.enum(CERTIFICATE_VERTICAL_ALIGNS).default('MIDDLE'),
    color: z.string().regex(HEX_COLOR_REGEX, 'Color must be a 6-digit hex color like #1E293B').default('#111827'),
    gradient: z.null().optional(),
    overflowPolicy: z.enum(CERTIFICATE_OVERFLOW_POLICIES).default('WRAP_AND_SHRINK'),
    autoShrink: z.boolean().default(true),
    visible: z.boolean().default(true),
    optional: z.boolean().default(false),
  })
  .refine(
    (field) => isSupportedFontFamilyAndWeight(field.fontFamily, field.fontWeight),
    {
      message: 'Selected font weight is not available for the chosen bundled font family.',
      path: ['fontWeight'],
    }
  )
  .refine(
    (field) => field.x + field.width <= 1.0001 && field.y + field.height <= 1.0001,
    {
      message: 'Field bounding box must remain inside the normalized 0..1 certificate canvas.',
      path: ['width'],
    }
  );

export type CertificateFieldConfig = z.infer<typeof certificateFieldSchema>;

export const createCertificateTemplateSchema = z.object({
  title: z.string().trim().min(2, 'Template title must be at least 2 characters').max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  backgroundAssetId: z.string().uuid().nullable().optional(),
  fields: z.array(certificateFieldSchema).max(60).default([]),
});

export const updateCertificateTemplateSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  backgroundAssetId: z.string().uuid().nullable().optional(),
  fields: z.array(certificateFieldSchema).max(60).optional(),
  expectedRevision: z.number().int().min(1),
});

export const listCertificateTemplatesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(200).optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED']).optional(),
  sortBy: z.enum(['updatedAt', 'title', 'status', 'createdAt']).default('updatedAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const previewCertificatePdfSchema = z.object({
  longNameMode: z.boolean().optional().default(false),
  customOverrides: z.record(z.string(), z.string().max(300)).optional(),
  versionId: z.string().uuid().optional(),
});

const SUPPORTED_EMAIL_PLACEHOLDER_REGEX = /\{([a-zA-Z0-9_]+)\}/g;
export const ALLOWED_CERTIFICATE_EMAIL_PLACEHOLDERS = [
  'name',
  'conference_name',
  'conference_edition',
  'certificate_type',
  'certificate_number',
  'verify_url',
] as const;

export const updateCertificateSettingsSchema = z
  .object({
    authorityName: z.string().trim().max(200).nullable().optional(),
    authorityTitle: z.string().trim().max(200).nullable().optional(),
    organizationName: z.string().trim().max(240).nullable().optional(),
    signerName: z.string().trim().max(200).nullable().optional(),
    signerDesignation: z.string().trim().max(200).nullable().optional(),
    signatureAssetId: z.string().uuid().nullable().optional(),
    sealAssetId: z.string().uuid().nullable().optional(),
    emailSubject: z.string().trim().max(255).nullable().optional(),
    emailBodyTemplate: z.string().trim().max(5000).nullable().optional(),
    showRecipientNameOnPublicVerify: z.boolean().optional(),
    gradientPresets: z.array(z.never()).max(0, 'Gradient text presets are not supported by the PDF engine; use solid colors.').optional(),
    expectedRevision: z.number().int().min(1).optional(),
  })
  .refine(
    (input) => {
      const checkText = `${input.emailSubject ?? ''} ${input.emailBodyTemplate ?? ''}`;
      let match: RegExpExecArray | null;
      const re = new RegExp(SUPPORTED_EMAIL_PLACEHOLDER_REGEX.source, 'g');
      while ((match = re.exec(checkText)) !== null) {
        const key = match[1];
        if (key && !(ALLOWED_CERTIFICATE_EMAIL_PLACEHOLDERS as readonly string[]).includes(key)) {
          return false;
        }
      }
      return true;
    },
    {
      message: `Email templates support only documented placeholders: ${ALLOWED_CERTIFICATE_EMAIL_PLACEHOLDERS.map((p) => `{${p}}`).join(', ')}`,
      path: ['emailBodyTemplate'],
    }
  );

export const RECIPIENT_TYPES = [
  'PARTICIPANT',
  'SPEAKER',
  'VOLUNTEER',
  'SESSION_CHAIR',
  'ORGANIZER',
] as const;

export const ELIGIBILITY_RULE_TYPES = [
  'ACTIVE_MEMBERSHIP',
  'EVENT_CHECKED_IN',
  'MIN_ATTENDANCE_PERCENTAGE',
  'SPEAKER_CONFIRMED',
  'SPEAKER_ASSIGNED_PUBLISHED_SESSION',
  'SESSION_CHAIR_ASSIGNED',
  'VOLUNTEER_ACTIVE',
  'VOLUNTEER_SHIFT_COMPLETED',
  'ORGANIZER_ROLE',
] as const;

export const eligibilityPolicySchema = z.object({
  mode: z.enum(['ALL', 'ANY']).default('ALL'),
  rules: z
    .array(
      z.object({
        type: z.enum(ELIGIBILITY_RULE_TYPES),
        minPercent: z.number().int().min(1).max(100).optional(),
      })
    )
    .min(1)
    .max(10),
});

export const createCertificateTypeSchema = z.object({
  code: z.string().trim().min(2).max(64),
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1000).nullable().optional(),
  applicableRecipientTypes: z.array(z.enum(RECIPIENT_TYPES)).min(1),
  defaultTemplateId: z.string().uuid().nullable().optional(),
  eligibilityPolicy: eligibilityPolicySchema,
  isActive: z.boolean().optional(),
  allowMultipleIssuances: z.boolean().optional(),
  allowReissue: z.boolean().optional(),
});

export const updateCertificateTypeSchema = createCertificateTypeSchema.partial().omit({ code: true });

export const searchRecipientsQuerySchema = z.object({
  certificateTypeId: z.string().uuid(),
  recipientType: z.enum(RECIPIENT_TYPES).optional(),
  q: z.string().trim().max(200).optional(),
  category: z.string().trim().max(120).optional(),
  eligibilityStatus: z.enum(['ELIGIBLE', 'INELIGIBLE', 'NEEDS_REVIEW']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.enum(['name', 'email', 'registrationId', 'recipientType']).default('name'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export const createSelectionSnapshotSchema = z.object({
  certificateTypeId: z.string().uuid(),
  templateId: z.string().uuid(),
  mode: z.enum(['EXPLICIT', 'ALL_MATCHING']),
  recipientKeys: z.array(z.string().trim().min(5).max(80)).max(2000).optional(),
  recipientType: z.enum(RECIPIENT_TYPES).optional(),
  q: z.string().trim().max(200).optional(),
  category: z.string().trim().max(120).optional(),
  eligibilityStatus: z.enum(['ELIGIBLE', 'INELIGIBLE', 'NEEDS_REVIEW']).optional(),
  excludeAlreadyIssued: z.boolean().optional(),
});

export const previewRecipientPdfSchema = z.object({
  certificateTypeId: z.string().uuid(),
  templateId: z.string().uuid(),
  recipientKey: z.string().trim().min(5).max(80),
});

export const confirmIssuanceBatchSchema = z.object({
  certificateTypeId: z.string().uuid(),
  templateId: z.string().uuid(),
  selectionSnapshotId: z.string().uuid().optional(),
  recipientKeys: z.array(z.string().trim().min(5).max(80)).max(2000).optional(),
  idempotencyKey: z.string().trim().min(4).max(120).optional(),
  allowReissueForDuplicates: z.boolean().optional().default(false),
  reissueReason: z.string().trim().max(300).nullable().optional(),
  enableInAppAvailability: z.boolean().optional().default(true),
  enablePushNotification: z.boolean().optional().default(true),
  enableEmailDelivery: z.boolean().optional().default(true),
});

export const listBatchesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['QUEUED', 'PROCESSING', 'COMPLETED', 'COMPLETED_WITH_ERRORS', 'FAILED', 'CANCELLED']).optional(),
  q: z.string().trim().max(120).optional(),
});

export const batchDetailQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  itemStatus: z.enum(['PENDING', 'PROCESSING', 'GENERATED', 'FAILED', 'SKIPPED', 'CANCELLED']).optional(),
});

export const listIssuedCertificatesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['ISSUED', 'SUPERSEDED', 'REVOKED']).optional(),
  certificateTypeId: z.string().uuid().optional(),
  q: z.string().trim().max(160).optional(),
});

export const revokeCertificateSchema = z.object({
  reason: z.string().trim().min(3, 'Revocation reason is required').max(300),
});

export const DELIVERY_STATES = [
  'NOT_REQUESTED',
  'PENDING',
  'PROCESSING',
  'AVAILABLE',
  'ACCEPTED_BY_PROVIDER',
  'DELIVERED',
  'BOUNCED',
  'FAILED',
  'SUPPRESSED',
] as const;

export const listDeliveriesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(160).optional(),
  issuanceStatus: z.enum(['ISSUED', 'SUPERSEDED', 'REVOKED']).optional(),
  appStatus: z.enum(DELIVERY_STATES).optional(),
  pushStatus: z.enum(DELIVERY_STATES).optional(),
  emailStatus: z.enum(DELIVERY_STATES).optional(),
  batchId: z.string().uuid().optional(),
  certificateTypeId: z.string().uuid().optional(),
  errorClassification: z.enum(['TRANSIENT', 'PERMANENT']).optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
});

export const retryDeliveryChannelSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});

export const emailWebhookPayloadSchema = z.object({
  provider: z.string().trim().min(1).max(64).default('smtp-webhook'),
  eventId: z.string().trim().min(1).max(180),
  eventType: z.enum(['DELIVERED', 'BOUNCED', 'DROPPED']),
  providerMessageId: z.string().trim().min(1).max(255),
  timestamp: z.string().trim().min(1),
  reason: z.string().trim().max(400).optional(),
});

export const listParticipantCertificatesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  q: z.string().trim().max(120).optional(),
});

export type ParsedCreateCertificateType = z.infer<typeof createCertificateTypeSchema>;
export type ParsedUpdateCertificateType = z.infer<typeof updateCertificateTypeSchema>;
export type ParsedSearchRecipientsQuery = z.infer<typeof searchRecipientsQuerySchema>;
export type ParsedCreateSelectionSnapshot = z.infer<typeof createSelectionSnapshotSchema>;
export type ParsedConfirmIssuanceBatch = z.infer<typeof confirmIssuanceBatchSchema>;
export type ParsedListBatchesQuery = z.infer<typeof listBatchesQuerySchema>;
export type ParsedBatchDetailQuery = z.infer<typeof batchDetailQuerySchema>;
export type ParsedListIssuedCertificatesQuery = z.infer<typeof listIssuedCertificatesQuerySchema>;
export type ParsedListDeliveriesQuery = z.infer<typeof listDeliveriesQuerySchema>;
export type ParsedListParticipantCertificatesQuery = z.infer<typeof listParticipantCertificatesQuerySchema>;
