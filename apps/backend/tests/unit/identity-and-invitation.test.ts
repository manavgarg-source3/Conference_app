import { describe, expect, it } from 'vitest';
import { normalizeEmail } from '../../src/common/utils/email.js';
import {
  createInvitationToken,
  hashInvitationToken,
  isInvitationTokenUsable,
} from '../../src/modules/invitations/invitation-token.js';

describe('global email identity normalization', () => {
  it('trims surrounding whitespace and normalizes case', () => {
    expect(normalizeEmail('  Person.Name+tag@Example.COM ')).toBe('person.name+tag@example.com');
  });
});

describe('invitation token lifecycle helpers', () => {
  const now = new Date('2026-11-02T12:00:00.000Z');

  it('creates a cryptographically random token and stores only its SHA-256 hash', () => {
    const token = createInvitationToken(60_000, now);
    expect(token.rawToken).toHaveLength(43);
    expect(token.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(token.tokenHash).toBe(hashInvitationToken(token.rawToken));
    expect(token.rawToken).not.toBe(token.tokenHash);
    expect(token.expiresAt).toEqual(new Date(now.getTime() + 60_000));
  });

  it('rejects expired, accepted, revoked and mismatched invitation tokens', () => {
    const { rawToken, tokenHash, expiresAt } = createInvitationToken(60_000, now);
    const active = { tokenHash, expiresAt, acceptedAt: null, revokedAt: null };
    expect(isInvitationTokenUsable(rawToken, active, now)).toBe(true);
    expect(isInvitationTokenUsable('wrong-token', active, now)).toBe(false);
    expect(isInvitationTokenUsable(rawToken, { ...active, expiresAt: now }, now)).toBe(false);
    expect(isInvitationTokenUsable(rawToken, { ...active, acceptedAt: now }, now)).toBe(false);
    expect(isInvitationTokenUsable(rawToken, { ...active, revokedAt: now }, now)).toBe(false);
  });

  it('requires a positive finite token lifetime and a nonempty token', () => {
    expect(() => createInvitationToken(0, now)).toThrow(RangeError);
    expect(() => createInvitationToken(Number.POSITIVE_INFINITY, now)).toThrow(RangeError);
    expect(() => hashInvitationToken('')).toThrow();
  });
});
