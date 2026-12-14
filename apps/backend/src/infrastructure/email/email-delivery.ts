import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import nodemailer, { type Transporter } from 'nodemailer';
import { AppError } from '../../common/errors/app-error.js';
import { env } from '../../config/env.js';

export interface InvitationEmail {
  to: string;
  recipientName: string;
  conferenceName: string;
  activationUrl: string;
  expiresAt: Date;
  subject: string;
  text: string;
  html: string;
}

export const MAX_EMAIL_PDF_ATTACHMENT_BYTES = 5 * 1024 * 1024;

export interface CertificateEmailMessage {
  to: string;
  recipientName: string;
  conferenceName: string;
  certificateNumber: string;
  subject: string;
  text: string;
  html: string;
  attachment?: {
    filename: string;
    content: Buffer;
    contentType: string;
  } | undefined;
  downloadUrl?: string | undefined;
}

export interface EmailSendResult {
  provider: string;
  messageId: string | null;
  accepted: boolean;
  response?: string | undefined;
}

export interface EmailDelivery {
  sendInvitation(message: InvitationEmail): Promise<void>;
  sendCertificateEmail?(message: CertificateEmailMessage): Promise<EmailSendResult>;
}

export class SmtpEmailDelivery implements EmailDelivery {
  private readonly transporter: Transporter;

