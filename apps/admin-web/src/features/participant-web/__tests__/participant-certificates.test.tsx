import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ParticipantCertificatesPage from '@/app/(participant)/app/certificates/page';
import ParticipantCertificateDetailPage from '@/app/(participant)/app/certificates/[certificateId]/page';
import { participantAuthApi } from '@/features/participant-web/api/participant-auth';
import { participantHubApi } from '@/features/participant-web/api/participant-hub';
import { participantAttendanceApi } from '@/features/participant-web/api/participant-attendance';
import {
  participantCertificatesApi,
  type ParticipantCertificateDetail,
  type ParticipantCertificateSummary,
} from '@/features/participant-web/api/participant-certificates';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import { ParticipantSessionProvider } from '@/features/participant-web/providers/participant-session-provider';

const pushMock = vi.fn();
const replaceMock = vi.fn();
let mockPathname = '/app/certificates';
let mockParams: Record<string, string> = {};

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
  usePathname: () => mockPathname,
  useParams: () => mockParams,
}));

const VALID_CERT_SUMMARY: ParticipantCertificateSummary = {
  id: 'cert-1',
  certificateNumber: 'CERT-IIIC-2027-001',
  verificationToken: 'ver-tok-001',
  verificationUrl: 'https://conferenceapp-eta.vercel.app/verify/ver-tok-001',
  certificateTypeName: 'Certificate of Participation',
  conferenceName: 'IGNOU Innovation Information Conclave 2027',
  editionCode: 'IIIC-2027',
  issuingAuthority: 'IGNOU New Delhi',
  recipientName: 'Uma Kanjilal',
  status: 'ISSUED',
  issuedAt: '2026-11-27T11:00:00.000Z',
  revokedAt: null,
  pdfByteSize: 48_128,
  pdfSha256: 'a1b2c3d4e5f600112233445566778899',
};

const VALID_CERT_DETAIL: ParticipantCertificateDetail = {
  ...VALID_CERT_SUMMARY,
  certificateTypeDescription: 'Awarded for verified participation in IIIC 2027.',
  revocationReason: null,
  syncedAt: '2026-11-27T11:05:00.000Z',
};

const REVOKED_CERT_DETAIL: ParticipantCertificateDetail = {
  ...VALID_CERT_DETAIL,
  id: 'cert-revoked',
  status: 'REVOKED',
  revokedAt: '2026-11-28T09:00:00.000Z',
  revocationReason: 'Reissued under corrected institutional affiliation.',
};

function setupAuthenticatedUser(editionId = 'ed-2027') {
  vi.spyOn(participantAuthApi, 'refresh').mockResolvedValue({
    accessToken: 'tok-p1',
    tokenType: 'Bearer',
    expiresIn: 600,
    session: { id: 'sess-p1', expiresAt: '2027-03-01T00:00:00Z' },
  });
  vi.spyOn(participantAuthApi, 'me').mockResolvedValue({
    user: {
      id: 'user-1',
      email: 'ukanjilal@ignou.ac.in',
      name: 'Uma Kanjilal',
      status: 'ACTIVE',
      emailVerified: true,
    },
    session: { id: 'sess-p1', expiresAt: '2027-03-01T00:00:00Z' },
    memberships: [
      {
        id: 'mem-1',
        conferenceEditionId: editionId,
        registrationId: 'DEMO-UMA-2027',
        membershipType: 'PARTICIPANT',
        status: 'ACTIVE',
        conference: {
          id: editionId,
          name: 'IGNOU Innovation Information Conclave 2027',
          editionCode: 'IIIC-2027',
          startDate: '2026-11-26T00:00:00Z',
          endDate: '2026-11-27T00:00:00Z',
          status: 'ACTIVE',
          timezone: 'Asia/Kolkata',
        },
        roles: [{ code: 'PARTICIPANT', name: 'Participant' }],
        permissionCodes: [],
      },
    ],
  });
  vi.spyOn(participantHubApi, 'getAnnouncementUnreadCount').mockResolvedValue(0);
  vi.spyOn(participantHubApi, 'getNotificationUnreadCount').mockResolvedValue(0);
}

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ParticipantSessionProvider>{ui}</ParticipantSessionProvider>
    </QueryClientProvider>,
  );
}

