import { describe, expect, it } from 'vitest';
import { createSpeakerFromMemberSchema, inviteExternalSpeakerSchema, updateSpeakerProfileSchema } from '../../src/modules/speakers/speaker-validation.js';

const membershipId = '660e8400-e29b-41d4-a716-446655440001';

describe('speaker URL input validation', () => {
  it('accepts absolute HTTP(S) website URLs without embedded credentials', () => {
    expect(createSpeakerFromMemberSchema.parse({ membershipId, websiteUrl: 'https://speaker.example.org/profile' }).websiteUrl)
      .toBe('https://speaker.example.org/profile');
    expect(inviteExternalSpeakerSchema.parse({ name: 'Speaker', email: 'speaker@example.org', websiteUrl: 'http://speaker.example.org' }).websiteUrl)
      .toBe('http://speaker.example.org');
  });

  it('requires parsed credential-free web URLs and HTTPS photo references', () => {
    for (const websiteUrl of ['javascript:alert(1)', 'https://user:pass@example.org', 'https://']) {
      expect(createSpeakerFromMemberSchema.safeParse({ membershipId, websiteUrl }).success).toBe(false);
    }
    expect(createSpeakerFromMemberSchema.safeParse({ membershipId, photoUrl: 'http://images.example.org/photo.jpg' }).success).toBe(false);
    expect(updateSpeakerProfileSchema.safeParse({ photoUrl: 'https://images.example.org/photo.jpg' }).success).toBe(true);
    expect(updateSpeakerProfileSchema.safeParse({ photoUrl: null }).success).toBe(true);
  });
});
