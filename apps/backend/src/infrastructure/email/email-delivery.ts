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

export function createEmailDelivery(): EmailDelivery {
  if (env.EMAIL_DELIVERY_ENABLED) {
    return new SmtpEmailDelivery(env.SMTP_FROM ?? env.SMTP_USER ?? '');
  }
  return env.NODE_ENV === 'development' ? new LocalFileEmailDelivery() : new UnconfiguredEmailDelivery();
}
