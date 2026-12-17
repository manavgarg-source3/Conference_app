export type ApiEnvelope<T> = { success: true; message: string; data: T; requestId?: string };

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = 'ApiError';
  }
}

function apiBaseUrl() {
  // Always route browser requests through the same-origin Next.js /api/v1 proxy so
  // __Host- Strict HttpOnly refresh cookies are stored and sent on page refresh.
  if (typeof window !== 'undefined' && !process.env.VITEST) {
    return '/api/v1';
  }
  const value = process.env.NEXT_PUBLIC_BACKEND_API_URL?.trim();
  if (!value) {
    if (typeof window !== 'undefined') return '/api/v1';
    throw new ApiError('The backend API is not configured.', 0, 'API_NOT_CONFIGURED');
  }
  return value.replace(/\/$/, '');
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!path.startsWith('/') || path.startsWith('//')) throw new ApiError('The requested API path is invalid.', 0, 'INVALID_API_PATH');
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl()}${path}`, { ...init, credentials: 'include', headers });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError('The backend API could not be reached.', 0, 'NETWORK_ERROR');
  }
  if (response.status === 204) return undefined as T;
  let payload: unknown;
  try { payload = await response.json(); } catch { throw new ApiError('The server returned an unreadable response.', response.status, 'INVALID_RESPONSE'); }
  if (!response.ok) {
    const record = payload && typeof payload === 'object' ? payload as { message?: unknown; error?: { code?: unknown; message?: unknown; details?: unknown } } : {};
    const code = typeof record.error?.code === 'string' ? record.error.code : 'REQUEST_FAILED';
    const serverMessage = typeof record.error?.message === 'string' ? record.error.message : undefined;
    const validationDetails = Array.isArray(record.error?.details)
      ? record.error.details.map((detail) => detail && typeof detail === 'object' && 'message' in detail && typeof detail.message === 'string' ? detail.message : '').filter(Boolean).join(' ')
      : '';
    const message = code === 'AUTHENTICATION_FAILED'
      ? 'We could not sign you in. Check your details and try again.'
      : code === 'FORBIDDEN'
        ? 'You do not have permission to complete this action.'
        : code === 'VALIDATION_ERROR'
        ? validationDetails || 'Check the information provided and try again.'
          : code === 'RATE_LIMITED'
            ? 'Too many requests. Please wait and try again.'
            : (serverMessage || 'The request could not be completed.');
    throw new ApiError(message, response.status, code);
  }
  const envelope = payload as ApiEnvelope<T>;
  if (!envelope || envelope.success !== true || !('data' in envelope)) throw new ApiError('The server returned an invalid response.', response.status, 'INVALID_RESPONSE');
  return envelope.data;
}
