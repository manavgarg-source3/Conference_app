import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiClient } from '../services/api-client.service';
import type {
  ParticipantCertificateDetail,
  ParticipantCertificatesListResponse,
} from '../types/certificate';

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let output = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0;
    const b = i + 1 < bytes.length ? (bytes[i + 1] ?? 0) : 0;
    const c = i + 2 < bytes.length ? (bytes[i + 2] ?? 0) : 0;
    const triple = (a << 16) | (b << 8) | c;
    output += BASE64_CHARS[(triple >> 18) & 63];
    output += BASE64_CHARS[(triple >> 12) & 63];
    output += i + 1 < bytes.length ? BASE64_CHARS[(triple >> 6) & 63] : '=';
    output += i + 2 < bytes.length ? BASE64_CHARS[triple & 63] : '=';
  }
  return output;
}

export function buildCachedCertificatePdfKey(userId: string, certificateId: string): string {
  return `CONFERENCE_APP_CERT_PDF_${userId}_${certificateId}`;
}

export interface CachedCertificatePdfEntry {
  certificateId: string;
  certificateNumber: string;
  pdfSha256: string;
  pdfByteSize: number;
  base64Pdf: string;
  cachedAt: string;
}

export const certificateMobileApi = {
  async listMyCertificates(
    conferenceEditionId: string,
    params: { page?: number; limit?: number; q?: string } = {}
  ): Promise<ParticipantCertificatesListResponse> {
    const response = await apiClient.get<{
      success: boolean;
      data: ParticipantCertificatesListResponse;
    }>(`/conferences/${encodeURIComponent(conferenceEditionId)}/certificates/my`, {
      params: {
        page: params.page ?? 1,
        limit: params.limit ?? 20,
        ...(params.q?.trim() ? { q: params.q.trim() } : {}),
      },
    });
    return response.data.data;
  },

  async getMyCertificate(
    conferenceEditionId: string,
    certificateId: string
  ): Promise<ParticipantCertificateDetail> {
    const response = await apiClient.get<{
      success: boolean;
      data: ParticipantCertificateDetail;
    }>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/certificates/my/${encodeURIComponent(certificateId)}`
    );
    return response.data.data;
  },

  async downloadAndCacheMyCertificatePdf(params: {
    userId: string;
    conferenceEditionId: string;
    certificateId: string;
    certificateNumber: string;
    expectedByteSize: number;
    expectedSha256: string;
    onProgress?: (pct: number) => void;
  }): Promise<CachedCertificatePdfEntry> {
    const response = await apiClient.get<ArrayBuffer>(
      `/conferences/${encodeURIComponent(params.conferenceEditionId)}/certificates/my/${encodeURIComponent(params.certificateId)}/download`,
      {
        responseType: 'arraybuffer',
        onDownloadProgress: (evt) => {
          if (params.onProgress && evt.total && evt.total > 0) {
            params.onProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
          }
        },
      }
    );

    const bytes = new Uint8Array(response.data);
    // Verify PDF magic header (%PDF-) and expected file size integrity
    if (
      bytes.byteLength < 5 ||
      bytes[0] !== 0x25 ||
      bytes[1] !== 0x50 ||
      bytes[2] !== 0x44 ||
      bytes[3] !== 0x46
    ) {
      throw new Error('Downloaded file is not a valid PDF document.');
    }
    if (params.expectedByteSize > 0 && bytes.byteLength !== params.expectedByteSize) {
      throw new Error('Downloaded certificate size did not match expected integrity metadata.');
    }

    const entry: CachedCertificatePdfEntry = {
      certificateId: params.certificateId,
      certificateNumber: params.certificateNumber,
      pdfSha256: params.expectedSha256,
      pdfByteSize: bytes.byteLength,
      base64Pdf: arrayBufferToBase64(response.data),
      cachedAt: new Date().toISOString(),
    };

    // Stored strictly in app-private AsyncStorage scoped by userId & certificateId
    await AsyncStorage.setItem(
      buildCachedCertificatePdfKey(params.userId, params.certificateId),
      JSON.stringify(entry)
    );
    return entry;
  },

  async getCachedCertificatePdf(
    userId: string,
    certificateId: string
  ): Promise<CachedCertificatePdfEntry | null> {
    try {
      const raw = await AsyncStorage.getItem(buildCachedCertificatePdfKey(userId, certificateId));
      if (!raw) return null;
      return JSON.parse(raw) as CachedCertificatePdfEntry;
    } catch {
      return null;
    }
  },

  async removeCachedCertificatePdf(userId: string, certificateId: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(buildCachedCertificatePdfKey(userId, certificateId));
    } catch {
      // Ignore storage cleanup errors
    }
  },
};
