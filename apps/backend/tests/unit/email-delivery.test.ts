import { randomBytes } from 'node:crypto';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BrevoEmailDelivery,
  FallbackEmailDelivery,
  LocalFileEmailDelivery,
  ResendEmailDelivery,
  type EmailDelivery,
  type InvitationEmail,
} from '../../src/infrastructure/email/email-delivery.js';
import { envSchema } from '../../src/config/env.js';

const sampleInvitation: InvitationEmail = {
  to: 'attendee@example.com',
  recipientName: 'Attendee Name',
  conferenceName: 'IIIC 2027',
  activationUrl: 'https://conferenceapp-eta.vercel.app/activate?token=abc',
  expiresAt: new Date('2027-01-01T00:00:00Z'),
  subject: 'Conference Invitation',
  text: 'Activate your account',
  html: '<p>Activate your account</p>',
};

describe('ResendEmailDelivery & FallbackEmailDelivery', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends invitation email via Resend HTTP API', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 're_msg_123' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const delivery = new ResendEmailDelivery('re_test_key', 'Conference App <onboarding@resend.dev>');
    await delivery.sendInvitation(sampleInvitation);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer re_test_key');
  });

  it('falls back to secondary provider when Resend fails', async () => {
    const failingPrimary: EmailDelivery = {
      sendInvitation: vi.fn().mockRejectedValue(new Error('Resend unavailable')),
    };
    const secondary: EmailDelivery = {
      sendInvitation: vi.fn().mockResolvedValue(undefined),
    };

    const fallback = new FallbackEmailDelivery([
      { name: 'resend', delivery: failingPrimary },
      { name: 'smtp', delivery: secondary },
    ]);

    await fallback.sendInvitation(sampleInvitation);
    expect(failingPrimary.sendInvitation).toHaveBeenCalledTimes(1);
    expect(secondary.sendInvitation).toHaveBeenCalledTimes(1);
  });

  it('spools locally when all live providers fail and non-blocking spool is enabled', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'conf-mail-'));
    try {
      const failingPrimary: EmailDelivery = {
        sendInvitation: vi.fn().mockRejectedValue(new Error('Provider error')),
      };
      const spool = new LocalFileEmailDelivery(tempDir);
      const fallback = new FallbackEmailDelivery(
        [{ name: 'resend', delivery: failingPrimary }],
        spool,
      );

      await fallback.sendInvitation(sampleInvitation);
      const files = await readdir(tempDir);
      expect(files.length).toBe(1);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it('sends invitation email via Brevo HTTP API', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ messageId: '<brevo-123>' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const delivery = new BrevoEmailDelivery('xkeysib_test', 'manavatiitd@gmail.com', 'Conference App');
    await delivery.sendInvitation(sampleInvitation);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(init.method).toBe('POST');
    expect(init.headers['api-key']).toBe('xkeysib_test');
  });

  it('allows EMAIL_DELIVERY_ENABLED=true in envSchema when BREVO_API_KEY and BREVO_FROM_EMAIL are set without SMTP', () => {
    const result = envSchema.safeParse({
      DATABASE_URL: 'postgresql://postgres:local@localhost:5432/db?schema=public',
      ACCESS_TOKEN_SECRET: randomBytes(32).toString('base64url'),
      ATTENDANCE_TOKEN_SECRET: randomBytes(32).toString('base64url'),
      EMAIL_DELIVERY_ENABLED: 'true',
      BREVO_API_KEY: 'xkeysib_test',
      BREVO_FROM_EMAIL: 'manavatiitd@gmail.com',
    });
    expect(result.success).toBe(true);
  });

  it('allows EMAIL_DELIVERY_ENABLED=true in envSchema when RESEND_API_KEY is set without SMTP', () => {
    const result = envSchema.safeParse({
      DATABASE_URL: 'postgresql://postgres:local@localhost:5432/db?schema=public',
      ACCESS_TOKEN_SECRET: randomBytes(32).toString('base64url'),
      ATTENDANCE_TOKEN_SECRET: randomBytes(32).toString('base64url'),
      EMAIL_DELIVERY_ENABLED: 'true',
      RESEND_API_KEY: 're_test_key',
    });
    expect(result.success).toBe(true);
  });
});
