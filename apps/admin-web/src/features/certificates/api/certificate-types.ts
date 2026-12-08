export type CertificateTemplateStatus = 'DRAFT' | 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
export type CertificateVersionStatus = 'DRAFT' | 'ACTIVE' | 'SUPERSEDED' | 'ARCHIVED';
export type CertificateOrientation = 'LANDSCAPE' | 'PORTRAIT';
export type CertificateAssetKind = 'BACKGROUND' | 'SIGNATURE' | 'SEAL';
export type CertificateFontFamilyKey = 'DEJAVU_SANS' | 'DEJAVU_SERIF' | 'DEJAVU_MONO';
export type CertificateFontWeight = 300 | 400 | 700;
export type CertificateTextAlign = 'LEFT' | 'CENTER' | 'RIGHT';
export type CertificateVerticalAlign = 'TOP' | 'MIDDLE' | 'BOTTOM';
export type CertificateOverflowPolicy = 'WRAP' | 'AUTO_SHRINK' | 'WRAP_AND_SHRINK';
export type CertificateFieldType = 'DYNAMIC' | 'STATIC_TEXT';

export const CANONICAL_REFERENCE_WIDTH = 1000;

export interface CertificateAsset {
  id: string;
  kind: CertificateAssetKind;
  originalFilename: string;
  mimeType: string;
  byteSize: number;
  widthPx: number;
  heightPx: number;
  sha256: string;
  createdAt: string;
}

export interface CertificateFieldConfig {
  id: string;
  sourceKey: string;
  label: string;
  fieldType: CertificateFieldType;
  staticText?: string | null;
  x: number;
  y: number;
  width: number;
  height: number;
  maxWidth: number;
  zIndex: number;
  fontFamily: CertificateFontFamilyKey;
  fontSize: number;
  fontWeight: CertificateFontWeight;
  lineHeight: number;
  textAlign: CertificateTextAlign;
  verticalAlign: CertificateVerticalAlign;
  color: string;
  gradient?: null;
  overflowPolicy: CertificateOverflowPolicy;
  autoShrink: boolean;
  visible: boolean;
  optional: boolean;
}

export interface CertificateFieldSource {
  sourceKey: string;
  category: 'RECIPIENT' | 'CONFERENCE' | 'PARTICIPATION' | 'CERTIFICATE' | 'CUSTOM';
  label: string;
  dataType: 'STRING' | 'DATE' | 'STATIC_TEXT';
  description: string;
  applicableRecipientTypes: Array<'PARTICIPANT' | 'SPEAKER' | 'VOLUNTEER' | 'ALL'>;
  formattingRule: string;
  requiredForIssuance: boolean;
  available: boolean;
  sampleValue: string;
  longSampleValue: string;
}

export interface CertificateFontDefinition {
  key: CertificateFontFamilyKey;
  label: string;
  cssFamily: string;
  license: string;
  weights: Array<{
    weight: CertificateFontWeight;
    label: string;
    fileName: string;
    publicUrl: string;
  }>;
}

export interface UserSummary {
  id: string;
  name: string;
  email: string;
}

export interface CertificateTemplateVersion {
  id: string;
  templateId: string;
  conferenceEditionId: string;
  versionNumber: number;
  status: CertificateVersionStatus;
  backgroundAssetId: string | null;
  backgroundAsset: CertificateAsset | null;
  canvasWidthPx: number;
  canvasHeightPx: number;
  orientation: CertificateOrientation;
  fields: CertificateFieldConfig[];
  createdBy?: UserSummary | null;
  createdAt: string;
}

export interface CertificateTemplateSummary {
  id: string;
  conferenceEditionId: string;
  title: string;
  description: string | null;
  status: CertificateTemplateStatus;
  currentVersionId: string | null;
  activeVersionId: string | null;
  latestVersionNumber: number;
  revision: number;
  createdBy: UserSummary | null;
  updatedBy: UserSummary | null;
  createdAt: string;
  updatedAt: string;
  currentVersion: {
    id: string;
    versionNumber: number;
    status: CertificateVersionStatus;
    orientation: CertificateOrientation;
    canvasWidthPx: number;
    canvasHeightPx: number;
    fieldCount: number;
    backgroundAsset: CertificateAsset | null;
  } | null;
}