  constructor(private readonly from: string) {
    const host = env.SMTP_HOST;
    const user = env.SMTP_USER;
    const password = env.SMTP_PASS;
    if (!host || !user || !password) {
      throw new AppError('SMTP email delivery is enabled but its credentials are incomplete', 503, 'EMAIL_DELIVERY_UNAVAILABLE');
    }
    this.transporter = nodemailer.createTransport({
      host,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user,
        // Gmail displays app passwords in groups for readability; SMTP expects the compact value.
        pass: host.toLowerCase() === 'smtp.gmail.com' ? password.replace(/\s+/g, '') : password,
      },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }

  async verify(): Promise<void> {
    await this.transporter.verify();
  }

  async sendInvitation(message: InvitationEmail): Promise<void> {
    await this.transporter.sendMail({
      from: this.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  }

  async sendCertificateEmail(message: CertificateEmailMessage): Promise<EmailSendResult> {
    const attach =
      message.attachment && message.attachment.content.byteLength <= MAX_EMAIL_PDF_ATTACHMENT_BYTES;
    const info = await this.transporter.sendMail({
      from: this.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
      ...(attach && message.attachment
        ? {
            attachments: [
              {
                filename: message.attachment.filename,
                content: message.attachment.content,
                contentType: message.attachment.contentType,
              },
            ],
          }
        : {}),
    });

    const rejected = Array.isArray(info.rejected) ? info.rejected : [];
    const accepted = rejected.length === 0;
    return {
      provider: 'smtp',
      messageId: info.messageId ?? null,
      accepted,
      response: typeof info.response === 'string' ? info.response.slice(0, 200) : undefined,
    };
  }
}

export class LocalFileEmailDelivery implements EmailDelivery {
  constructor(private readonly directory = resolve(process.cwd(), '.local-mail')) {}

  async sendInvitation(message: InvitationEmail): Promise<void> {
    await mkdir(this.directory, { recursive: true });
    const filePath = resolve(this.directory, `${randomUUID()}.json`);
    await writeFile(filePath, JSON.stringify(message, null, 2), { encoding: 'utf8', flag: 'wx', mode: 0o600 });
  }

  async sendCertificateEmail(message: CertificateEmailMessage): Promise<EmailSendResult> {
    await mkdir(this.directory, { recursive: true });
    const id = randomUUID();
    const filePath = resolve(this.directory, `cert-${id}.json`);
    const safeRecord = {
      to: message.to,
      recipientName: message.recipientName,
      conferenceName: message.conferenceName,
      certificateNumber: message.certificateNumber,
      subject: message.subject,
      text: message.text,
      html: message.html,
      downloadUrl: message.downloadUrl ?? null,
      attachmentFilename: message.attachment?.filename ?? null,
      attachmentBytes: message.attachment?.content.byteLength ?? 0,
    };
    await writeFile(filePath, JSON.stringify(safeRecord, null, 2), { encoding: 'utf8', flag: 'wx', mode: 0o600 });
    return {
      provider: 'local-file',
      messageId: `local-${id}`,
      accepted: true,
      response: 'Written to local development spool directory (SMTP disabled)',
    };
  }
}

export class UnconfiguredEmailDelivery implements EmailDelivery {
  async sendInvitation(_message: InvitationEmail): Promise<void> {
    throw new AppError('Invitation email delivery is not configured', 503, 'EMAIL_DELIVERY_UNAVAILABLE');
  }

  async sendCertificateEmail(_message: CertificateEmailMessage): Promise<EmailSendResult> {
    throw new AppError('Email delivery provider is not configured', 503, 'EMAIL_DELIVERY_UNAVAILABLE');
  }
}

export class BrevoEmailDelivery implements EmailDelivery {
  constructor(
    private readonly apiKey: string,
    private readonly fromEmail: string,
    private readonly fromName: string,
  ) {}

  private async postEmail(payload: Record<string, unknown>): Promise<{ messageId?: string }> {
    let response: Response;
    try {
      response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': this.apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Network error';
      throw new AppError(`Brevo email request failed: ${reason}`, 503, 'EMAIL_DELIVERY_UNAVAILABLE');
    }

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new AppError(
        `Brevo API rejected email (${response.status}): ${errorText.slice(0, 200)}`,
        503,
        'EMAIL_DELIVERY_UNAVAILABLE',
      );
    }

    return (await response.json().catch(() => ({}))) as { messageId?: string };
  }

  async sendInvitation(message: InvitationEmail): Promise<void> {
    await this.postEmail({
      sender: { name: this.fromName, email: this.fromEmail },
      to: [{ email: message.to, name: message.recipientName }],
      subject: message.subject,
      textContent: message.text,
      htmlContent: message.html,
    });
  }

  async sendCertificateEmail(message: CertificateEmailMessage): Promise<EmailSendResult> {
    const attach =
      message.attachment && message.attachment.content.byteLength <= MAX_EMAIL_PDF_ATTACHMENT_BYTES;
    const data = await this.postEmail({
      sender: { name: this.fromName, email: this.fromEmail },
      to: [{ email: message.to, name: message.recipientName }],
      subject: message.subject,
      textContent: message.text,
      htmlContent: message.html,
      ...(attach && message.attachment
        ? {
            attachment: [
              {
                name: message.attachment.filename,
                content: message.attachment.content.toString('base64'),
              },
            ],
          }
        : {}),
    });

    return {
      provider: 'brevo',
      messageId: typeof data.messageId === 'string' ? data.messageId : null,
      accepted: true,
      response: 'Accepted by Brevo API',
    };
  }
}

export class ResendEmailDelivery implements EmailDelivery {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}

  private async postEmail(payload: Record<string, unknown>): Promise<{ id?: string }> {
    let response: Response;
    try {
      response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Network error';
      throw new AppError(`Resend email request failed: ${reason}`, 503, 'EMAIL_DELIVERY_UNAVAILABLE');
    }

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new AppError(
        `Resend API rejected email (${response.status}): ${errorText.slice(0, 200)}`,
        503,
        'EMAIL_DELIVERY_UNAVAILABLE',
      );
    }

    return (await response.json().catch(() => ({}))) as { id?: string };
  }

