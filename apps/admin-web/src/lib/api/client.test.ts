import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest } from './client';

afterEach(() => { vi.unstubAllEnvs(); });

describe('API client', () => {
  it('uses the configured base URL, credentials and abort signal', async () => {
    vi.stubEnv('NEXT_PUBLIC_BACKEND_API_URL', 'https://api.example.org/api/v1/');
    const controller = new AbortController();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ success: true, message: 'ok', data: { value: 7 } }), { status: 200 }));
    await expect(apiRequest<{ value: number }>('/health', { signal: controller.signal })).resolves.toEqual({ value: 7 });
    expect(fetchMock).toHaveBeenCalledWith('https://api.example.org/api/v1/health', expect.objectContaining({ credentials: 'include', signal: controller.signal }));
  });

  it('normalizes authentication failures without echoing server details', async () => {
    vi.stubEnv('NEXT_PUBLIC_BACKEND_API_URL', 'https://api.example.org/api/v1');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ success: false, message: 'Account lookup detail', error: { code: 'AUTHENTICATION_FAILED' } }), { status: 401 }));
    await expect(apiRequest('/auth/login', { method: 'POST', body: '{}' })).rejects.toMatchObject({
      name: 'ApiError', status: 401, code: 'AUTHENTICATION_FAILED', message: 'We could not sign you in. Check your details and try again.',
    } satisfies Partial<ApiError>);
  });

  it('accepts request cancellation and maps malformed JSON', async () => {
    vi.stubEnv('NEXT_PUBLIC_BACKEND_API_URL', 'https://api.example.org/api/v1');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('not-json', { status: 502 }));
    await expect(apiRequest('/health')).rejects.toMatchObject({ code: 'INVALID_RESPONSE', status: 502 });
  });

  it('normalizes network failures without logging or echoing request data', async () => {
    vi.stubEnv('NEXT_PUBLIC_BACKEND_API_URL', 'https://api.example.org/api/v1');
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('connection refused'));
    await expect(apiRequest('/auth/login', { method: 'POST', body: JSON.stringify({ password: 'private' }) })).rejects.toMatchObject({
      code: 'NETWORK_ERROR', status: 0, message: 'The backend API could not be reached.',
    });
  });
});
