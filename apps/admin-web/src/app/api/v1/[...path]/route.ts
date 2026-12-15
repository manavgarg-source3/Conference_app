import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function resolveBackendBaseUrl(): string | null {
  const raw =
    process.env.BACKEND_API_URL?.trim() ||
    process.env.NEXT_PUBLIC_BACKEND_API_URL?.trim();
  if (!raw) return null;
  return raw.replace(/\/+$/, '');
}

async function proxyRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  const baseUrl = resolveBackendBaseUrl();
  if (!baseUrl) {
    return NextResponse.json(
      {
        success: false,
        message: 'Backend API URL is not configured.',
        error: { code: 'API_NOT_CONFIGURED' },
      },
      { status: 503 },
    );
  }

  const { path } = await context.params;
  if (!Array.isArray(path) || path.length === 0 || path.some((segment) => segment === '..' || segment === '.')) {
    return NextResponse.json(
      {
        success: false,
        message: 'Invalid API path.',
        error: { code: 'INVALID_API_PATH' },
      },
      { status: 400 },
    );
  }

  const targetUrl = `${baseUrl}/${path.map((segment) => encodeURIComponent(segment)).join('/')}${request.nextUrl.search}`;

  const forwardHeaders = new Headers();
  const passthroughHeaders = ['authorization', 'content-type', 'accept', 'cookie', 'user-agent'] as const;
  for (const key of passthroughHeaders) {
    const val = request.headers.get(key);
    if (val) forwardHeaders.set(key, val);
  }
  const origin = request.headers.get('origin') || request.nextUrl.origin;
  if (origin) {
    forwardHeaders.set('origin', origin);
  }

  const hasBody = !['GET', 'HEAD'].includes(request.method.toUpperCase());
  const body = hasBody ? await request.arrayBuffer() : undefined;

  let upstream: Response;
  try {
    upstream = await fetch(targetUrl, {
      method: request.method,
      headers: forwardHeaders,
      ...(body && body.byteLength > 0 ? { body } : hasBody ? { body: '' } : {}),
      redirect: 'manual',
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: 'The backend API could not be reached.',
        error: { code: 'NETWORK_ERROR' },
      },
      { status: 502 },
    );
  }

  const responseHeaders = new Headers();
  const contentType = upstream.headers.get('content-type');
  if (contentType) responseHeaders.set('content-type', contentType);
  const contentDisposition = upstream.headers.get('content-disposition');
  if (contentDisposition) responseHeaders.set('content-disposition', contentDisposition);
  responseHeaders.set('cache-control', 'no-store');

  const getSetCookie = (upstream.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
  const cookies = typeof getSetCookie === 'function' ? getSetCookie.call(upstream.headers) : [];
  if (cookies.length > 0) {
    for (const cookie of cookies) {
      responseHeaders.append('set-cookie', cookie);
    }
  } else {
    const singleCookie = upstream.headers.get('set-cookie');
    if (singleCookie) {
      responseHeaders.append('set-cookie', singleCookie);
    }
  }

  if (upstream.status === 204) {
    return new NextResponse(null, { status: 204, headers: responseHeaders });
  }

  const payload = await upstream.arrayBuffer();
  return new NextResponse(payload, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