  async sendInvitation(message: InvitationEmail): Promise<void> {
    await this.postEmail({
      from: this.from,
      to: [message.to],
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  }

  async sendCertificateEmail(message: CertificateEmailMessage): Promise<EmailSendResult> {
    const attach =
      message.attachment && message.attachment.content.byteLength <= MAX_EMAIL_PDF_ATTACHMENT_BYTES;
    const data = await this.postEmail({
      from: this.from,
      to: [message.to],
      subject: message.subject,
      text: message.text,
      html: message.html,
      ...(attach && message.attachment
        ? {
            attachments: [
              {
                filename: message.attachment.filename,
                content: message.attachment.content.toString('base64'),
              },
            ],
          }
        : {}),
    });

    return {
      provider: 'resend',
      messageId: typeof data.id === 'string' ? data.id : null,
      accepted: true,
      response: 'Accepted by Resend API',
    };
  }
}

export class FallbackEmailDelivery implements EmailDelivery {
  constructor(
    private readonly providers: Array<{ name: string; delivery: EmailDelivery }>,
    private readonly nonBlockingSpool?: LocalFileEmailDelivery,
  ) {}

  async sendInvitation(message: InvitationEmail): Promise<void> {
    let lastError: unknown;
    for (const provider of this.providers) {
      try {
        await provider.delivery.sendInvitation(message);
        return;
      } catch (error) {
        lastError = error;
        const reason = error instanceof Error ? error.message : String(error);
        console.warn(`[email] ${provider.name} invitation delivery failed (${reason}), trying fallback`);
      }
    }

    if (this.nonBlockingSpool) {
      console.warn('[email] All live email providers failed; spooling invitation locally so operation continues');
      await this.nonBlockingSpool.sendInvitation(message);
      return;
    }

    throw lastError ?? new AppError('All email delivery providers failed', 503, 'EMAIL_DELIVERY_UNAVAILABLE');
  }

  async sendCertificateEmail(message: CertificateEmailMessage): Promise<EmailSendResult> {
    let lastError: unknown;
    for (const provider of this.providers) {
      if (typeof provider.delivery.sendCertificateEmail !== 'function') continue;
      try {
        return await provider.delivery.sendCertificateEmail(message);
      } catch (error) {
        lastError = error;
        const reason = error instanceof Error ? error.message : String(error);
        console.warn(`[email] ${provider.name} certificate delivery failed (${reason}), trying fallback`);
      }
    }

    if (this.nonBlockingSpool) {
      console.warn('[email] All live email providers failed; spooling certificate email locally');
      const spooled = await this.nonBlockingSpool.sendCertificateEmail(message);
      return {
        ...spooled,
        provider: 'fallback-spool',
        accepted: false,
        response: 'Live providers failed; spooled locally without blocking operation',
      };
    }

    throw lastError ?? new AppError('All email delivery providers failed', 503, 'EMAIL_DELIVERY_UNAVAILABLE');
  }
}

export function createEmailDelivery(): EmailDelivery {
  if (!env.EMAIL_DELIVERY_ENABLED) {
    return env.NODE_ENV === 'development' ? new LocalFileEmailDelivery() : new UnconfiguredEmailDelivery();
  }

  const providers: Array<{ name: string; delivery: EmailDelivery }> = [];
  if (env.BREVO_API_KEY) {
    const brevoFrom = env.BREVO_FROM_EMAIL ?? env.SMTP_FROM ?? env.SMTP_USER;
    if (brevoFrom) {
      providers.push({
        name: 'brevo',
        delivery: new BrevoEmailDelivery(env.BREVO_API_KEY, brevoFrom, env.BREVO_FROM_NAME),
      });
    }
  }
  if (env.RESEND_API_KEY) {
    const from = env.RESEND_FROM ?? env.SMTP_FROM ?? env.SMTP_USER ?? 'Conference App <onboarding@resend.dev>';
    providers.push({ name: 'resend', delivery: new ResendEmailDelivery(env.RESEND_API_KEY, from) });
  }
  if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
    providers.push({ name: 'smtp', delivery: new SmtpEmailDelivery(env.SMTP_FROM ?? env.SMTP_USER) });
  }

  if (providers.length === 0) {
    return env.NODE_ENV === 'development' ? new LocalFileEmailDelivery() : new UnconfiguredEmailDelivery();
  }

  const nonBlockingSpool =
    env.EMAIL_FALLBACK_TO_LOCAL_ON_ERROR || env.NODE_ENV === 'development'
      ? new LocalFileEmailDelivery()
      : undefined;

  if (providers.length === 1 && !nonBlockingSpool) {
    return providers[0]!.delivery;
  }

  return new FallbackEmailDelivery(providers, nonBlockingSpool);
}
