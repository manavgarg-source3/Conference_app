export function isProtectedPath(pathname: string): boolean {
  return pathname === '/dashboard' || pathname.startsWith('/dashboard/');
}

export function isValidReturnPath(path: string | null | undefined): boolean {
  if (!path || typeof path !== 'string') return false;
  const trimmed = path.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return false;
  }
  if (trimmed.includes('\\') || trimmed.includes(':')) {
    return false;
  }
  // Disallow control characters or newlines
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) {
    return false;
  }
  try {
    const url = new URL(trimmed, 'https://conference.internal');
    if (url.origin !== 'https://conference.internal') return false;
    return url.pathname.startsWith('/') && !url.pathname.startsWith('//');
  } catch {
    return false;
  }
}
