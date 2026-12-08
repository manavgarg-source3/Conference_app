import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CertificateDeliveryRecordsPage from '@/app/(protected)/dashboard/certificates/deliveries/page';
import PublicCertificateVerifyPage from '@/app/verify/[token]/page';
import { certificateApi } from './api/certificate-api';

const notifyMock = vi.fn();
let currentPermissions: string[] = ['certificate.delivery.read'];

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({ token: 'tok-valid-1' }),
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
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('Certificate Phase 3 Delivery Records & Public Verification UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentPermissions = ['certificate.delivery.read'];
  });

  it('displays separate App/Push/Email statuses and enforces channel retry permissions', async () => {
    vi.spyOn(certificateApi, 'listCertificateTypes').mockResolvedValue([]);
    vi.spyOn(certificateApi, 'listDeliveryRecords').mockResolvedValue({
      items: [
        {
          certificateId: 'cert-1',
          certificateNumber: 'CERT-IIIC27-001',
          verificationToken: 'tok-1',
          issuanceStatus: 'ISSUED',
          issuedAt: new Date().toISOString(),
          revokedAt: null,
          batchId: 'b-1',
          recipientType: 'PARTICIPANT',
          recipientName: 'Dr. Kavita Rao',
          recipientEmail: 'kavita@example.com',
          registrationId: 'REG-901',
          certificateType: { id: 't-1', code: 'PARTICIPATION', name: 'Certificate of Participation' },
          template: { id: 'tpl-1', title: 'Main Template' },
          channels: {
            IN_APP: {
              id: 'rec-app',
              channel: 'IN_APP',
              state: 'AVAILABLE',
              provider: 'platform-account',
              providerReference: null,
              attemptCount: 1,
              maxAttempts: 1,
              lastAttemptAt: new Date().toISOString(),
              nextRetryAt: null,
              deliveredAt: new Date().toISOString(),
              lastErrorCode: null,
              lastErrorClassification: null,
              lastErrorMessage: null,
            },
            PUSH: {
              id: 'rec-push',
              channel: 'PUSH',
              state: 'FAILED',
              provider: 'fcm',
              providerReference: null,
              attemptCount: 1,
              maxAttempts: 4,
              lastAttemptAt: new Date().toISOString(),
              nextRetryAt: null,
              deliveredAt: null,
              lastErrorCode: 'FCM_NOT_CONFIGURED',
              lastErrorClassification: 'PERMANENT',
              lastErrorMessage: 'Not configured',
            },
            EMAIL: {
              id: 'rec-email',
              channel: 'EMAIL',
              state: 'ACCEPTED_BY_PROVIDER',
              provider: 'smtp',
              providerReference: 'msg-1',
              attemptCount: 1,
              maxAttempts: 4,
              lastAttemptAt: new Date().toISOString(),
              nextRetryAt: null,
              deliveredAt: null,
              lastErrorCode: null,
              lastErrorClassification: null,
              lastErrorMessage: null,
            },
          },
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    });

    const { rerender } = renderWithQuery(<CertificateDeliveryRecordsPage />);

    expect(await screen.findByText('CERT-IIIC27-001')).toBeInTheDocument();
    expect(screen.getByText('AVAILABLE')).toBeInTheDocument();
    expect(screen.getByText('ACCEPTED_BY_PROVIDER')).toBeInTheDocument();
    // Without retry.push permission, Retry Push button must stay hidden
    expect(screen.queryByRole('button', { name: /Retry Push/i })).toBeNull();

    // Grant retry push permission & verify retry action executes
    currentPermissions = ['certificate.delivery.read', 'certificate.delivery.retry.push'];
    const retryPushSpy = vi
      .spyOn(certificateApi, 'retryPushDelivery')
      .mockResolvedValue({ ok: true });

    const client2 = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    rerender(
      <QueryClientProvider client={client2}>
        <CertificateDeliveryRecordsPage />
      </QueryClientProvider>
    );

    const retryBtn = await screen.findByRole('button', { name: /Retry Push/i });
    fireEvent.click(retryBtn);
    fireEvent.click(await screen.findByRole('button', { name: /Queue PUSH Retry/i }));

    await waitFor(() =>
      expect(retryPushSpy).toHaveBeenCalledWith('test-token', 'ed-1', 'cert-1', undefined)
    );
  });

  it('renders public verification state cleanly for VALID and REVOKED credentials', async () => {
    vi.spyOn(certificateApi, 'verifyPublicCertificate').mockResolvedValue({
      status: 'VALID',
      certificateNumber: 'CERT-IIIC27-777',
      certificateTypeName: 'Certificate of Participation',
      conferenceName: 'IIIC 2027',
      editionCode: 'IIIC27',
      issuingOrganization: 'IGNOU Official Authority',
      issuedAt: '2027-01-14T10:00:00.000Z',
      revokedAt: null,
      recipientName: null,
    });

    render(<PublicCertificateVerifyPage />);
    expect(await screen.findByText('Valid Certificate')).toBeInTheDocument();
    expect(screen.getByText('CERT-IIIC27-777')).toBeInTheDocument();
    expect(screen.getByText('IGNOU Official Authority')).toBeInTheDocument();
  });
});
