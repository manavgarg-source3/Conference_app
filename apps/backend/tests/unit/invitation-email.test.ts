import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { buildInvitationEmail } from '../../src/modules/invitations/invitation-email.js';

describe('participant activation email', () => {
  it('includes a one-time link and asks the participant to choose a password', () => {
    const token = randomBytes(32).toString('base64url');
    const message = buildInvitationEmail({
      to: 'participant@example.invalid',
      recipientName: 'Asha Participant',
      conferenceName: 'IIIC 2027',
      rawToken: token,
      expiresAt: new Date('2026-11-05T00:00:00.000Z'),
    });
    expect(new URL(message.activationUrl).searchParams.get('token')).toBe(token);
    expect(message.text).toContain('Set your own password');
    expect(message.html).toContain('Activate your account and choose a password');
  });

  it('escapes user-controlled names in the HTML alternative', () => {
    const message = buildInvitationEmail({
      to: 'participant@example.invalid',
      recipientName: '<img src=x onerror=alert(1)>',
      conferenceName: 'IIIC <2027>',
      rawToken: randomBytes(32).toString('base64url'),
      expiresAt: new Date('2026-11-05T00:00:00.000Z'),
    });
    expect(message.html).not.toContain('<img');
    expect(message.html).toContain('&lt;img');
    expect(message.html).toContain('IIIC &lt;2027&gt;');
  });
});
