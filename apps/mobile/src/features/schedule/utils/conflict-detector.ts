import type { SessionItem, ScheduleConflict } from '../../../types/schedule';

/**
 * Detect schedule conflicts between bookmarked sessions.
 * Two sessions conflict if and only if:
 *   sessionA.startTime < sessionB.endTime AND sessionB.startTime < sessionA.endTime
 * (strictly overlapping intervals; contiguous sessions where endA === startB do NOT conflict).
 *
 * @param sessions All sessions in the conference or current view
 * @param bookmarkedIds Set of session IDs that are currently bookmarked
 * @returns Map of sessionId -> ScheduleConflict details for every bookmarked session with an overlap
 */
export function detectScheduleConflicts(
  sessions: SessionItem[],
  bookmarkedIds: Set<string>
): Map<string, ScheduleConflict> {
  const conflicts = new Map<string, ScheduleConflict>();

  // Filter down to valid bookmarked sessions with start and end times
  const activeBookmarkedSessions = sessions.filter(
    (s) => bookmarkedIds.has(s.id) && s.startTime && s.endTime
  );

  const parsedSessions = activeBookmarkedSessions
    .map((s) => ({
      session: s,
      start: new Date(s.startTime!).getTime(),
      end: new Date(s.endTime!).getTime(),
    }))
    .filter((p) => !isNaN(p.start) && !isNaN(p.end) && p.start < p.end);

  for (let i = 0; i < parsedSessions.length; i++) {
    const a = parsedSessions[i];

    for (let j = i + 1; j < parsedSessions.length; j++) {
      const b = parsedSessions[j];

      // Overlap condition: startA < endB && startB < endA
      if (a.start < b.end && b.start < a.end) {
        // Record conflict for A
        const existingA = conflicts.get(a.session.id) || {
          sessionId: a.session.id,
          conflictingSessionIds: [],
          conflictingTitles: [],
        };
        if (!existingA.conflictingSessionIds.includes(b.session.id)) {
          existingA.conflictingSessionIds.push(b.session.id);
          existingA.conflictingTitles.push(b.session.title);
        }
        conflicts.set(a.session.id, existingA);

        // Record conflict for B
        const existingB = conflicts.get(b.session.id) || {
          sessionId: b.session.id,
          conflictingSessionIds: [],
          conflictingTitles: [],
        };
        if (!existingB.conflictingSessionIds.includes(a.session.id)) {
          existingB.conflictingSessionIds.push(a.session.id);
          existingB.conflictingTitles.push(a.session.title);
        }
        conflicts.set(b.session.id, existingB);
      }
    }
  }

  return conflicts;
}
