import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/components/providers/session-provider';
import { subscribeRealtime } from '@/lib/realtime/socket-client';
import { certificateApi } from '../api/certificate-api';
import type {
  CertificateAssetKind,
  CertificateBatchItemStatus,
  CertificateBatchStatus,
  CertificateFieldConfig,
  CertificateIssuanceStatus,
  CertificateRecipientType,
  CertificateTemplateFilters,
  DeliveryRecordsFilters,
  EligibilityOutcome,
  EligibilityPolicyConfig,
  RecipientSearchFilters,
} from '../api/certificate-types';

export function useCertificateOverview(editionId: string | undefined) {
  const { accessToken, hasPermission } = useSession();
  const canRead =
    hasPermission('certificate.template.read') || hasPermission('certificate.template.manage');

  return useQuery({
    queryKey: ['certificate-overview', editionId],
    queryFn: ({ signal }) => certificateApi.getOverview(accessToken!, editionId!, signal),
    enabled: Boolean(accessToken && editionId && canRead),
  });
}

export function useCertificateFieldRegistry(editionId: string | undefined) {
  const { accessToken, hasPermission } = useSession();
  const canRead =
    hasPermission('certificate.template.read') || hasPermission('certificate.template.manage');

  return useQuery({
    queryKey: ['certificate-field-registry', editionId],
    queryFn: ({ signal }) => certificateApi.getFieldRegistry(accessToken!, editionId!, signal),
    enabled: Boolean(accessToken && editionId && canRead),
    staleTime: 5 * 60 * 1000,
  });
}

export function useCertificateFonts(editionId: string | undefined) {
  const { accessToken, hasPermission } = useSession();
  const canRead =
    hasPermission('certificate.template.read') || hasPermission('certificate.template.manage');

  return useQuery({
    queryKey: ['certificate-fonts', editionId],
    queryFn: ({ signal }) => certificateApi.getFonts(accessToken!, editionId!, signal),
    enabled: Boolean(accessToken && editionId && canRead),
    staleTime: 10 * 60 * 1000,
  });
}

export function useCertificateTemplates(
  editionId: string | undefined,
  filters: CertificateTemplateFilters
) {
  const { accessToken, hasPermission } = useSession();
  const canRead =
    hasPermission('certificate.template.read') || hasPermission('certificate.template.manage');

  return useQuery({
    queryKey: ['certificate-templates', editionId, filters],
    queryFn: ({ signal }) =>
      certificateApi.listTemplates(accessToken!, editionId!, filters, signal),
    enabled: Boolean(accessToken && editionId && canRead),
  });
}

export function useCertificateTemplate(editionId: string | undefined, templateId: string | undefined) {
  const { accessToken, hasPermission } = useSession();
  const canRead =
    hasPermission('certificate.template.read') || hasPermission('certificate.template.manage');

  return useQuery({
    queryKey: ['certificate-template', editionId, templateId],
    queryFn: ({ signal }) =>
      certificateApi.getTemplate(accessToken!, editionId!, templateId!, signal),
    enabled: Boolean(accessToken && editionId && templateId && canRead),
  });
}

export function useCertificateSettings(editionId: string | undefined) {
  const { accessToken, hasPermission } = useSession();
  const canRead =
    hasPermission('certificate.settings.read') ||
    hasPermission('certificate.settings.manage') ||
    hasPermission('certificate.template.read');

  return useQuery({
    queryKey: ['certificate-settings', editionId],
    queryFn: ({ signal }) => certificateApi.getSettings(accessToken!, editionId!, signal),
    enabled: Boolean(accessToken && editionId && canRead),
  });
}

