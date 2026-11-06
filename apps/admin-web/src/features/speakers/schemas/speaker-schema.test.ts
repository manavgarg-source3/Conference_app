import { describe, expect, it } from 'vitest';
import { createSpeakerFromMemberFormSchema } from './speaker-schema';

describe('speaker form URL validation', () => {
  it('rejects malformed, credential-bearing, and non-HTTPS photo URLs', () => {
    const membershipId = '660e8400-e29b-41d4-a716-446655440001';
    expect(createSpeakerFromMemberFormSchema.safeParse({ membershipId, websiteUrl: 'https://' }).success).toBe(false);
    expect(createSpeakerFromMemberFormSchema.safeParse({ membershipId, websiteUrl: 'https://user:pass@example.org' }).success).toBe(false);
    expect(createSpeakerFromMemberFormSchema.safeParse({ membershipId, photoUrl: 'http://images.example.org/photo.jpg' }).success).toBe(false);
    expect(createSpeakerFromMemberFormSchema.safeParse({ membershipId, photoUrl: 'https://images.example.org/photo.jpg' }).success).toBe(true);
  });
});
