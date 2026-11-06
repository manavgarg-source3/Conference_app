import type { InvitationEmail } from '../../infrastructure/email/email-delivery.js';
import { env } from '../../config/env.js';

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] ?? character);
}

export function buildInvitationEmail(input: {
  to: string;
  recipientName: string;
  conferenceName: string;
  rawToken: string;
  expiresAt: Date;
}): InvitationEmail {
  const activationUrl = new URL(env.ACTIVATION_BASE_URL);
  activationUrl.searchParams.set('token', input.rawToken);
  const expiry = input.expiresAt.toISOString();
  const safeName = escapeHtml(input.recipientName);
  const safeConference = escapeHtml(input.conferenceName);
  const safeUrl = escapeHtml(activationUrl.toString());

  return {
    to: input.to,
    recipientName: input.recipientName,
    conferenceName: input.conferenceName,
    activationUrl: activationUrl.toString(),
    expiresAt: input.expiresAt,
    subject: 'Activate your conference account',
    text: `Hello ${input.recipientName},\n\nYou have been invited to join ${input.conferenceName}. Set your own password and activate your account using this one-time link:\n${activationUrl}\n\nThis link expires at ${expiry}. If you were not expecting this invitation, you can ignore this message.`,
    html: `<!doctype html><html><body><p>Hello ${safeName},</p><p>You have been invited to join ${safeConference}.</p><p><a href="${safeUrl}">Activate your account and choose a password</a></p><p>This one-time link expires at ${escapeHtml(expiry)}. If you were not expecting this invitation, you can ignore this message.</p></body></html>`,
  };
}
