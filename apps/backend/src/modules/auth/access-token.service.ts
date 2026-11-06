import { SignJWT, jwtVerify } from 'jose';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { invalidAuthentication } from './auth-error.js';

export interface AccessTokenServiceOptions {
  secret: Uint8Array;
  issuer: string;
  audience: string;
  ttlSeconds: number;
  clockToleranceSeconds: number;
  now?: () => Date;
}

export interface AccessTokenClaims {
  userId: string;
  sessionId: string;
  tokenId: string;
  issuedAt: number;
  expiresAt: number;
}

const uuidSchema = z.string().uuid();
const claimIdsSchema = z.object({
  sub: uuidSchema,
  sid: uuidSchema,
  jti: uuidSchema,
  iat: z.number().int().nonnegative(),
  exp: z.number().int().positive(),
}).passthrough();

export class AccessTokenService {
  private readonly key: Uint8Array;
  private readonly now: () => Date;

  constructor(private readonly options: AccessTokenServiceOptions) {
    if (options.secret.byteLength < 32) throw new RangeError('Access-token signing key must be at least 256 bits');
    this.key = new Uint8Array(options.secret);
    this.now = options.now ?? (() => new Date());
  }

  async sign(input: { userId: string; sessionId: string }): Promise<string> {
    if (!uuidSchema.safeParse(input.userId).success || !uuidSchema.safeParse(input.sessionId).success) {
      throw new RangeError('Token identity values must be UUIDs');
    }

    const issuedAt = Math.floor(this.now().getTime() / 1000);
    return new SignJWT({ sid: input.sessionId })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setIssuer(this.options.issuer)
      .setAudience(this.options.audience)
      .setSubject(input.userId)
      .setJti(randomUUID())
      .setIssuedAt(issuedAt)
      .setExpirationTime(issuedAt + this.options.ttlSeconds)
      .sign(this.key);
  }

  async verify(token: string): Promise<AccessTokenClaims> {
    try {
      const { payload } = await jwtVerify(token, this.key, {
        algorithms: ['HS256'],
        typ: 'JWT',
        issuer: this.options.issuer,
        audience: this.options.audience,
        maxTokenAge: this.options.ttlSeconds,
        clockTolerance: this.options.clockToleranceSeconds,
        currentDate: this.now(),
        requiredClaims: ['exp', 'iat', 'sid', 'jti'],
      });
      const claims = claimIdsSchema.parse(payload);
      if (claims.exp <= claims.iat || claims.exp - claims.iat > this.options.ttlSeconds) {
        throw invalidAuthentication();
      }
      return {
        userId: claims.sub,
        sessionId: claims.sid,
        tokenId: claims.jti,
        issuedAt: claims.iat,
        expiresAt: claims.exp,
      };
    } catch {
      throw invalidAuthentication();
    }
  }
}

export const accessTokenService = new AccessTokenService({
  secret: Buffer.from(env.ACCESS_TOKEN_SECRET, 'base64url'),
  issuer: env.JWT_ISSUER,
  audience: env.JWT_AUDIENCE,
  ttlSeconds: env.ACCESS_TOKEN_TTL_SECONDS,
  clockToleranceSeconds: env.JWT_CLOCK_TOLERANCE_SECONDS,
});