export function useCertificateMutations(editionId: string | undefined) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();

  const invalidateAll = async (templateId?: string) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['certificate-templates', editionId] }),
      queryClient.invalidateQueries({ queryKey: ['certificate-overview', editionId] }),
      ...(templateId
        ? [queryClient.invalidateQueries({ queryKey: ['certificate-template', editionId, templateId] })]
        : []),
    ]);
  };

  const uploadAsset = useMutation({
    mutationFn: ({ kind, file }: { kind: CertificateAssetKind; file: File }) => {
      if (!accessToken || !editionId) throw new Error('Conference edition required.');
      return certificateApi.uploadAsset(accessToken, editionId, kind, file);
    },
  });

  const createTemplate = useMutation({
    mutationFn: (input: {
      title: string;
      description?: string | null;
      backgroundAssetId?: string | null;
      fields?: CertificateFieldConfig[];
    }) => {
      if (!accessToken || !editionId) throw new Error('Conference edition required.');
      return certificateApi.createTemplate(accessToken, editionId, input);
    },
    onSuccess: (created) => invalidateAll(created.id),
  });

  const updateTemplate = useMutation({
    mutationFn: ({
      templateId,
      input,
    }: {
      templateId: string;
      input: {
        title?: string;
        description?: string | null;
        backgroundAssetId?: string | null;
        fields?: CertificateFieldConfig[];
        expectedRevision: number;
      };
    }) => {
      if (!accessToken || !editionId) throw new Error('Conference edition required.');
      return certificateApi.updateTemplate(accessToken, editionId, templateId, input);
    },
    onSuccess: (updated) => invalidateAll(updated.id),
  });

  const duplicateTemplate = useMutation({
    mutationFn: (templateId: string) => {
      if (!accessToken || !editionId) throw new Error('Conference edition required.');
      return certificateApi.duplicateTemplate(accessToken, editionId, templateId);
    },
    onSuccess: () => invalidateAll(),
  });

  const activateTemplate = useMutation({
    mutationFn: (templateId: string) => {
      if (!accessToken || !editionId) throw new Error('Conference edition required.');
      return certificateApi.activateTemplate(accessToken, editionId, templateId);
    },
    onSuccess: (updated) => invalidateAll(updated.id),
  });

  const deactivateTemplate = useMutation({
    mutationFn: (templateId: string) => {
      if (!accessToken || !editionId) throw new Error('Conference edition required.');
      return certificateApi.deactivateTemplate(accessToken, editionId, templateId);
    },
    onSuccess: (updated) => invalidateAll(updated.id),
  });

  const archiveTemplate = useMutation({
    mutationFn: (templateId: string) => {
      if (!accessToken || !editionId) throw new Error('Conference edition required.');
      return certificateApi.archiveTemplate(accessToken, editionId, templateId);
    },
    onSuccess: (updated) => invalidateAll(updated.id),
  });

  const updateSettings = useMutation({
    mutationFn: (input: {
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
    }) => {
      if (!accessToken || !editionId) throw new Error('Conference edition required.');
      return certificateApi.updateSettings(accessToken, editionId, input);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['certificate-settings', editionId] }),
        queryClient.invalidateQueries({ queryKey: ['certificate-overview', editionId] }),
      ]);
    },
  });

  return {
    uploadAsset,
    createTemplate,
    updateTemplate,
    duplicateTemplate,
    activateTemplate,
    deactivateTemplate,
    archiveTemplate,
    updateSettings,
  };
}

// ---------- PHASE 2 HOOKS ----------

export function useCertificateTypes(editionId: string | undefined, activeOnly = false) {
  const { accessToken, hasPermission } = useSession();
  const canRead =
    hasPermission('certificate.issue') ||
    hasPermission('certificate.template.read') ||
    hasPermission('certificate.template.manage');

  return useQuery({
    queryKey: ['certificate-types', editionId, activeOnly],
    queryFn: ({ signal }) =>
      certificateApi.listCertificateTypes(accessToken!, editionId!, activeOnly, signal),
    enabled: Boolean(accessToken && editionId && canRead),
  });
}

export function useCertificateRecipientSearch(
  editionId: string | undefined,
  filters: RecipientSearchFilters | null
) {
  const { accessToken, hasPermission } = useSession();
  const canRead =
    hasPermission('certificate.issue') || hasPermission('certificate.template.read');

  return useQuery({
    queryKey: ['certificate-recipient-search', editionId, filters],
    queryFn: ({ signal }) =>
      certificateApi.searchRecipients(accessToken!, editionId!, filters!, signal),
    enabled: Boolean(
      accessToken && editionId && canRead && filters && filters.certificateTypeId
    ),
  });
}

export function useCertificateBatches(
  editionId: string | undefined,
  filters: { page?: number; limit?: number; status?: CertificateBatchStatus; q?: string } = {}
) {
  const { accessToken, hasPermission } = useSession();
  const canRead =
    hasPermission('certificate.issue') ||
    hasPermission('certificate.template.read') ||
    hasPermission('certificate.template.manage');

  return useQuery({
    queryKey: ['certificate-batches', editionId, filters],
    queryFn: ({ signal }) =>
      certificateApi.listBatches(accessToken!, editionId!, filters, signal),
    enabled: Boolean(accessToken && editionId && canRead),
    refetchInterval: (query) => {
      const hasActive = query.state.data?.items.some(
        (b) => b.status === 'QUEUED' || b.status === 'PROCESSING'
      );
      return hasActive ? 2500 : false;
    },
  });
}

