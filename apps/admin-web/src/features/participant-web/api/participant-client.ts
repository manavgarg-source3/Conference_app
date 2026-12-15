import type { ApiEnvelope } from '@/lib/api/client';

export const PARTICIPANT_API_TIMEOUT_MS = 45_000;

export class ParticipantApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = 'ParticipantApiError';
  }
}

type TokenBindings = {
  getAccessToken: () => string | null;
  refreshAccessToken: () => Promise<string | null>;
  onSessionExpired: () => void;
};

let bindings: TokenBindings = {
  getAccessToken: () => null,
  refreshAccessToken: async () => null,
  onSessionExpired: () => {},
};

export function configureParticipantApiAuth(nextBindings: TokenBindings) {
  bindings = nextBindings;
}

export function participantApiBaseUrl(): string {
  // Always use same-origin Next.js proxy in browser so __Host- Strict refresh cookies work on iOS Safari.
  if (typeof window !== 'undefined') {
    return '/api/v1';
  }
  const envUrl = process.env.NEXT_PUBLIC_BACKEND_API_URL?.trim();
  return envUrl ? envUrl.replace(/\/+$/, '') : '/api/v1';
}

function normalizePath(path: string): string {
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new ParticipantApiError('The requested API path is invalid.', 0, 'INVALID_API_PATH');
  }
  return path.startsWith('/api/v1/') ? path.slice('/api/v1'.length) : path;
}

function normalizeError(status: number, payload: unknown): ParticipantApiError {
  const record =
    payload && typeof payload === 'object'
      ? (payload as { message?: unknown; error?: { code?: unknown; message?: unknown; details?: unknown } })
      : {};
  const code = typeof record.error?.code === 'string' ? record.error.code : 'REQUEST_FAILED';
  const serverMessage =
    typeof record.error?.message === 'string'
      ? record.error.message
      : typeof record.message === 'string'
        ? record.message
        : undefined;
  const validationDetails = Array.isArray(record.error?.details)
    ? record.error.details
        .map((d) => (d && typeof d === 'object' && 'message' in d && typeof d.message === 'string' ? d.message : ''))
        .filter(Boolean)
        .join(' ')
    : '';

  const message =
    code === 'AUTHENTICATION_FAILED'
      ? 'We could not sign you in. Check your details and try again.'
      : code === 'FORBIDDEN'
        ? 'You do not have permission to complete this action.'
        : code === 'VALIDATION_ERROR'
          ? validationDetails || 'Check the information provided and try again.'
          : code === 'RATE_LIMITED'
            ? 'Too many requests. Please wait and try again.'
            : serverMessage || 'The request could not be completed.';

  return new ParticipantApiError(message, status, code);
}

async function executeAuthenticatedFetch(
  path: string,
  init: RequestInit & { skipAuth?: boolean; timeoutMs?: number },
  defaultAccept: string,
): Promise<Response> {
  const normalizedPath = normalizePath(path);
  const { skipAuth = false, timeoutMs = PARTICIPANT_API_TIMEOUT_MS, ...fetchInit } = init;

  const execute = async (tokenOverride?: string | null): Promise<Response> => {
    const headers = new Headers(fetchInit.headers);
    if (!headers.has('Accept')) {
      headers.set('Accept', defaultAccept);
    }
    const isFormData = typeof FormData !== 'undefined' && fetchInit.body instanceof FormData;
    if (fetchInit.body && !isFormData && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    const token = tokenOverride ?? (skipAuth ? null : bindings.getAccessToken());
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const timeoutController = new AbortController();
    const timer = setTimeout(() => timeoutController.abort(), timeoutMs);
    const callerSignal = fetchInit.signal;
    const onCallerAbort = () => timeoutController.abort();
    callerSignal?.addEventListener('abort', onCallerAbort, { once: true });

    try {
      return await fetch(`${participantApiBaseUrl()}${normalizedPath}`, {
        ...fetchInit,
        credentials: 'include',
        headers,
        signal: timeoutController.signal,
      });
    } catch (error) {
      if (callerSignal?.aborted) {
        throw error;
      }
      throw new ParticipantApiError('Unable to reach the server. Please check your connection.', 0, 'NETWORK_ERROR');
    } finally {
      clearTimeout(timer);
      callerSignal?.removeEventListener('abort', onCallerAbort);
    }
  };

  let response = await execute();

  // Silent 401 refresh once for authenticated requests; never log out on 403.
  if (response.status === 401 && !skipAuth && !normalizedPath.startsWith('/auth/')) {
    const refreshedToken = await bindings.refreshAccessToken();
    if (refreshedToken) {
      response = await execute(refreshedToken);
    } else {
      bindings.onSessionExpired();
    }
  }

  return response;
}

export async function participantRequest<T>(
  path: string,
  init: RequestInit & { skipAuth?: boolean; timeoutMs?: number; unwrapEnvelope?: boolean } = {},
): Promise<T> {
  const { unwrapEnvelope = true, ...fetchInit } = init;
  const response = await executeAuthenticatedFetch(path, fetchInit, 'application/json');

  if (response.status === 204) {
    return undefined as T;
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ParticipantApiError('The server returned an unreadable response.', response.status, 'INVALID_RESPONSE');
  }

  if (!response.ok) {
    throw normalizeError(response.status, payload);
  }

  if (!unwrapEnvelope) {
    if (!payload || typeof payload !== 'object' || (payload as { success?: unknown }).success !== true) {
      throw new ParticipantApiError('The server returned an invalid response.', response.status, 'INVALID_RESPONSE');
    }
    return payload as T;
  }

  const envelope = payload as ApiEnvelope<T>;
  if (!envelope || envelope.success !== true || !('data' in envelope)) {
    throw new ParticipantApiError('The server returned an invalid response.', response.status, 'INVALID_RESPONSE');
  }
  return envelope.data;
}

export interface ParticipantBinaryResponse {
  blob: Blob;
  contentType: string;
  filename: string | null;
}

function parseFilenameFromContentDisposition(header: string | null): string | null {
  if (!header) return null;
  const utf8Match = /filename\*\s*=\s*UTF-8''([^;\s]+)/i.exec(header);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1]).replace(/["/\\]/g, '');
    } catch {
      // fall through
    }
  }
  const plainMatch = /filename\s*=\s*"?([^";]+)"?/i.exec(header);
  return plainMatch?.[1] ? plainMatch[1].trim().replace(/["/\\]/g, '') : null;
}

export async function participantRequestBlob(
  path: string,
  init: RequestInit & { timeoutMs?: number; accept?: string } = {},
): Promise<ParticipantBinaryResponse> {
  const { accept = 'application/pdf', ...fetchInit } = init;
  const response = await executeAuthenticatedFetch(path, fetchInit, accept);

  if (!response.ok) {
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      throw new ParticipantApiError(
        'The requested file could not be downloaded.',
        response.status,
        'DOWNLOAD_FAILED',
      );
    }
    throw normalizeError(response.status, payload);
  }

  const contentType = response.headers.get('content-type') || 'application/octet-stream';
  const filename = parseFilenameFromContentDisposition(response.headers.get('content-disposition'));
  const blob = await response.blob();
  return { blob, contentType, filename };
}
