import {
  formatSessionTime,
  formatSessionTimeRange,
  formatConferenceDate,
  buildDayTabLabels,
  getSessionTimingState,
} from '../../../src/features/schedule/utils/timezone';

describe('Schedule Timezone Utilities', () => {
  const timeZone = 'Asia/Kolkata';

  describe('formatSessionTime', () => {
    it('formats UTC ISO timestamp to target timezone (Asia/Kolkata is UTC+5:30)', () => {
      // 03:30 UTC is 09:00 AM IST
      const iso = '2027-02-15T03:30:00.000Z';
      const formatted = formatSessionTime(iso, timeZone);
      expect(formatted).toMatch(/9:00\s*AM/i);
    });

    it('returns --:-- for null or invalid inputs', () => {
      expect(formatSessionTime(null, timeZone)).toBe('--:--');
      expect(formatSessionTime(undefined, timeZone)).toBe('--:--');
      expect(formatSessionTime('not-a-date', timeZone)).toBe('--:--');
    });

    it('falls back safely if invalid timezone is passed', () => {
      const iso = '2027-02-15T10:00:00.000Z';
      const formatted = formatSessionTime(iso, 'Invalid/Timezone_Name');
      expect(formatted).toMatch(/10:00\s*AM/i);
    });
  });

  describe('formatSessionTimeRange', () => {
    it('formats a start and end range correctly in the conference timezone', () => {
      // 03:30 UTC = 09:00 IST, 05:00 UTC = 10:30 IST
      const start = '2027-02-15T03:30:00.000Z';
      const end = '2027-02-15T05:00:00.000Z';
      const range = formatSessionTimeRange(start, end, timeZone);
      expect(range).toContain('–');
      expect(range).toMatch(/9:00\s*AM/i);
      expect(range).toMatch(/10:30\s*AM/i);
    });

    it('handles missing end time', () => {
      const start = '2027-02-15T03:30:00.000Z';
      const range = formatSessionTimeRange(start, null, timeZone);
      expect(range).toMatch(/9:00\s*AM/i);
      expect(range).not.toContain('–');
    });
  });

  describe('formatConferenceDate', () => {
    it('formats YYYY-MM-DD into a localized date string', () => {
      const formatted = formatConferenceDate('2027-02-15', timeZone);
      expect(formatted).toContain('Feb 15, 2027');
    });

    it('gracefully handles malformed date strings', () => {
      expect(formatConferenceDate('invalid')).toBe('invalid');
    });
  });

  describe('buildDayTabLabels', () => {
    it('builds day tab label objects with day number and formatted weekday/date', () => {
      const dates = ['2027-02-15', '2027-02-16', '2027-02-17'];
      const tabs = buildDayTabLabels(dates, timeZone);

      expect(tabs).toHaveLength(3);
      expect(tabs[0]).toEqual({
        dayNumber: 1,
        dayLabel: 'Day 1',
        weekday: 'Mon',
        dateLabel: 'Feb 15',
        isoDate: '2027-02-15',
      });
      expect(tabs[1].dayLabel).toBe('Day 2');
      expect(tabs[2].dayLabel).toBe('Day 3');
    });
  });

  describe('getSessionTimingState', () => {
    const start = '2027-02-15T10:00:00.000Z';
    const end = '2027-02-15T11:00:00.000Z';

    it('returns "upcoming" when current time is before start', () => {
      const now = new Date('2027-02-15T09:30:00.000Z');
      expect(getSessionTimingState(start, end, now)).toBe('upcoming');
    });

    it('returns "in_progress" when current time is between start and end', () => {
      const now = new Date('2027-02-15T10:30:00.000Z');
      expect(getSessionTimingState(start, end, now)).toBe('in_progress');
    });

    it('returns "completed" when current time is after end', () => {
      const now = new Date('2027-02-15T11:15:00.000Z');
      expect(getSessionTimingState(start, end, now)).toBe('completed');
    });

    it('returns "upcoming" if start is null or invalid', () => {
      expect(getSessionTimingState(null, end)).toBe('upcoming');
      expect(getSessionTimingState('invalid', end)).toBe('upcoming');
    });
  });
});
