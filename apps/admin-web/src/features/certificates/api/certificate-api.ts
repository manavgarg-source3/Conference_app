import { ApiError, apiRequest } from '@/lib/api/client';
import type {
  CertificateAsset,
  CertificateAssetKind,
  CertificateBatch,
  CertificateBatchDetailResponse,
  CertificateBatchItemStatus,
  CertificateBatchPage,
  CertificateBatchStatus,
  CertificateDeliveryHistoryResponse,
  CertificateDeliveryRecordsPage,
  CertificateFieldConfig,
  CertificateFieldSource,
  CertificateFontDefinition,
  CertificateIssuanceStatus,
  CertificateOperationalMetrics,
  CertificateOverview,
  CertificatePdfPreviewMetadata,
  CertificateRecipientType,
  CertificateSettings,
  CertificateTemplateDetail,
  CertificateTemplateFilters,
  CertificateTemplatePage,
  CertificateTypeConfig,
  DeliveryRecordsFilters,
  EligibilityOutcome,
  EligibilityPolicyConfig,
  IssuedCertificate,
  IssuedCertificatesPage,
  PublicCertificateVerificationResult,
  RecipientSearchFilters,
  RecipientSearchResponse,
  SelectionSnapshotResult,
} from './certificate-types';

const base = (editionId: string) =>
  `/admin/conferences/${encodeURIComponent(editionId)}/certificates`;

const authHeaders = (accessToken: string): HeadersInit => ({
  Authorization: `Bearer ${accessToken}`,
});

function backendOriginUrl(): string {
  const value = process.env.NEXT_PUBLIC_BACKEND_API_URL?.trim();
  if (!value) throw new ApiError('The backend API is not configured.', 0, 'API_NOT_CONFIGURED');
  return value.replace(/\/$/, '');
}

