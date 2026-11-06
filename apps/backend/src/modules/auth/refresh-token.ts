import { createHash, randomBytes } from 'node:crypto';

export interface GeneratedRefreshToken {
  rawToken: string;
  tokenHash: string;
}

export function hashRefreshToken(rawToken: string): string {
  if (typeof rawToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(rawToken)) {
    throw new Error('Refresh token is invalid');
  }
  const decoded = Buffer.from(rawToken, 'base64url');
  if (decoded.length !== 32 || decoded.toString('base64url') !== rawToken) {
    throw new Error('Refresh token is invalid');
  }
  return createHash('sha256').update(decoded).digest('hex');
}

export function generateRefreshToken(): GeneratedRefreshToken {
  const rawToken = randomBytes(32).toString('base64url');
  return { rawToken, tokenHash: hashRefreshToken(rawToken) };
}
