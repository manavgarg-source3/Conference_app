import { describe, expect, it } from 'vitest';
import { conferenceDateTimeToIso, isoToConferenceDateTime } from './transport-time';

describe('conference timezone input conversion', () => {
  it('converts local conference form values to UTC and back', () => {
    const instant = conferenceDateTimeToIso('2027-01-12T09:15', 'Asia/Kolkata');
    expect(instant).toBe('2027-01-12T03:45:00.000Z');
    expect(isoToConferenceDateTime(instant, 'Asia/Kolkata')).toBe('2027-01-12T09:15');
  });
});
