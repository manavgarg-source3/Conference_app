import { detectScheduleConflicts } from '../../../src/features/schedule/utils/conflict-detector';
import type { SessionItem } from '../../../src/types/schedule';

describe('Schedule Conflict Detector', () => {
  const baseSession: Omit<SessionItem, 'id' | 'title' | 'startTime' | 'endTime'> = {
    sessionType: 'KEYNOTE',
    sessionDate: '2027-02-15',
    timezone: 'Asia/Kolkata',
    status: 'PUBLISHED',
    speakers: [],
  };

  const createSession = (
    id: string,
    title: string,
    start: string,
    end: string
  ): SessionItem => ({
    ...baseSession,
    id,
    title,
    startTime: start,
    endTime: end,
  });

  it('detects an overlap between two bookmarked sessions with overlapping intervals', () => {
    // Session 1: 09:00 - 10:30
    const s1 = createSession('s1', 'Keynote A', '2027-02-15T09:00:00.000Z', '2027-02-15T10:30:00.000Z');
    // Session 2: 10:00 - 11:30 (overlaps by 30 mins)
    const s2 = createSession('s2', 'Workshop B', '2027-02-15T10:00:00.000Z', '2027-02-15T11:30:00.000Z');

    const conflicts = detectScheduleConflicts([s1, s2], new Set(['s1', 's2']));

    expect(conflicts.has('s1')).toBe(true);
    expect(conflicts.has('s2')).toBe(true);

    const c1 = conflicts.get('s1')!;
    expect(c1.conflictingSessionIds).toEqual(['s2']);
    expect(c1.conflictingTitles).toEqual(['Workshop B']);

    const c2 = conflicts.get('s2')!;
    expect(c2.conflictingSessionIds).toEqual(['s1']);
    expect(c2.conflictingTitles).toEqual(['Keynote A']);
  });

  it('does NOT report conflict if sessions are contiguous (endA === startB)', () => {
    // Session 1: 09:00 - 10:00
    const s1 = createSession('s1', 'Session 1', '2027-02-15T09:00:00.000Z', '2027-02-15T10:00:00.000Z');
    // Session 2: 10:00 - 11:00 (starts exactly when s1 ends)
    const s2 = createSession('s2', 'Session 2', '2027-02-15T10:00:00.000Z', '2027-02-15T11:00:00.000Z');

    const conflicts = detectScheduleConflicts([s1, s2], new Set(['s1', 's2']));

    expect(conflicts.size).toBe(0);
  });

  it('does NOT report conflict if an overlapping session is NOT bookmarked', () => {
    // Session 1: 09:00 - 10:30 (bookmarked)
    const s1 = createSession('s1', 'Keynote A', '2027-02-15T09:00:00.000Z', '2027-02-15T10:30:00.000Z');
    // Session 2: 10:00 - 11:30 (NOT bookmarked)
    const s2 = createSession('s2', 'Workshop B', '2027-02-15T10:00:00.000Z', '2027-02-15T11:30:00.000Z');

    // Only s1 is bookmarked
    const conflicts = detectScheduleConflicts([s1, s2], new Set(['s1']));

    expect(conflicts.size).toBe(0);
  });

  it('handles triple overlap correctly', () => {
    // s1: 09:00 - 11:00
    const s1 = createSession('s1', 'Session 1', '2027-02-15T09:00:00.000Z', '2027-02-15T11:00:00.000Z');
    // s2: 09:30 - 10:30
    const s2 = createSession('s2', 'Session 2', '2027-02-15T09:30:00.000Z', '2027-02-15T10:30:00.000Z');
    // s3: 10:15 - 11:30
    const s3 = createSession('s3', 'Session 3', '2027-02-15T10:15:00.000Z', '2027-02-15T11:30:00.000Z');

    const conflicts = detectScheduleConflicts([s1, s2, s3], new Set(['s1', 's2', 's3']));

    // s1 overlaps with s2 and s3
    expect(conflicts.get('s1')!.conflictingSessionIds).toContain('s2');
    expect(conflicts.get('s1')!.conflictingSessionIds).toContain('s3');

    // s2 overlaps with s1 and s3 (10:15 - 10:30)
    expect(conflicts.get('s2')!.conflictingSessionIds).toContain('s1');
    expect(conflicts.get('s2')!.conflictingSessionIds).toContain('s3');

    // s3 overlaps with s1 and s2
    expect(conflicts.get('s3')!.conflictingSessionIds).toContain('s1');
    expect(conflicts.get('s3')!.conflictingSessionIds).toContain('s2');
  });

  it('ignores sessions with null or invalid timestamps', () => {
    const s1 = createSession('s1', 'Session 1', '2027-02-15T09:00:00.000Z', '2027-02-15T10:00:00.000Z');
    const s2: SessionItem = {
      ...baseSession,
      id: 's2',
      title: 'Session 2',
      startTime: null,
      endTime: null,
    };

    const conflicts = detectScheduleConflicts([s1, s2], new Set(['s1', 's2']));
    expect(conflicts.size).toBe(0);
  });
});
