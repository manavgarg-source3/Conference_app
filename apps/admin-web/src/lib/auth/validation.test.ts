import { describe, expect, it } from 'vitest';
import { loginSchema } from './validation';

describe('login validation', () => {
  it('trims the identifier and requires a password for email login', () => {
    expect(loginSchema.safeParse({ identifier: '  admin@example.org ', password: 'secret' }).success).toBe(true);
    expect(loginSchema.safeParse({ identifier: 'admin@example.org', password: '' }).success).toBe(false);
  });

  it('rejects unknown credential fields', () => {
    expect(loginSchema.safeParse({ identifier: 'admin@example.org', password: 'secret', role: 'ADMIN' }).success).toBe(false);
  });

  it('requires a valid conferenceEditionId UUID when signing in with a registration ID', () => {
    const validUuid = '550e8400-e29b-41d4-a716-446655440000';
    // Registration ID without conferenceEditionId should fail
    const missingEdition = loginSchema.safeParse({ identifier: 'REG-12345', password: 'secret' });
    expect(missingEdition.success).toBe(false);
    if (!missingEdition.success) {
      expect(missingEdition.error.issues[0]?.path).toContain('conferenceEditionId');
    }

    // Registration ID with invalid UUID format should fail
    const invalidUuid = loginSchema.safeParse({ identifier: 'REG-12345', password: 'secret', conferenceEditionId: 'not-a-uuid' });
    expect(invalidUuid.success).toBe(false);

    // Registration ID with valid UUID should succeed
    const valid = loginSchema.safeParse({ identifier: 'REG-12345', password: 'secret', conferenceEditionId: validUuid });
    expect(valid.success).toBe(true);
  });

  it('allows optional valid conferenceEditionId for email login', () => {
    const validUuid = '550e8400-e29b-41d4-a716-446655440000';
    expect(loginSchema.safeParse({ identifier: 'admin@example.org', password: 'secret', conferenceEditionId: validUuid }).success).toBe(true);
    expect(loginSchema.safeParse({ identifier: 'admin@example.org', password: 'secret', conferenceEditionId: 'not-a-uuid' }).success).toBe(false);
  });
});