describe('Participant Web Step 2G — Certificates & Digital Certificate Access', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
    mockPathname = '/app/certificates';
    mockParams = {};
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated visitors from /app/certificates to /app/login', async () => {
    vi.spyOn(participantAuthApi, 'refresh').mockRejectedValue(new Error('Unauthorized'));
    renderWithClient(<ParticipantCertificatesPage />);
    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith('/app/login');
    });
  });

  it('separates eligibility from issued certificates, supports search & pagination, and handles error recovery', async () => {
    setupAuthenticatedUser('ed-2027');

    // Participant is ELIGIBLE, yet 0 certificates are issued -> must NOT infer issuance from eligibility!
    vi.spyOn(participantAttendanceApi, 'getMyAttendance').mockResolvedValue({
      membership: {
        id: 'mem-1',
        registrationId: 'DEMO-UMA-2027',
        membershipType: 'PARTICIPANT',
        status: 'ACTIVE',
        roles: [{ code: 'PARTICIPANT', name: 'Participant' }],
      },
      participantProfile: null,
      eventAttendance: null,
      sessionAttendances: [],
      certificateEligibility: {
        isEligible: true,
        eventCheckedIn: true,
        sessionsAttended: 3,
        totalSessions: 10,
        statusMessage: 'Certificate criteria met: Conclave check-in verified',
      },
    });

    const listSpy = vi
      .spyOn(participantCertificatesApi, 'listMyCertificates')
      .mockResolvedValueOnce({
        items: [],
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 1,
        syncedAt: '2026-11-27T10:00:00Z',
      })
      .mockResolvedValueOnce({
        items: [VALID_CERT_SUMMARY],
        total: 25,
        page: 1,
        limit: 20,
        totalPages: 2,
        syncedAt: '2026-11-27T11:00:00Z',
      });

    const { unmount } = renderWithClient(<ParticipantCertificatesPage />);

    // Shows QUALIFIED eligibility card + No Certificates Issued Yet simultaneously
    expect(await screen.findByText('QUALIFIED')).toBeInTheDocument();
    expect(screen.getByText('No Certificates Issued Yet')).toBeInTheDocument();
    expect(screen.queryByText('CERT-IIIC-2027-001')).not.toBeInTheDocument();

    // Refresh loads issued paginated list
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByText('Certificate of Participation')).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Certificate of Participation/i }),
    ).toHaveAttribute('href', '/app/certificates/cert-1');
    unmount();

    // Error state + Retry
    listSpy
      .mockRejectedValueOnce(new ParticipantApiError('Database offline', 503, 'DB_DOWN'))
      .mockRejectedValueOnce(new ParticipantApiError('Database offline', 503, 'DB_DOWN'))
      .mockResolvedValueOnce({
        items: [VALID_CERT_SUMMARY],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
        syncedAt: '2026-11-27T11:00:00Z',
      });

    renderWithClient(<ParticipantCertificatesPage />);
    expect(
      await screen.findByText('Could not load certificates', {}, { timeout: 3000 }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Certificate of Participation')).toBeInTheDocument();
  });

  it('renders valid certificate detail, verification QR/link, handles PDF preview/download with blob URL cleanup, and never caches PDFs', async () => {
    setupAuthenticatedUser('ed-2027');
    mockPathname = '/app/certificates/cert-1';
    mockParams = { certificateId: 'cert-1' };

    vi.spyOn(participantCertificatesApi, 'getMyCertificate').mockResolvedValue(VALID_CERT_DETAIL);
    const pdfBlob = new Blob(['%PDF-1.4\n%fake pdf stream'], { type: 'application/pdf' });
    const downloadSpy = vi
      .spyOn(participantCertificatesApi, 'downloadMyCertificatePdf')
      .mockResolvedValue({
        blob: pdfBlob,
        contentType: 'application/pdf',
        filename: 'CERT-IIIC-2027-001.pdf',
      });

    const createUrlMock = vi.fn(() => 'blob:http://localhost:3000/mock-pdf-url');
    const revokeUrlMock = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createUrlMock,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: revokeUrlMock,
    });

    const clickMock = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    renderWithClient(<ParticipantCertificateDetailPage />);

    expect(
      await screen.findByRole('heading', { name: 'Certificate of Participation' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Valid').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('CERT-IIIC-2027-001')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to Certificates/i })).toHaveAttribute(
      'href',
      '/app/certificates',
    );
    expect(screen.getByRole('link', { name: 'Open Public Verification' })).toHaveAttribute(
      'href',
      '/verify/ver-tok-001',
    );
    expect(
      screen.getByRole('img', { name: 'Signed conference attendance QR credential' }),
    ).toBeInTheDocument();

    // Preview PDF -> creates object URL & renders iframe
    fireEvent.click(screen.getByRole('button', { name: 'Preview PDF' }));
    const iframe = await screen.findByTitle('Preview of CERT-IIIC-2027-001.pdf');
    expect(iframe).toHaveAttribute('src', 'blob:http://localhost:3000/mock-pdf-url');
    expect(downloadSpy).toHaveBeenCalledWith('ed-2027', 'cert-1', 'CERT-IIIC-2027-001');

    // Download PDF -> triggers click & revokes temporary blob URL
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    await waitFor(() => {
      expect(clickMock).toHaveBeenCalledTimes(1);
      expect(revokeUrlMock).toHaveBeenCalledWith('blob:http://localhost:3000/mock-pdf-url');
    });

    // Close preview -> revokes preview blob URL
    fireEvent.click(screen.getByLabelText('Close PDF preview'));
    expect(revokeUrlMock).toHaveBeenCalledTimes(2);
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.getItem('CONFERENCE_APP_CERT_PDF_user-1_cert-1')).toBeNull();
    expect(JSON.stringify(window.sessionStorage)).not.toContain('%PDF');
  });

  it('blocks download/preview for revoked and missing-PDF certificates, and handles missing/cross-edition 404 certificates safely', async () => {
    setupAuthenticatedUser('ed-2027');
    mockPathname = '/app/certificates/cert-revoked';
    mockParams = { certificateId: 'cert-revoked' };

    vi.spyOn(participantCertificatesApi, 'getMyCertificate').mockResolvedValueOnce(
      REVOKED_CERT_DETAIL,
    );

    const { unmount } = renderWithClient(<ParticipantCertificateDetailPage />);

    expect(
      await screen.findByText('This certificate has been revoked'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Reissued under corrected institutional affiliation.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Active (Reports Revoked)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Download PDF' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Preview PDF' })).not.toBeInTheDocument();
    unmount();

    // Certificate with missing PDF file (pdfByteSize: 0)
    mockParams = { certificateId: 'cert-no-file' };
    vi.spyOn(participantCertificatesApi, 'getMyCertificate').mockResolvedValueOnce({
      ...VALID_CERT_DETAIL,
      id: 'cert-no-file',
      pdfByteSize: 0,
    });
    const secondRender = renderWithClient(<ParticipantCertificateDetailPage />);
    expect(
      await screen.findByText('PDF file is currently unavailable on the server.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Download PDF' })).not.toBeInTheDocument();
    secondRender.unmount();

    // Missing / cross-edition / cross-participant 404
    mockParams = { certificateId: 'other-user-cert' };
    vi.spyOn(participantCertificatesApi, 'getMyCertificate').mockRejectedValueOnce(
      new ParticipantApiError('Certificate not found for this account.', 404, 'CERTIFICATE_NOT_FOUND'),
    );
    renderWithClient(<ParticipantCertificateDetailPage />);
    expect(await screen.findByText('Certificate Unavailable')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Return to Certificates' }),
    ).toHaveAttribute('href', '/app/certificates');
  });

  it('rejects non-PDF responses or missing magic headers on download cleanly', async () => {
    setupAuthenticatedUser('ed-2027');
    mockPathname = '/app/certificates/cert-1';
    mockParams = { certificateId: 'cert-1' };

    vi.spyOn(participantCertificatesApi, 'getMyCertificate').mockResolvedValue(VALID_CERT_DETAIL);
    vi.spyOn(participantCertificatesApi, 'downloadMyCertificatePdf').mockRejectedValue(
      new ParticipantApiError('Downloaded file is not a valid PDF document.', 422, 'INVALID_PDF_HEADER'),
    );

    renderWithClient(<ParticipantCertificateDetailPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Download PDF' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Downloaded file is not a valid PDF document.',
    );
  });
});
