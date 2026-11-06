import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export interface InvitationTokenState {
  tokenHash: string;
  expiresAt: Date;
  acceptedAt: Date | null;
  revokedAt: Date | null;
}

export interface InvitationTokenMaterial {
  /** Return this once to the intended recipient; never persist it. */
  rawToken: string;
  tokenHash: string;
  expiresAt: Date;
}

export function hashInvitationToken(rawToken: string): string {
  if (!rawToken) throw new Error('Invitation token must not be empty');
  return createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

export function createInvitationToken(
  lifetimeMs: number,
  now = new Date(),
): InvitationTokenMaterial {
  if (!Number.isSafeInteger(lifetimeMs) || lifetimeMs <= 0) {
    throw new RangeError('Invitation lifetime must be a positive safe integer');
  }

  const rawToken = randomBytes(32).toString('base64url');
  return {
    rawToken,
    tokenHash: hashInvitationToken(rawToken),
    expiresAt: new Date(now.getTime() + lifetimeMs),
  };
}

export function isInvitationTokenUsable(
  rawToken: string,
  invitation: InvitationTokenState,
  now = new Date(),
): boolean {
  if (!rawToken || invitation.acceptedAt || invitation.revokedAt || invitation.expiresAt <= now) {
    return false;
  }

  const suppliedHash = Buffer.from(hashInvitationToken(rawToken), 'hex');
  const storedHash = Buffer.from(invitation.tokenHash, 'hex');
  return suppliedHash.length === storedHash.length && timingSafeEqual(suppliedHash, storedHash);
}
