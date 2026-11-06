import { describe, expect, it } from 'vitest';
import { conferenceDayRange } from '../../src/modules/transport/transport-time.js';

describe('conference local date boundaries', () => {
  it('converts an India conference day to a half-open UTC interval', () => {
    const range = conferenceDayRange('2027-01-12', 'Asia/Kolkata');
    expect(range.gte.toISOString()).toBe('2027-01-11T18:30:00.000Z');
    expect(range.lt.toISOString()).toBe('2027-01-12T18:30:00.000Z');
  });

  it('uses the correct DST offset across a European spring transition', () => {
    const range = conferenceDayRange('2027-03-28', 'Europe/Berlin');
    expect(range.gte.toISOString()).toBe('2027-03-27T23:00:00.000Z');
    expect(range.lt.toISOString()).toBe('2027-03-28T22:00:00.000Z');
  });
});
