import argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { env } from '../../config/env.js';

const passwordHashOptions = {
  type: argon2.argon2id,
  memoryCost: env.ARGON2_MEMORY_KIB,
  timeCost: env.ARGON2_TIME_COST,
  parallelism: env.ARGON2_PARALLELISM,
  hashLength: 32,
} as const;
const MAX_PASSWORD_BYTES = 1024;

function passwordTooLarge(password: string): boolean {
  return Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES;
}

let dummyHashPromise: Promise<string> | undefined;
function getDummyHash(): Promise<string> {
  dummyHashPromise ??= argon2.hash(randomBytes(32).toString('base64url'), passwordHashOptions);
  return dummyHashPromise;
}

export async function hashPassword(password: string): Promise<string> {
  if (typeof password !== 'string' || password.length === 0 || passwordTooLarge(password)) {
    throw new RangeError('Password input is invalid');
  }

  return argon2.hash(password, passwordHashOptions);
}

/** Verify with a dummy Argon2id hash when no stored hash exists to reduce user-enumeration timing signals. */
export async function verifyPassword(password: string, storedHash: string | null | undefined): Promise<boolean> {
  if (typeof password !== 'string' || passwordTooLarge(password)) {
    await argon2.verify(await getDummyHash(), 'invalid-password-input').catch(() => false);
    return false;
  }

  const hash = storedHash ?? await getDummyHash();
  try {
    const matches = await argon2.verify(hash, password);
    return storedHash !== null && storedHash !== undefined && matches;
  } catch {
    return false;
  }
}
