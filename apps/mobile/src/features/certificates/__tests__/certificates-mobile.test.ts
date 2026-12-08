import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  certificateMobileApi,
  buildCachedCertificatePdfKey,
} from '../../../api/certificate.api';
import { apiClient } from '../../../services/api-client.service';
import { cachePersistenceService } from '../../../services/cache-persistence.service';
import {
  NotificationNavigationService,
  navigationRef,
} from '../../notifications/notification-navigation.service';

jest.mock('@react-navigation/native', () => ({
  createNavigationContainerRef: () => ({
    isReady: jest.fn(() => true),
    navigate: jest.fn(),
  }),
}));

describe('Mobile Certificate Deep-Linking, Offline PDF Cache & Isolation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('deep-links CERTIFICATE notifications to CertificateDetail or MyCertificates', () => {
    const navSpy = jest.spyOn(navigationRef, 'navigate');

    NotificationNavigationService.handleNotificationNavigation({
      type: 'CERTIFICATE',
      conferenceEditionId: 'ed-1',
      certificateId: 'cert-99',
    });

    expect(navSpy).toHaveBeenCalledWith('CertificateDetail', {
      conferenceEditionId: 'ed-1',
      certificateId: 'cert-99',
    });

    NotificationNavigationService.handleNotificationNavigation({
      type: 'CERTIFICATE',
      conferenceEditionId: 'ed-1',
    });

    expect(navSpy).toHaveBeenCalledWith('MyCertificates', {
      conferenceEditionId: 'ed-1',
    });
  });

  it('validates PDF bytes on download, scopes offline cache per user, and wipes cache on clearAllCache', async () => {
    const samplePdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]).buffer;
    jest.spyOn(apiClient, 'get').mockResolvedValueOnce({ data: samplePdfBytes });

    const setSpy = jest.spyOn(AsyncStorage, 'setItem');

    const cached = await certificateMobileApi.downloadAndCacheMyCertificatePdf({
      userId: 'user-a',
      conferenceEditionId: 'ed-1',
      certificateId: 'cert-1',
      certificateNumber: 'CERT-001',
      expectedByteSize: 8,
      expectedSha256: 'abc123',
    });

    const expectedKey = buildCachedCertificatePdfKey('user-a', 'cert-1');
    expect(expectedKey).toBe('CONFERENCE_APP_CERT_PDF_user-a_cert-1');
    expect(cached.pdfByteSize).toBe(8);
    expect(setSpy).toHaveBeenCalledWith(expectedKey, expect.any(String));

    // Rejects spoofed non-PDF payload
    const badBytes = new Uint8Array([0x3c, 0x68, 0x74, 0x6d, 0x6c, 0x3e]).buffer;
    jest.spyOn(apiClient, 'get').mockResolvedValueOnce({ data: badBytes });
    await expect(
      certificateMobileApi.downloadAndCacheMyCertificatePdf({
        userId: 'user-a',
        conferenceEditionId: 'ed-1',
        certificateId: 'cert-1',
        certificateNumber: 'CERT-001',
        expectedByteSize: 6,
        expectedSha256: 'abc',
      })
    ).rejects.toThrow('valid PDF document');

    // Verify clearAllCache sweeps CONFERENCE_APP_CERT_PDF_* keys cleanly
    jest.spyOn(AsyncStorage, 'getAllKeys').mockResolvedValueOnce([expectedKey, 'OTHER_KEY']);
    const removeManySpy = jest.spyOn(
      AsyncStorage as unknown as { removeMany: (keys: string[]) => Promise<void> },
      'removeMany'
    );
    const removeSpy = jest.spyOn(AsyncStorage, 'removeItem');
    await cachePersistenceService.clearAllCache();
    if (removeManySpy.mock.calls.length > 0) {
      expect(removeManySpy).toHaveBeenCalledWith([expectedKey]);
    } else {
      expect(removeSpy).toHaveBeenCalledWith(expectedKey);
      expect(removeSpy).not.toHaveBeenCalledWith('OTHER_KEY');
    }
  });
});