export function useCertificateBatchDetail(
  editionId: string | undefined,
  batchId: string | undefined,
  filters: { page?: number; limit?: number; itemStatus?: CertificateBatchItemStatus } = {}
) {
  const { accessToken, hasPermission } = useSession();
  const canRead =
    hasPermission('certificate.issue') ||
    hasPermission('certificate.template.read') ||
    hasPermission('certificate.template.manage');

  return useQuery({
    queryKey: ['certificate-batch-detail', editionId, batchId, filters],
    queryFn: ({ signal }) =>
      certificateApi.getBatchDetail(accessToken!, editionId!, batchId!, filters, signal),
    enabled: Boolean(accessToken && editionId && batchId && canRead),
    refetchInterval: (query) => {
      const status = query.state.data?.batch.status;
      return status === 'QUEUED' || status === 'PROCESSING' ? 2000 : false;
    },
  });
}

export function useIssuedCertificates(
  editionId: string | undefined,
  filters: {
    page?: number;
    limit?: number;
    status?: CertificateIssuanceStatus;
    certificateTypeId?: string;
    q?: string;
  } = {}
) {
  const { accessToken, hasPermission } = useSession();
  const canRead =
    hasPermission('certificate.issue') ||
    hasPermission('certificate.template.read') ||
    hasPermission('certificate.template.manage');

  return useQuery({
    queryKey: ['certificate-issued', editionId, filters],
    queryFn: ({ signal }) =>
      certificateApi.listIssuedCertificates(accessToken!, editionId!, filters, signal),
    enabled: Boolean(accessToken && editionId && canRead),
  });
}

export function useCertificateRealtimeUpdates(editionId: string | undefined) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!accessToken || !editionId) return;
    return subscribeRealtime(
      accessToken,
      editionId,
      'certificates',
      ['certificate.batch.progress', 'certificate.delivery.updated'],
      () => {
        void queryClient.invalidateQueries({ queryKey: ['certificate-batches', editionId] });
        void queryClient.invalidateQueries({ queryKey: ['certificate-batch-detail', editionId] });
        void queryClient.invalidateQueries({ queryKey: ['certificate-issued', editionId] });
        void queryClient.invalidateQueries({ queryKey: ['certificate-overview', editionId] });
        void queryClient.invalidateQueries({ queryKey: ['certificate-deliveries', editionId] });
        void queryClient.invalidateQueries({ queryKey: ['certificate-delivery-metrics', editionId] });
        void queryClient.invalidateQueries({ queryKey: ['certificate-delivery-history', editionId] });
      }
    );
  }, [accessToken, editionId, queryClient]);
}

export function useCertificateDeliveryMetrics(editionId: string | undefined) {
  const { accessToken, hasPermission } = useSession();
  const canRead =
    hasPermission('certificate.delivery.read') ||
    hasPermission('certificate.issue') ||
    hasPermission('certificate.template.read');

  return useQuery({
    queryKey: ['certificate-delivery-metrics', editionId],
    queryFn: ({ signal }) => certificateApi.getOperationalMetrics(accessToken!, editionId!, signal),
    enabled: Boolean(accessToken && editionId && canRead),
  });
}

export function useCertificateDeliveries(
  editionId: string | undefined,
  filters: DeliveryRecordsFilters
) {
  const { accessToken, hasPermission } = useSession();
  const canRead =
    hasPermission('certificate.delivery.read') ||
    hasPermission('certificate.issue') ||
    hasPermission('certificate.template.read');

  return useQuery({
    queryKey: ['certificate-deliveries', editionId, filters],
    queryFn: ({ signal }) =>
      certificateApi.listDeliveryRecords(accessToken!, editionId!, filters, signal),
    enabled: Boolean(accessToken && editionId && canRead),
  });
}

export function useCertificateDeliveryHistory(
  editionId: string | undefined,
  certificateId: string | null
) {
  const { accessToken, hasPermission } = useSession();
  const canRead =
    hasPermission('certificate.delivery.read') ||
    hasPermission('certificate.issue') ||
    hasPermission('certificate.template.read');

  return useQuery({
    queryKey: ['certificate-delivery-history', editionId, certificateId],
    queryFn: ({ signal }) =>
      certificateApi.getDeliveryHistory(accessToken!, editionId!, certificateId!, signal),
    enabled: Boolean(accessToken && editionId && certificateId && canRead),
  });
}