export const certificateApi = {
  getOverview(accessToken: string, editionId: string, signal?: AbortSignal) {
    return apiRequest<CertificateOverview>(`${base(editionId)}/overview`, {
      headers: authHeaders(accessToken),
      signal,
    });
  },

  async getFieldRegistry(accessToken: string, editionId: string, signal?: AbortSignal) {
    const res = await apiRequest<{ fields: CertificateFieldSource[] }>(
      `${base(editionId)}/field-registry`,
      { headers: authHeaders(accessToken), signal }
    );
    return res.fields;
  },

  async getFonts(accessToken: string, editionId: string, signal?: AbortSignal) {
    const res = await apiRequest<{ fonts: CertificateFontDefinition[] }>(
      `${base(editionId)}/fonts`,
      { headers: authHeaders(accessToken), signal }
    );
    return res.fonts;
  },

  listTemplates(
    accessToken: string,
    editionId: string,
    filters: CertificateTemplateFilters = {},
    signal?: AbortSignal
  ) {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.q?.trim()) params.set('q', filters.q.trim());
    if (filters.status) params.set('status', filters.status);
    if (filters.sortBy) params.set('sortBy', filters.sortBy);
    if (filters.sortOrder) params.set('sortOrder', filters.sortOrder);
    const qs = params.toString();
    return apiRequest<CertificateTemplatePage>(
      `${base(editionId)}/templates${qs ? `?${qs}` : ''}`,
      { headers: authHeaders(accessToken), signal }
    );
  },

  getTemplate(accessToken: string, editionId: string, templateId: string, signal?: AbortSignal) {
    return apiRequest<CertificateTemplateDetail>(
      `${base(editionId)}/templates/${encodeURIComponent(templateId)}`,
      { headers: authHeaders(accessToken), signal }
    );
  },

  createTemplate(
    accessToken: string,
    editionId: string,
    input: {
      title: string;
      description?: string | null;
      backgroundAssetId?: string | null;
      fields?: CertificateFieldConfig[];
    }
  ) {
    return apiRequest<CertificateTemplateDetail>(`${base(editionId)}/templates`, {
      method: 'POST',
      headers: { ...authHeaders(accessToken), 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  },

  updateTemplate(
    accessToken: string,
    editionId: string,
    templateId: string,
    input: {
      title?: string;
      description?: string | null;
      backgroundAssetId?: string | null;
      fields?: CertificateFieldConfig[];
      expectedRevision: number;
    }
  ) {
    return apiRequest<CertificateTemplateDetail>(
      `${base(editionId)}/templates/${encodeURIComponent(templateId)}`,
      {
        method: 'PATCH',
        headers: { ...authHeaders(accessToken), 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }
    );
  },

  duplicateTemplate(accessToken: string, editionId: string, templateId: string) {
    return apiRequest<CertificateTemplateDetail>(
      `${base(editionId)}/templates/${encodeURIComponent(templateId)}/duplicate`,
      {
        method: 'POST',
        headers: authHeaders(accessToken),
        body: JSON.stringify({}),
      }
    );
  },

  activateTemplate(accessToken: string, editionId: string, templateId: string) {
    return apiRequest<CertificateTemplateDetail>(
      `${base(editionId)}/templates/${encodeURIComponent(templateId)}/activate`,
      {
        method: 'POST',
        headers: authHeaders(accessToken),
        body: JSON.stringify({}),
      }
    );
  },

  deactivateTemplate(accessToken: string, editionId: string, templateId: string) {
    return apiRequest<CertificateTemplateDetail>(
      `${base(editionId)}/templates/${encodeURIComponent(templateId)}/deactivate`,
      {
        method: 'POST',
        headers: authHeaders(accessToken),
        body: JSON.stringify({}),
      }
    );
  },

  archiveTemplate(accessToken: string, editionId: string, templateId: string) {
    return apiRequest<CertificateTemplateDetail>(
      `${base(editionId)}/templates/${encodeURIComponent(templateId)}/archive`,
      {
        method: 'POST',
        headers: authHeaders(accessToken),
        body: JSON.stringify({}),
      }
    );
  },

  async uploadAsset(
    accessToken: string,
    editionId: string,
    kind: CertificateAssetKind,
    file: File
  ): Promise<CertificateAsset> {
    const contentType =
      file.type === 'image/jpeg' || file.type === 'image/jpg' ? 'image/jpeg' : 'image/png';
    const res = await fetch(
      `${backendOriginUrl()}${base(editionId)}/assets/upload?kind=${encodeURIComponent(kind)}&filename=${encodeURIComponent(file.name)}`,
      {
        method: 'POST',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': contentType,
        },
        body: file,
      }
    );
    const json = (await res.json()) as { success?: boolean; data?: CertificateAsset; message?: string; error?: { code?: string } };
    if (!res.ok || !json.data) {
      throw new ApiError(
        json.message || 'Image upload failed.',
        res.status,
        json.error?.code || 'UPLOAD_FAILED'
      );
    }
    return json.data;
  },

  async fetchAssetObjectUrl(
    accessToken: string,
    editionId: string,
    assetId: string,
    signal?: AbortSignal
  ): Promise<string> {
    const res = await fetch(
      `${backendOriginUrl()}${base(editionId)}/assets/${encodeURIComponent(assetId)}/content`,
      {
        headers: authHeaders(accessToken),
        credentials: 'include',
        signal,
      }
    );
    if (!res.ok) {
      throw new ApiError('Failed to load certificate asset.', res.status, 'ASSET_LOAD_FAILED');
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  previewPdfMetadata(
    accessToken: string,
    editionId: string,
    templateId: string,
    input: { longNameMode?: boolean; versionId?: string } = {}
  ) {
    return apiRequest<CertificatePdfPreviewMetadata>(
      `${base(editionId)}/templates/${encodeURIComponent(templateId)}/preview-pdf?format=metadata`,
      {
        method: 'POST',
        headers: { ...authHeaders(accessToken), 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }
    );
  },

  async downloadPreviewPdf(
    accessToken: string,
    editionId: string,
    templateId: string,
    input: { longNameMode?: boolean; versionId?: string } = {}
  ): Promise<{ blob: Blob; warnings: string[] }> {
    const res = await fetch(
      `${backendOriginUrl()}${base(editionId)}/templates/${encodeURIComponent(templateId)}/preview-pdf`,
      {
        method: 'POST',
        credentials: 'include',
        headers: {
          ...authHeaders(accessToken),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(input),
      }
    );
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as { message?: string; error?: { code?: string } };
      throw new ApiError(
        payload.message || 'PDF preview generation failed.',
        res.status,
        payload.error?.code || 'PDF_PREVIEW_FAILED'
      );
    }
    let warnings: string[] = [];
    const header = res.headers.get('X-Certificate-Warnings');
    if (header) {
      try {
        warnings = JSON.parse(header) as string[];
      } catch {
        warnings = [];
      }
    }
    const blob = await res.blob();
    return { blob, warnings };
  },

  getSettings(accessToken: string, editionId: string, signal?: AbortSignal) {
    return apiRequest<CertificateSettings>(`${base(editionId)}/settings`, {
      headers: authHeaders(accessToken),
      signal,
    });
  },

  updateSettings(
    accessToken: string,
    editionId: string,
    input: {
      authorityName?: string | null;
      authorityTitle?: string | null;
      organizationName?: string | null;
      signerName?: string | null;
      signerDesignation?: string | null;
      signatureAssetId?: string | null;
      sealAssetId?: string | null;
      emailSubject?: string | null;
      emailBodyTemplate?: string | null;
      showRecipientNameOnPublicVerify?: boolean;
      expectedRevision?: number;
    }
  ) {
    return apiRequest<CertificateSettings>(`${base(editionId)}/settings`, {
      method: 'PUT',
      headers: { ...authHeaders(accessToken), 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  },

  // ---------- PHASE 2: CERTIFICATE TYPES, ELIGIBILITY, ISSUANCE & BATCHES ----------

  listCertificateTypes(
    accessToken: string,
    editionId: string,
    activeOnly = false,
    signal?: AbortSignal
  ): Promise<CertificateTypeConfig[]> {
    return apiRequest<CertificateTypeConfig[]>(
      `${base(editionId)}/types${activeOnly ? '?activeOnly=true' : ''}`,
      { headers: authHeaders(accessToken), signal }
    );
  },

  createCertificateType(
    accessToken: string,
    editionId: string,
    input: {
      code: string;
      name: string;
      description?: string | null;
      applicableRecipientTypes: CertificateRecipientType[];
      defaultTemplateId?: string | null;
      eligibilityPolicy: EligibilityPolicyConfig;
      isActive?: boolean;
      allowMultipleIssuances?: boolean;
      allowReissue?: boolean;
    }
  ) {
    return apiRequest<CertificateTypeConfig>(`${base(editionId)}/types`, {
      method: 'POST',
      headers: { ...authHeaders(accessToken), 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  },

  updateCertificateType(
    accessToken: string,
    editionId: string,
    typeId: string,
    input: Partial<{
      name: string;
      description: string | null;
      applicableRecipientTypes: CertificateRecipientType[];
      defaultTemplateId: string | null;
      eligibilityPolicy: EligibilityPolicyConfig;
      isActive: boolean;
      allowMultipleIssuances: boolean;
      allowReissue: boolean;
    }>
  ) {
    return apiRequest<CertificateTypeConfig>(
      `${base(editionId)}/types/${encodeURIComponent(typeId)}`,
      {
        method: 'PATCH',
        headers: { ...authHeaders(accessToken), 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }
    );
  },

  searchRecipients(
    accessToken: string,
    editionId: string,
    filters: RecipientSearchFilters,
    signal?: AbortSignal
  ) {
    const params = new URLSearchParams();
    params.set('certificateTypeId', filters.certificateTypeId);
    if (filters.recipientType) params.set('recipientType', filters.recipientType);
    if (filters.q?.trim()) params.set('q', filters.q.trim());
    if (filters.category?.trim()) params.set('category', filters.category.trim());
    if (filters.eligibilityStatus) params.set('eligibilityStatus', filters.eligibilityStatus);
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.sortBy) params.set('sortBy', filters.sortBy);
    if (filters.sortOrder) params.set('sortOrder', filters.sortOrder);

    return apiRequest<RecipientSearchResponse>(
      `${base(editionId)}/recipients/search?${params.toString()}`,
      { headers: authHeaders(accessToken), signal }
    );
  },

  createSelectionSnapshot(
    accessToken: string,
    editionId: string,
    input: {
      certificateTypeId: string;
      templateId: string;
      mode: 'EXPLICIT' | 'ALL_MATCHING';
      recipientKeys?: string[];
      recipientType?: CertificateRecipientType;
      q?: string;
      category?: string;
      eligibilityStatus?: EligibilityOutcome;
      excludeAlreadyIssued?: boolean;
    }
  ) {
    return apiRequest<SelectionSnapshotResult>(`${base(editionId)}/selection-snapshots`, {
      method: 'POST',
      headers: { ...authHeaders(accessToken), 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  },

  previewRecipientPdfMetadata(
    accessToken: string,
    editionId: string,
    input: {
      certificateTypeId: string;
      templateId: string;
      recipientKey: string;
    }
  ) {
    return apiRequest<CertificatePdfPreviewMetadata>(
      `${base(editionId)}/issuance/preview-recipient-pdf?format=metadata`,
      {
        method: 'POST',
        headers: { ...authHeaders(accessToken), 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }
    );
  },

  async downloadRecipientPreviewPdf(
    accessToken: string,
    editionId: string,
    input: {
      certificateTypeId: string;
      templateId: string;
      recipientKey: string;
    }
  ): Promise<{ blob: Blob; warnings: string[] }> {
    const res = await fetch(
      `${backendOriginUrl()}${base(editionId)}/issuance/preview-recipient-pdf`,
      {
        method: 'POST',
        credentials: 'include',
        headers: {
          ...authHeaders(accessToken),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(input),
      }
    );
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as { message?: string; error?: { code?: string } };
      throw new ApiError(
        payload.message || 'Recipient PDF preview failed.',
        res.status,
        payload.error?.code || 'RECIPIENT_PREVIEW_FAILED'
      );
    }
    let warnings: string[] = [];
    const header = res.headers.get('X-Certificate-Warnings');
    if (header) {
      try {
        warnings = JSON.parse(header) as string[];
      } catch {
        warnings = [];
      }
    }
    const blob = await res.blob();
    return { blob, warnings };
  },

  confirmIssuanceBatch(
    accessToken: string,
    editionId: string,
    input: {
      certificateTypeId: string;
      templateId: string;
      selectionSnapshotId?: string;
      recipientKeys?: string[];
      idempotencyKey?: string;
      allowReissueForDuplicates?: boolean;
      reissueReason?: string | null;
      enableInAppAvailability?: boolean;
      enablePushNotification?: boolean;
      enableEmailDelivery?: boolean;
    }
  ) {
    return apiRequest<{ batch: CertificateBatch; deduplicated: boolean }>(
      `${base(editionId)}/issuance/batches`,
      {
        method: 'POST',
        headers: { ...authHeaders(accessToken), 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }
    );
  },

  listBatches(
    accessToken: string,
    editionId: string,
    filters: { page?: number; limit?: number; status?: CertificateBatchStatus; q?: string } = {},
    signal?: AbortSignal
  ) {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.status) params.set('status', filters.status);
    if (filters.q?.trim()) params.set('q', filters.q.trim());
    const qs = params.toString();
    return apiRequest<CertificateBatchPage>(
      `${base(editionId)}/issuance/batches${qs ? `?${qs}` : ''}`,
      { headers: authHeaders(accessToken), signal }
    );
  },

  getBatchDetail(
    accessToken: string,
    editionId: string,
    batchId: string,
    filters: { page?: number; limit?: number; itemStatus?: CertificateBatchItemStatus } = {},
    signal?: AbortSignal
  ) {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.itemStatus) params.set('itemStatus', filters.itemStatus);
    const qs = params.toString();
    return apiRequest<CertificateBatchDetailResponse>(
      `${base(editionId)}/issuance/batches/${encodeURIComponent(batchId)}${qs ? `?${qs}` : ''}`,
      { headers: authHeaders(accessToken), signal }
    );
  },

  retryFailedBatchItems(accessToken: string, editionId: string, batchId: string) {
    return apiRequest<{ retriedCount: number }>(
      `${base(editionId)}/issuance/batches/${encodeURIComponent(batchId)}/retry-failed`,
      { method: 'POST', headers: authHeaders(accessToken) }
    );
  },

  cancelPendingBatch(accessToken: string, editionId: string, batchId: string) {
    return apiRequest<{ cancelledCount: number }>(
      `${base(editionId)}/issuance/batches/${encodeURIComponent(batchId)}/cancel-pending`,
      { method: 'POST', headers: authHeaders(accessToken) }
    );
  },

  async downloadBatchCsv(
    accessToken: string,
    editionId: string,
    batchId: string
  ): Promise<Blob> {
    const res = await fetch(
      `${backendOriginUrl()}${base(editionId)}/issuance/batches/${encodeURIComponent(batchId)}/export-csv`,
      {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(accessToken),
      }
    );
    if (!res.ok) {
      throw new ApiError('Failed to export batch CSV.', res.status, 'EXPORT_FAILED');
    }
    return res.blob();
  },

  listIssuedCertificates(
    accessToken: string,
    editionId: string,
    filters: {
      page?: number;
      limit?: number;
      status?: CertificateIssuanceStatus;
      certificateTypeId?: string;
      q?: string;
    } = {},
    signal?: AbortSignal
  ) {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.status) params.set('status', filters.status);
    if (filters.certificateTypeId) params.set('certificateTypeId', filters.certificateTypeId);
    if (filters.q?.trim()) params.set('q', filters.q.trim());
    const qs = params.toString();
    return apiRequest<IssuedCertificatesPage>(
      `${base(editionId)}/issued${qs ? `?${qs}` : ''}`,
      { headers: authHeaders(accessToken), signal }
    );
  },

  getIssuedCertificate(
    accessToken: string,
    editionId: string,
    certificateId: string,
    signal?: AbortSignal
  ) {
    return apiRequest<IssuedCertificate>(
      `${base(editionId)}/issued/${encodeURIComponent(certificateId)}`,
      { headers: authHeaders(accessToken), signal }
    );
  },

  async downloadIssuedCertificatePdf(
    accessToken: string,
    editionId: string,
    certificateId: string
  ): Promise<Blob> {
    const res = await fetch(
      `${backendOriginUrl()}${base(editionId)}/issued/${encodeURIComponent(certificateId)}/pdf`,
      {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(accessToken),
      }
    );
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as { message?: string; error?: { code?: string } };
      throw new ApiError(
        payload.message || 'Failed to download certificate PDF.',
        res.status,
        payload.error?.code || 'PDF_DOWNLOAD_FAILED'
      );
    }
    return res.blob();
  },

  revokeCertificate(
    accessToken: string,
    editionId: string,
    certificateId: string,
    reason: string
  ) {
    return apiRequest<IssuedCertificate>(
      `${base(editionId)}/issued/${encodeURIComponent(certificateId)}/revoke`,
      {
        method: 'POST',
        headers: { ...authHeaders(accessToken), 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      }
    );
  },

  // ---------- PHASE 3: DELIVERY RECORDS, METRICS, RETRIES & PUBLIC VERIFY ----------

  getOperationalMetrics(accessToken: string, editionId: string, signal?: AbortSignal) {
    return apiRequest<CertificateOperationalMetrics>(`${base(editionId)}/deliveries/metrics`, {
      headers: authHeaders(accessToken),
      signal,
    });
  },

  listDeliveryRecords(
    accessToken: string,
    editionId: string,
    filters: DeliveryRecordsFilters = {},
    signal?: AbortSignal
  ) {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.q?.trim()) params.set('q', filters.q.trim());
    if (filters.issuanceStatus) params.set('issuanceStatus', filters.issuanceStatus);
    if (filters.appStatus) params.set('appStatus', filters.appStatus);
    if (filters.pushStatus) params.set('pushStatus', filters.pushStatus);
    if (filters.emailStatus) params.set('emailStatus', filters.emailStatus);
    if (filters.batchId) params.set('batchId', filters.batchId);
    if (filters.certificateTypeId) params.set('certificateTypeId', filters.certificateTypeId);
    if (filters.errorClassification) params.set('errorClassification', filters.errorClassification);
    if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
    if (filters.dateTo) params.set('dateTo', filters.dateTo);
    const qs = params.toString();
    return apiRequest<CertificateDeliveryRecordsPage>(
      `${base(editionId)}/deliveries${qs ? `?${qs}` : ''}`,
      { headers: authHeaders(accessToken), signal }
    );
  },

  getDeliveryHistory(
    accessToken: string,
    editionId: string,
    certificateId: string,
    signal?: AbortSignal
  ) {
    return apiRequest<CertificateDeliveryHistoryResponse>(
      `${base(editionId)}/deliveries/${encodeURIComponent(certificateId)}/history`,
      { headers: authHeaders(accessToken), signal }
    );
  },

  retryPushDelivery(
    accessToken: string,
    editionId: string,
    certificateId: string,
    reason?: string
  ) {
    return apiRequest<unknown>(
      `${base(editionId)}/deliveries/${encodeURIComponent(certificateId)}/retry-push`,
      {
        method: 'POST',
        headers: { ...authHeaders(accessToken), 'Content-Type': 'application/json' },
        body: JSON.stringify(reason ? { reason } : {}),
      }
    );
  },

  retryEmailDelivery(
    accessToken: string,
    editionId: string,
    certificateId: string,
    reason?: string
  ) {
    return apiRequest<unknown>(
      `${base(editionId)}/deliveries/${encodeURIComponent(certificateId)}/retry-email`,
      {
        method: 'POST',
        headers: { ...authHeaders(accessToken), 'Content-Type': 'application/json' },
        body: JSON.stringify(reason ? { reason } : {}),
      }
    );
  },

  async downloadDeliveriesCsv(
    accessToken: string,
    editionId: string,
    filters: DeliveryRecordsFilters = {}
  ): Promise<Blob> {
    const params = new URLSearchParams();
    if (filters.q?.trim()) params.set('q', filters.q.trim());
    if (filters.issuanceStatus) params.set('issuanceStatus', filters.issuanceStatus);
    if (filters.appStatus) params.set('appStatus', filters.appStatus);
    if (filters.pushStatus) params.set('pushStatus', filters.pushStatus);
    if (filters.emailStatus) params.set('emailStatus', filters.emailStatus);
    if (filters.batchId) params.set('batchId', filters.batchId);
    if (filters.certificateTypeId) params.set('certificateTypeId', filters.certificateTypeId);
    if (filters.errorClassification) params.set('errorClassification', filters.errorClassification);
    if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
    if (filters.dateTo) params.set('dateTo', filters.dateTo);
    const qs = params.toString();

    const res = await fetch(
      `${backendOriginUrl()}${base(editionId)}/deliveries/export-csv${qs ? `?${qs}` : ''}`,
      {
        method: 'GET',
        credentials: 'include',
        headers: authHeaders(accessToken),
      }
    );
    if (!res.ok) {
      throw new ApiError('Failed to export delivery records CSV.', res.status, 'EXPORT_FAILED');
    }
    return res.blob();
  },

  verifyPublicCertificate(verificationToken: string, signal?: AbortSignal) {
    return apiRequest<PublicCertificateVerificationResult>(
      `/public/certificates/verify/${encodeURIComponent(verificationToken)}`,
      { signal }
    );
  },
};
