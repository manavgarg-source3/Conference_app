import 'dotenv/config';
import { z } from 'zod';

const originSchema = z.string().url().refine((value) => {
  try {
    const parsed = new URL(value);
    return parsed.origin === value && (parsed.protocol === 'http:' || parsed.protocol === 'https:');
  } catch {
    return false;
  }
}, 'CORS origins must be HTTP(S) origins without a path');

const durationSchema = z.string().regex(/^\d+[smhd]$/, 'Use a duration such as 10m or 30d');

function durationSeconds(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value);
  if (!match) return 0;
  const amount = Number(match[1]);
  const unitSeconds: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
  return amount * (unitSeconds[match[2] ?? ''] ?? 0);
}

const accessTokenSecretSchema = z.string().min(43).max(128).regex(/^[A-Za-z0-9_-]+$/, 'Must be unpadded base64url').refine((value) => {
  try {
    const decoded = Buffer.from(value, 'base64url');
    return decoded.length >= 32 && decoded.toString('base64url') === value;
  } catch {
    return false;
  }
}, 'Must encode at least 256 bits');

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().startsWith('postgresql://'),
  ACCESS_TOKEN_SECRET: accessTokenSecretSchema,
  ATTENDANCE_TOKEN_SECRET: accessTokenSecretSchema,
  ACCESS_TOKEN_TTL: durationSchema.default('10m'),
  REFRESH_TOKEN_TTL: durationSchema.default('30d'),
  INVITATION_TTL: durationSchema.default('72h'),
  ACTIVATION_BASE_URL: z.string().url().default('http://localhost:3000/activate'),
  PUBLIC_WEB_URL: z.string().url().optional(),
  CERTIFICATE_VERIFY_BASE_URL: z.string().url().optional(),
  EMAIL_WEBHOOK_SECRET: z.string().min(16).optional(),
  JWT_ISSUER: z.string().trim().min(1).max(200).default('conference-platform'),
  JWT_AUDIENCE: z.string().trim().min(1).max(200).default('conference-platform-api'),
  JWT_CLOCK_TOLERANCE_SECONDS: z.coerce.number().int().min(0).max(60).default(5),
  ARGON2_MEMORY_KIB: z.coerce.number().int().min(19_456).max(131_072).default(19_456),
  ARGON2_TIME_COST: z.coerce.number().int().min(2).max(10).default(2),
  ARGON2_PARALLELISM: z.coerce.number().int().min(1).max(8).default(1),
  CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:8081'),
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal', 'silent']).default('info'),
  SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(10000),
  EMAIL_DELIVERY_ENABLED: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  EMAIL_FALLBACK_TO_LOCAL_ON_ERROR: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  BREVO_API_KEY: z.string().trim().min(1).optional(),
  BREVO_FROM_EMAIL: z.string().trim().email().optional(),
  BREVO_FROM_NAME: z.string().trim().min(1).default('Conference App'),
  RESEND_API_KEY: z.string().trim().min(1).optional(),
  RESEND_FROM: z.string().trim().min(1).optional(),
  SMTP_HOST: z.string().trim().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  SMTP_USER: z.string().trim().min(1).optional(),
  SMTP_PASS: z.string().min(1).optional(),
  SMTP_FROM: z.string().trim().email().optional(),
  FCM_ENABLED: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  REDIS_URL: z.string().url().optional(),
  FIREBASE_PROJECT_ID: z.string().trim().min(1).default('confrence-2dc76'),
  FIREBASE_CLIENT_EMAIL: z.string().trim().email().optional(),
  FIREBASE_PRIVATE_KEY: z.string().min(1).optional(),
  FIREBASE_SERVICE_ACCOUNT_PATH: z.string().min(1).optional(),
}).superRefine((value, context) => {
  if (value.EMAIL_DELIVERY_ENABLED && !value.RESEND_API_KEY && !value.BREVO_API_KEY) {
    for (const field of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'] as const) {
      if (!value[field]) {
        context.addIssue({ code: 'custom', path: [field], message: `${field} is required when email delivery is enabled without BREVO_API_KEY or RESEND_API_KEY` });
      }
    }
  }
  if (value.EMAIL_DELIVERY_ENABLED && value.BREVO_API_KEY && !value.BREVO_FROM_EMAIL && !value.SMTP_FROM && !value.SMTP_USER) {
    context.addIssue({ code: 'custom', path: ['BREVO_FROM_EMAIL'], message: 'BREVO_FROM_EMAIL (or SMTP_FROM/SMTP_USER) is required when BREVO_API_KEY is set' });
  }
  const accessTtl = durationSeconds(value.ACCESS_TOKEN_TTL);
  if (accessTtl < 300 || accessTtl > 900) {
    context.addIssue({ code: 'custom', path: ['ACCESS_TOKEN_TTL'], message: 'Must be between 5 and 15 minutes' });
  }

  const refreshTtl = durationSeconds(value.REFRESH_TOKEN_TTL);
  if (refreshTtl < 3600 || refreshTtl > 90 * 86400) {
    context.addIssue({ code: 'custom', path: ['REFRESH_TOKEN_TTL'], message: 'Must be between 1 hour and 90 days' });
  }

  const invitationTtl = durationSeconds(value.INVITATION_TTL);
  if (invitationTtl < 3600 || invitationTtl > 7 * 86400) {
    context.addIssue({ code: 'custom', path: ['INVITATION_TTL'], message: 'Must be between 1 hour and 7 days' });
  }

  let activationUrl: URL | undefined;
  try {
    activationUrl = new URL(value.ACTIVATION_BASE_URL);
  } catch {
    // The URL schema reports malformed values.
  }
  if (activationUrl && (
    !['http:', 'https:'].includes(activationUrl.protocol)
    || activationUrl.username.length > 0
    || activationUrl.password.length > 0
    || activationUrl.search.length > 0
    || activationUrl.hash.length > 0
    || (value.NODE_ENV === 'production' && activationUrl.protocol !== 'https:')
  )) {
    context.addIssue({ code: 'custom', path: ['ACTIVATION_BASE_URL'], message: 'Must be a clean HTTP(S) URL and HTTPS in production' });
  }

  if (value.NODE_ENV === 'production' && !process.env.ACCESS_TOKEN_SECRET) {
    context.addIssue({ code: 'custom', path: ['ACCESS_TOKEN_SECRET'], message: 'Must be configured in production' });
  }

  if (value.NODE_ENV === 'production' && !process.env.CORS_ORIGINS?.trim()) {
    context.addIssue({
      code: 'custom',
      path: ['CORS_ORIGINS'],
      message: 'CORS_ORIGINS must be explicitly configured in production',
    });
  }

  const origins = value.CORS_ORIGINS.split(',').map((origin) => origin.trim());
  if (origins.some((origin) => origin.length === 0)) {
    context.addIssue({ code: 'custom', path: ['CORS_ORIGINS'], message: 'CORS_ORIGINS cannot contain empty entries' });
  }
  if (origins.includes('*')) {
    context.addIssue({ code: 'custom', path: ['CORS_ORIGINS'], message: 'Wildcard CORS origins are not allowed' });
  }
  for (const origin of origins) {
    const result = originSchema.safeParse(origin);
    if (!result.success) {
      context.addIssue({ code: 'custom', path: ['CORS_ORIGINS'], message: `Invalid CORS origin: ${origin}` });
    }
  }
});

const parsedEnvironment = envSchema.safeParse(process.env);
if (!parsedEnvironment.success) {
  const details = parsedEnvironment.error.issues.map(({ path, message }) => `${path.join('.')}: ${message}`).join('; ');
  throw new Error(`Invalid environment configuration: ${details}`);
}

export const env = Object.freeze({
  ...parsedEnvironment.data,
  ACCESS_TOKEN_TTL_SECONDS: durationSeconds(parsedEnvironment.data.ACCESS_TOKEN_TTL),
  REFRESH_TOKEN_TTL_SECONDS: durationSeconds(parsedEnvironment.data.REFRESH_TOKEN_TTL),
  INVITATION_TTL_SECONDS: durationSeconds(parsedEnvironment.data.INVITATION_TTL),
  CORS_ORIGINS: [...new Set([
    ...parsedEnvironment.data.CORS_ORIGINS.split(',').map((origin) => origin.trim()),
    // Next.js falls back to 3001 when its usual local port is occupied.
    ...(parsedEnvironment.data.NODE_ENV === 'development' ? ['http://localhost:3001'] : []),
  ])],
});