export function useCertificateIssuanceMutations(editionId: string | undefined) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();

  const invalidateIssuance = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['certificate-batches', editionId] }),
      queryClient.invalidateQueries({ queryKey: ['certificate-batch-detail', editionId] }),
      queryClient.invalidateQueries({ queryKey: ['certificate-issued', editionId] }),
      queryClient.invalidateQueries({ queryKey: ['certificate-overview', editionId] }),
      queryClient.invalidateQueries({ queryKey: ['certificate-recipient-search', editionId] }),
      queryClient.invalidateQueries({ queryKey: ['certificate-deliveries', editionId] }),
      queryClient.invalidateQueries({ queryKey: ['certificate-delivery-metrics', editionId] }),
      queryClient.invalidateQueries({ queryKey: ['certificate-delivery-history', editionId] }),
    ]);
  };

  const createCertificateType = useMutation({
    mutationFn: (input: {
      code: string;
      name: string;
      description?: string | null;
      applicableRecipientTypes: CertificateRecipientType[];
      defaultTemplateId?: string | null;
      eligibilityPolicy: EligibilityPolicyConfig;
      isActive?: boolean;
      allowMultipleIssuances?: boolean;
      allowReissue?: boolean;
    }) => {
      if (!accessToken || !editionId) throw new Error('Conference edition required.');
      return certificateApi.createCertificateType(accessToken, editionId, input);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['certificate-types', editionId] });
    },
  });

  const updateCertificateType = useMutation({
    mutationFn: ({
      typeId,
      input,
    }: {
      typeId: string;
      input: Partial<{
        name: string;
        description: string | null;
        applicableRecipientTypes: CertificateRecipientType[];
        defaultTemplateId: string | null;
        eligibilityPolicy: EligibilityPolicyConfig;
        isActive: boolean;
        allowMultipleIssuances: boolean;
        allowReissue: boolean;
      }>;
    }) => {
      if (!accessToken || !editionId) throw new Error('Conference edition required.');
      return certificateApi.updateCertificateType(accessToken, editionId, typeId, input);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['certificate-types', editionId] });
    },
  });

  const createSelectionSnapshot = useMutation({
    mutationFn: (input: {
      certificateTypeId: string;
      templateId: string;
      mode: 'EXPLICIT' | 'ALL_MATCHING';
      recipientKeys?: string[];
      recipientType?: CertificateRecipientType;
      q?: string;
      category?: string;
      eligibilityStatus?: EligibilityOutcome;
      excludeAlreadyIssued?: boolean;
    }) => {
      if (!accessToken || !editionId) throw new Error('Conference edition required.');
      return certificateApi.createSelectionSnapshot(accessToken, editionId, input);
    },
  });

  const confirmIssuanceBatch = useMutation({
    mutationFn: (input: {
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
    }) => {
      if (!accessToken || !editionId) throw new Error('Conference edition required.');
      return certificateApi.confirmIssuanceBatch(accessToken, editionId, input);
    },
    onSuccess: invalidateIssuance,
  });

  const retryPushDelivery = useMutation({
    mutationFn: ({ certificateId, reason }: { certificateId: string; reason?: string }) => {
      if (!accessToken || !editionId) throw new Error('Conference edition required.');
      return certificateApi.retryPushDelivery(accessToken, editionId, certificateId, reason);
    },
    onSuccess: invalidateIssuance,
  });

  const retryEmailDelivery = useMutation({
    mutationFn: ({ certificateId, reason }: { certificateId: string; reason?: string }) => {
      if (!accessToken || !editionId) throw new Error('Conference edition required.');
      return certificateApi.retryEmailDelivery(accessToken, editionId, certificateId, reason);
    },
    onSuccess: invalidateIssuance,
  });

  const retryFailedBatchItems = useMutation({
    mutationFn: (batchId: string) => {
      if (!accessToken || !editionId) throw new Error('Conference edition required.');
      return certificateApi.retryFailedBatchItems(accessToken, editionId, batchId);
    },
    onSuccess: invalidateIssuance,
  });

  const cancelPendingBatch = useMutation({
    mutationFn: (batchId: string) => {
      if (!accessToken || !editionId) throw new Error('Conference edition required.');
      return certificateApi.cancelPendingBatch(accessToken, editionId, batchId);
    },
    onSuccess: invalidateIssuance,
  });

  const revokeCertificate = useMutation({
    mutationFn: ({ certificateId, reason }: { certificateId: string; reason: string }) => {
      if (!accessToken || !editionId) throw new Error('Conference edition required.');
      return certificateApi.revokeCertificate(accessToken, editionId, certificateId, reason);
    },
    onSuccess: invalidateIssuance,
  });

  return {
    createCertificateType,
    updateCertificateType,
    createSelectionSnapshot,
    confirmIssuanceBatch,
    retryFailedBatchItems,
    cancelPendingBatch,
    revokeCertificate,
    retryPushDelivery,
    retryEmailDelivery,
  };
}