export interface CertificateTemplateDetail {
  id: string;
  organizationId: string;
  conferenceEditionId: string;
  title: string;
  description: string | null;
  status: CertificateTemplateStatus;
  currentVersionId: string | null;
  activeVersionId: string | null;
  latestVersionNumber: number;
  revision: number;
  createdBy: UserSummary | null;
  updatedBy: UserSummary | null;
  createdAt: string;
  updatedAt: string;
  currentVersion: CertificateTemplateVersion | null;
  activeVersion: CertificateTemplateVersion | null;
  versions: CertificateTemplateVersion[];
}

export interface CertificateTemplatePage {
  items: CertificateTemplateSummary[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CertificateTemplateFilters {
  page?: number;
  limit?: number;
  q?: string;
  status?: CertificateTemplateStatus;
  sortBy?: 'updatedAt' | 'title' | 'status' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

export interface CertificateOverview {
  conferenceEditionId: string;
  totalTemplates: number;
  activeTemplates: number;
  draftTemplates: number;
  inactiveTemplates: number;
  archivedTemplates: number;
  certificatesIssued: number;
  issuancePhaseSupported: boolean;
  issuingAuthority: {
    authorityName: string | null;
    authorityTitle: string | null;
    organizationName: string | null;
    signerName: string | null;
    signerDesignation: string | null;
    configured: boolean;
  } | null;
}

export interface CertificateSettings {
  conferenceEditionId: string;
  authorityName: string | null;
  authorityTitle: string | null;
  organizationName: string | null;
  signerName: string | null;
  signerDesignation: string | null;
  signatureAssetId: string | null;
  signatureAsset: CertificateAsset | null;
  sealAssetId: string | null;
  sealAsset: CertificateAsset | null;
  emailSubject: string | null;
  emailBodyTemplate: string | null;
  showRecipientNameOnPublicVerify?: boolean;
  gradientPresets: unknown[];
  revision: number;
  updatedBy: UserSummary | null;
  updatedAt: string | null;
}

export interface CertificatePdfPreviewMetadata {
  pageWidthPt: number;
  pageHeightPt: number;
  warnings: string[];
  pdfByteLength: number;
  versionNumber: number;
  fieldDiagnostics: Array<{
    fieldId: string;
    sourceKey: string;
    renderedText: string;
    effectiveFontSizePt: number;
    baseFontSizePt: number;
    lineCount: number;
    shrunk: boolean;
    unsupportedGlyphsRemoved: boolean;
  }>;
}

// ---------- PHASE 2: CERTIFICATE TYPES, ELIGIBILITY, ISSUANCE & BATCHES ----------

export type CertificateRecipientType =
  | 'PARTICIPANT'
  | 'SPEAKER'
  | 'VOLUNTEER'
  | 'SESSION_CHAIR'
  | 'ORGANIZER';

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

export interface CertificateTypeConfig {
  id: string;
  organizationId: string;
  conferenceEditionId: string;
  code: string;
  name: string;
  description: string | null;
  applicableRecipientTypes: CertificateRecipientType[];
  defaultTemplateId: string | null;
  defaultTemplate?: {
    id: string;
    title: string;
    status: CertificateTemplateStatus;
    activeVersionId: string | null;
  } | null;
  eligibilityPolicy: EligibilityPolicyConfig;
  isActive: boolean;
  allowMultipleIssuances: boolean;
  allowReissue: boolean;
  createdAt: string;
  updatedAt: string;
}

export type EligibilityOutcome = 'ELIGIBLE' | 'INELIGIBLE' | 'NEEDS_REVIEW';
export type DuplicateOutcome = 'NEW_ISSUANCE' | 'ALREADY_ISSUED' | 'PENDING_IN_BATCH';

export interface DiscoveredRecipientRecord {
  recipientKey: string;
  recipientType: CertificateRecipientType;
  recipientEntityId: string;
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  registrationId: string;
  accountStatus: string;
  membershipStatus: string;
  categoryOrRole: string | null;
  organization: string | null;
  eligibility: {
    status: EligibilityOutcome;
    reasons: string[];
    evaluatedAt: string;
    sourceRefs: Record<string, unknown>;
  };
  duplicateStatus: {
    outcome: DuplicateOutcome;
    existingCertificateId: string | null;
    existingCertificateNumber: string | null;
    canReissue: boolean;
  };
  missingRequiredData: string[];
  resolvedFieldData: {
    sessionName: string | null;
    speakerRole: string | null;
    volunteerRole: string | null;
  };
}

export interface RecipientSearchFilters {
  certificateTypeId: string;
  recipientType?: CertificateRecipientType;
  q?: string;
  category?: string;
  eligibilityStatus?: EligibilityOutcome;
  page?: number;
  limit?: number;
  sortBy?: 'name' | 'email' | 'registrationId' | 'recipientType';
  sortOrder?: 'asc' | 'desc';
}

export interface RecipientSearchResponse {
  items: DiscoveredRecipientRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  summary: {
    eligible: number;
    ineligible: number;
    needsReview: number;
    alreadyIssued: number;
  };
}

export interface SelectionSnapshotResult {
  snapshotId: string;
  expiresAt: string;
  template: {
    id: string;
    title: string;
    activeVersionId: string;
    versionNumber: number;
  };
  certificateType: {
    id: string;
    code: string;
    name: string;
    allowMultipleIssuances: boolean;
    allowReissue: boolean;
  };
  summary: {
    totalSelected: number;
    readyCount: number;
    ineligibleCount: number;
    needsReviewCount: number;
    duplicateCount: number;
    reissuableDuplicateCount: number;
    missingDataCount: number;
    appAccountCount?: number;
    activePushDeviceCount?: number;
    verifiedEmailCount?: number;
    noDeliveryChannelCount?: number;
  };
  previewSample: DiscoveredRecipientRecord[];
}

export type CertificateBatchStatus =
  | 'QUEUED'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'COMPLETED_WITH_ERRORS'
  | 'FAILED'
  | 'CANCELLED';

export type CertificateBatchItemStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'GENERATED'
  | 'FAILED'
  | 'SKIPPED'
  | 'CANCELLED';

export type CertificateIssuanceStatus = 'ISSUED' | 'SUPERSEDED' | 'REVOKED';

export interface CertificateBatch {
  id: string;
  organizationId: string;
  conferenceEditionId: string;
  certificateTypeId: string;
  templateId: string;
  templateVersionId: string;
  selectionSnapshotId: string | null;
  createdByUserId: string;
  idempotencyKey: string | null;
  status: CertificateBatchStatus;
  totalRecipients: number;
  eligibleRecipients: number;
  processedCount: number;
  successCount: number;
  failedCount: number;
  skippedCount: number;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  certificateType: { id: string; code: string; name: string };
  template: { id: string; title: string };
}

export interface CertificateBatchItem {
  id: string;
  batchId: string;
  recipientKey: string;
  recipientType: CertificateRecipientType;
  recipientEntityId: string;
  membershipId: string;
  userId: string;
  status: CertificateBatchItemStatus;
  isReissue: boolean;
  replacesCertificateId: string | null;
  certificateId: string | null;
  eligibilitySnapshot: {
    status: EligibilityOutcome;
    reasons: string[];
    evaluatedAt: string;
    sourceRefs?: Record<string, unknown>;
  };
  recipientSnapshot: {
    name?: string;
    email?: string;
    registrationId?: string;
    categoryOrRole?: string | null;
    organization?: string | null;
  };
  attemptCount: number;
  maxAttempts: number;
  errorClassification: 'TRANSIENT' | 'PERMANENT' | null;
  failureReason: string | null;
  processedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CertificateBatchPage {
  items: CertificateBatch[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CertificateBatchDetailResponse {
  batch: CertificateBatch;
  itemsPage: {
    items: CertificateBatchItem[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface IssuedCertificate {
  id: string;
  organizationId: string;
  conferenceEditionId: string;
  certificateTypeId: string;
  templateId: string;
  templateVersionId: string;
  batchId: string | null;
  recipientType: CertificateRecipientType;
  recipientEntityId: string;
  membershipId: string;
  userId: string;
  certificateNumber: string;
  status: CertificateIssuanceStatus;
  isActiveForScope: boolean;
  recipientName: string;
  recipientEmail: string;
  registrationId: string;
  pdfStorageKey: string;
  pdfByteSize: number;
  pdfSha256: string;
  issuedByUserId: string;
  issuedAt: string;
  revokedAt: string | null;
  revokedByUserId: string | null;
  revokeReason: string | null;
  supersededByCertificateId: string | null;
  certificateType: { id: string; code: string; name: string };
  template: { id: string; title: string };
}

export interface IssuedCertificatesPage {
  items: IssuedCertificate[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ---------- PHASE 3: DELIVERY TRACKING, METRICS, RETRIES & PUBLIC VERIFICATION ----------

export type CertificateDeliveryChannel = 'IN_APP' | 'PUSH' | 'EMAIL';

export type CertificateDeliveryState =
  | 'NOT_REQUESTED'
  | 'PENDING'
  | 'PROCESSING'
  | 'AVAILABLE'
  | 'ACCEPTED_BY_PROVIDER'
  | 'DELIVERED'
  | 'BOUNCED'
  | 'FAILED'
  | 'SUPPRESSED';

export interface CertificateDeliveryChannelSummary {
  id: string;
  channel: CertificateDeliveryChannel;
  state: CertificateDeliveryState;
  provider: string | null;
  providerReference: string | null;
  attemptCount: number;
  maxAttempts: number;
  lastAttemptAt: string | null;
  nextRetryAt: string | null;
  deliveredAt: string | null;
  lastErrorCode: string | null;
  lastErrorClassification: 'TRANSIENT' | 'PERMANENT' | null;
  lastErrorMessage: string | null;
}

export interface CertificateDeliveryRecordRow {
  certificateId: string;
  certificateNumber: string;
  verificationToken: string;
  issuanceStatus: CertificateIssuanceStatus;
  issuedAt: string;
  revokedAt: string | null;
  batchId: string | null;
  recipientType: CertificateRecipientType;
  recipientName: string;
  recipientEmail: string | null;
  registrationId: string;
  certificateType: { id: string; code: string; name: string };
  template: { id: string; title: string };
  channels: {
    IN_APP: CertificateDeliveryChannelSummary | null;
    PUSH: CertificateDeliveryChannelSummary | null;
    EMAIL: CertificateDeliveryChannelSummary | null;
  };
}

export interface CertificateDeliveryRecordsPage {
  items: CertificateDeliveryRecordRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CertificateDeliveryAttemptEntry {
  id: string;
  attemptNumber: number;
  channel: CertificateDeliveryChannel;
  provider: string | null;
  providerReference: string | null;
  resultState: CertificateDeliveryState;
  errorClassification: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  triggerReason: string | null;
  attemptedAt: string;
}

export interface CertificateDeliveryHistoryResponse {
  certificateId: string;
  certificateNumber: string;
  issuanceStatus: CertificateIssuanceStatus;
  recipientName: string;
  recipientEmail: string | null;
  certificateTypeName: string;
  channels: Array<
    CertificateDeliveryChannelSummary & {
      retryEligible: boolean;
      attempts: CertificateDeliveryAttemptEntry[];
    }
  >;
}

export interface CertificateOperationalMetrics {
  issuance: {
    totalIssued: number;
    recentIssuedCount: number;
    revokedCount: number;
  };
  inApp: {
    available: number;
    failed: number;
    notRequested: number;
  };
  push: {
    pending: number;
    acceptedByProvider: number;
    failed: number;
    suppressed: number;
    notRequested: number;
  };
  email: {
    pending: number;
    acceptedByProvider: number;
    delivered: number;
    bounced: number;
    failed: number;
    suppressed: number;
    notRequested: number;
  };
  operations: {
    retryBacklog: number;
    batchesInProgress: number;
    needsAttention: number;
    recentBatches: Array<{
      id: string;
      status: CertificateBatchStatus;
      totalRecipients: number;
      successCount: number;
      failedCount: number;
      createdAt: string;
      certificateType: { name: string };
    }>;
  };
}

export interface DeliveryRecordsFilters {
  page?: number;
  limit?: number;
  q?: string;
  issuanceStatus?: CertificateIssuanceStatus;
  appStatus?: CertificateDeliveryState;
  pushStatus?: CertificateDeliveryState;
  emailStatus?: CertificateDeliveryState;
  batchId?: string;
  certificateTypeId?: string;
  errorClassification?: 'TRANSIENT' | 'PERMANENT';
  dateFrom?: string;
  dateTo?: string;
}

export interface PublicCertificateVerificationResult {
  status: 'VALID' | 'REVOKED' | 'NOT_FOUND';
  certificateNumber: string | null;
  certificateTypeName: string | null;
  conferenceName: string | null;
  editionCode: string | null;
  issuingOrganization: string | null;
  issuedAt: string | null;
  revokedAt: string | null;
  recipientName: string | null;
}
