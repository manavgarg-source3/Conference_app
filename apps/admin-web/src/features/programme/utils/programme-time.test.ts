import { describe, expect, it } from 'vitest';
import { formatTimeInTimeZone, isoToLocalDateTime, localDateTimeToIso } from './programme-time';

describe('programme timezone conversion', () => {
  it('converts and displays Asia/Kolkata conference wall time consistently', () => {
    const iso = localDateTimeToIso('2027-04-10T09:30', 'Asia/Kolkata');
    expect(iso).toBe('2027-04-10T04:00:00.000Z');
    expect(isoToLocalDateTime(iso, 'Asia/Kolkata')).toBe('2027-04-10T09:30');
    expect(formatTimeInTimeZone(iso, 'Asia/Kolkata')).toContain('09:30');
  });

  it('rejects a nonexistent daylight-saving local time', () => {
    expect(() => localDateTimeToIso('2026-03-29T01:30', 'Europe/London')).toThrow(/does not exist/);
  });

  it('rejects an ambiguous daylight-saving local time instead of silently choosing an offset', () => {
    expect(() => localDateTimeToIso('2026-10-25T01:30', 'Europe/London')).toThrow(/occurs twice/);
  });
});
