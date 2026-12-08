import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CertificateBatchesAndIssuedPage from '@/app/(protected)/dashboard/certificates/batches/page';
import IssueCertificatesPage from '@/app/(protected)/dashboard/certificates/issue/page';
import { certificateApi } from './api/certificate-api';

const pushMock = vi.fn();
const notifyMock = vi.fn();
let currentPermissions: string[] = [
  'certificate.template.read',
  'certificate.template.manage',
  'certificate.issue',
  'certificate.reissue',
];

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/components/providers/session-provider', () => ({
  useSession: () => ({
    accessToken: 'test-token',
    activeConference: {
      id: 'ed-1',
      name: 'IIIC 2027',
      editionCode: 'IIIC27',
      timezone: 'Asia/Kolkata',
    },
    hasPermission: (perm: string) => currentPermissions.includes(perm),
  }),
}));

vi.mock('@/components/providers/toast-provider', () => ({
  useToast: () => ({ notify: notifyMock }),
}));

vi.mock('@/lib/realtime/socket-client', () => ({
  subscribeRealtime: () => () => {},
}));

function renderWithQuery(ui: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('Certificate Phase 2 Issuance Wizard & Batches UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPermissions = [
      'certificate.template.read',
      'certificate.template.manage',
      'certificate.issue',
      'certificate.reissue',
    ];
  });

  it('walks through issuance wizard: policy selection -> recipient discovery -> preflight snapshot -> confirm batch', async () => {
    vi.spyOn(certificateApi, 'listCertificateTypes').mockResolvedValue([
      {
        id: 'type-1',
        organizationId: 'org-1',
        conferenceEditionId: 'ed-1',
        code: 'PARTICIPATION',
        name: 'Certificate of Participation',
        description: 'Participant certificate',
        applicableRecipientTypes: ['PARTICIPANT'],
        defaultTemplateId: 'tpl-1',
        eligibilityPolicy: { mode: 'ALL', rules: [{ type: 'ACTIVE_MEMBERSHIP' }] },
        isActive: true,
        allowMultipleIssuances: false,
        allowReissue: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ]);

    vi.spyOn(certificateApi, 'listTemplates').mockResolvedValue({
      items: [
        {
          id: 'tpl-1',
          conferenceEditionId: 'ed-1',
          title: 'Main Participation Template',
          description: 'Active design',
          status: 'ACTIVE',
          currentVersionId: 'ver-1',
          activeVersionId: 'ver-1',
          latestVersionNumber: 2,
          revision: 1,
          currentVersion: null,
          createdBy: null,
          updatedBy: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
      total: 1,
      page: 1,
      limit: 100,
      totalPages: 1,
    });

    vi.spyOn(certificateApi, 'searchRecipients').mockResolvedValue({
      items: [
        {
          recipientKey: 'PARTICIPANT:p1',
          recipientType: 'PARTICIPANT',
          recipientEntityId: 'p1',
          membershipId: 'm1',
          userId: 'u1',
          name: 'Dr. Ananya Verma',
          email: 'ananya@example.com',
          registrationId: 'REG-101',
          accountStatus: 'ACTIVE',
          membershipStatus: 'ACTIVE',
          categoryOrRole: 'Delegate',
          organization: 'AIIMS',
          eligibility: {
            status: 'ELIGIBLE',
            reasons: ['Active conference membership verified.'],
            evaluatedAt: new Date().toISOString(),
            sourceRefs: {},
          },
          duplicateStatus: {
            outcome: 'NEW_ISSUANCE',
            existingCertificateId: null,
            existingCertificateNumber: null,
            canReissue: false,
          },
          missingRequiredData: [],
          resolvedFieldData: { sessionName: null, speakerRole: null, volunteerRole: null },
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
      summary: { eligible: 1, ineligible: 0, needsReview: 0, alreadyIssued: 0 },
    });

    const snapshotSpy = vi
      .spyOn(certificateApi, 'createSelectionSnapshot')
      .mockResolvedValue({
        snapshotId: 'snap-1',
        expiresAt: new Date(Date.now() + 3600_000).toISOString(),
        template: {
          id: 'tpl-1',
          title: 'Main Participation Template',
          activeVersionId: 'ver-1',
          versionNumber: 2,
        },
        certificateType: {
          id: 'type-1',
          code: 'PARTICIPATION',
          name: 'Certificate of Participation',
          allowMultipleIssuances: false,
          allowReissue: true,
        },
        summary: {
          totalSelected: 1,
          readyCount: 1,
          ineligibleCount: 0,
          needsReviewCount: 0,
          duplicateCount: 0,
          reissuableDuplicateCount: 0,
          missingDataCount: 0,
        },
        previewSample: [],
      });

    const confirmSpy = vi
      .spyOn(certificateApi, 'confirmIssuanceBatch')
      .mockResolvedValue({
        deduplicated: false,
        batch: {
          id: 'batch-1',
          organizationId: 'org-1',
          conferenceEditionId: 'ed-1',
          certificateTypeId: 'type-1',
          templateId: 'tpl-1',
          templateVersionId: 'ver-1',
          selectionSnapshotId: 'snap-1',
          createdByUserId: 'admin-1',
          idempotencyKey: 'idem-1',
          status: 'QUEUED',
          totalRecipients: 1,
          eligibleRecipients: 1,
          processedCount: 0,
          successCount: 0,
          failedCount: 0,
          skippedCount: 0,
          startedAt: null,
          completedAt: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          certificateType: { id: 'type-1', code: 'PARTICIPATION', name: 'Certificate of Participation' },
          template: { id: 'tpl-1', title: 'Main Participation Template' },
        },
      });

    renderWithQuery(<IssueCertificatesPage />);

    // Step 1 -> Step 2
    const continueBtn = await screen.findByRole('button', {
      name: /Continue to Recipient Discovery/i,
    });
    await waitFor(() => expect(continueBtn).not.toBeDisabled());
    fireEvent.click(continueBtn);

    // Recipient row renders
    expect(await screen.findByText('Dr. Ananya Verma')).toBeInTheDocument();

    // Select recipient checkbox
    const checkbox = screen.getByLabelText('Select Dr. Ananya Verma');
    fireEvent.click(checkbox);

    // Proceed to Step 3 Review
    fireEvent.click(screen.getByRole('button', { name: /Review 1 Selected Recipient/i }));
    await waitFor(() =>
      expect(snapshotSpy).toHaveBeenCalledWith(
        'test-token',
        'ed-1',
        expect.objectContaining({ mode: 'EXPLICIT', recipientKeys: ['PARTICIPANT:p1'] })
      )
    );

    expect(await screen.findByTestId('issuance-review-step')).toBeInTheDocument();

    // Confirm Batch
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Queue Batch \(1 PDF\)/i }));
    await waitFor(() => expect(confirmSpy).toHaveBeenCalled());
    await waitFor(() =>
      expect(pushMock).toHaveBeenCalledWith('/dashboard/certificates/batches?batchId=batch-1')
    );
  });

  it('displays batch progress, allows retrying failed items, and gates certificate revocation by certificate.reissue permission', async () => {
    currentPermissions = ['certificate.template.read', 'certificate.issue']; // NO certificate.reissue

    vi.spyOn(certificateApi, 'listBatches').mockResolvedValue({
      items: [
        {
          id: 'batch-fail-1',
          organizationId: 'org-1',
          conferenceEditionId: 'ed-1',
          certificateTypeId: 'type-1',
          templateId: 'tpl-1',
          templateVersionId: 'ver-1',
          selectionSnapshotId: null,
          createdByUserId: 'admin-1',
          idempotencyKey: null,
          status: 'COMPLETED_WITH_ERRORS',
          totalRecipients: 2,
          eligibleRecipients: 2,
          processedCount: 2,
          successCount: 1,
          failedCount: 1,
          skippedCount: 0,
          startedAt: new Date().toISOString(),
          completedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          certificateType: { id: 'type-1', code: 'PARTICIPATION', name: 'Certificate of Participation' },
          template: { id: 'tpl-1', title: 'Main Participation Template' },
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    });

    vi.spyOn(certificateApi, 'getBatchDetail').mockResolvedValue({
      batch: {
        id: 'batch-fail-1',
        organizationId: 'org-1',
        conferenceEditionId: 'ed-1',
        certificateTypeId: 'type-1',
        templateId: 'tpl-1',
        templateVersionId: 'ver-1',
        selectionSnapshotId: null,
        createdByUserId: 'admin-1',
        idempotencyKey: null,
        status: 'COMPLETED_WITH_ERRORS',
        totalRecipients: 2,
        eligibleRecipients: 2,
        processedCount: 2,
        successCount: 1,
        failedCount: 1,
        skippedCount: 0,
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        certificateType: { id: 'type-1', code: 'PARTICIPATION', name: 'Certificate of Participation' },
        template: { id: 'tpl-1', title: 'Main Participation Template' },
      },
      itemsPage: {
        items: [
          {
            id: 'item-1',
            batchId: 'batch-fail-1',
            recipientKey: 'PARTICIPANT:p1',
            recipientType: 'PARTICIPANT',
            recipientEntityId: 'p1',
            membershipId: 'm1',
            userId: 'u1',
            status: 'FAILED',
            isReissue: false,
            replacesCertificateId: null,
            certificateId: null,
            eligibilitySnapshot: { status: 'ELIGIBLE', reasons: ['OK'], evaluatedAt: new Date().toISOString() },
            recipientSnapshot: { name: 'Dr. Failed Case', email: 'fail@example.com', registrationId: 'R-2' },
            attemptCount: 3,
            maxAttempts: 3,
            errorClassification: 'TRANSIENT',
            failureReason: 'Disk transient error',
            processedAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
        total: 1,
        page: 1,
        limit: 25,
        totalPages: 1,
      },
    });

    const retrySpy = vi
      .spyOn(certificateApi, 'retryFailedBatchItems')
      .mockResolvedValue({ retriedCount: 1 });

    vi.spyOn(certificateApi, 'listIssuedCertificates').mockResolvedValue({
      items: [
        {
          id: 'cert-1',
          organizationId: 'org-1',
          conferenceEditionId: 'ed-1',
          certificateTypeId: 'type-1',
          templateId: 'tpl-1',
          templateVersionId: 'ver-1',
          batchId: 'batch-fail-1',
          recipientType: 'PARTICIPANT',
          recipientEntityId: 'p2',
          membershipId: 'm2',
          userId: 'u2',
          certificateNumber: 'CERT-IIIC27-ABC12345',
          status: 'ISSUED',
          isActiveForScope: true,
          recipientName: 'Dr. Issued User',
          recipientEmail: 'issued@example.com',
          registrationId: 'R-1',
          pdfStorageKey: 'cert-1.pdf',
          pdfByteSize: 12000,
          pdfSha256: 'abc',
          issuedByUserId: 'admin-1',
          issuedAt: new Date().toISOString(),
          revokedAt: null,
          revokedByUserId: null,
          revokeReason: null,
          supersededByCertificateId: null,
          certificateType: { id: 'type-1', code: 'PARTICIPATION', name: 'Certificate of Participation' },
          template: { id: 'tpl-1', title: 'Main Participation Template' },
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    });

    renderWithQuery(<CertificateBatchesAndIssuedPage />);

    // Open Batch Detail & Retry Failed
    fireEvent.click(await screen.findByRole('button', { name: 'Details' }));
    const retryBtn = await screen.findByRole('button', { name: /Retry Failed \(1\)/i });
    fireEvent.click(retryBtn);
    await waitFor(() => expect(retrySpy).toHaveBeenCalledWith('test-token', 'ed-1', 'batch-fail-1'));

    // Close modal & switch to Issued Certificates tab
    fireEvent.click(screen.getByRole('button', { name: /Issued Certificates/i }));
    expect(await screen.findByText('CERT-IIIC27-ABC12345')).toBeInTheDocument();

    // Without certificate.reissue, Revoke button must NOT appear
    expect(screen.queryByRole('button', { name: /Revoke/i })).toBeNull();
  });
});
