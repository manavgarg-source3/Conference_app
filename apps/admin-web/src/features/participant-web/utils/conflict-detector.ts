import type {
  ParticipantScheduleConflict,
  ParticipantSessionItem,
} from '../api/participant-schedule';

/**
 * Strictly overlapping intervals (endA === startB does NOT conflict).
 */
export function detectScheduleConflicts(
  sessions: ParticipantSessionItem[],
  bookmarkedIds: Set<string>,
): Map<string, ParticipantScheduleConflict> {
  const conflicts = new Map<string, ParticipantScheduleConflict>();

  const parsed = sessions
    .filter((s) => bookmarkedIds.has(s.id) && s.startTime && s.endTime)
    .map((s) => ({
      session: s,
      start: new Date(s.startTime!).getTime(),
      end: new Date(s.endTime!).getTime(),
    }))
    .filter((p) => !Number.isNaN(p.start) && !Number.isNaN(p.end) && p.start < p.end);

  for (let i = 0; i < parsed.length; i++) {
    const a = parsed[i]!;
    for (let j = i + 1; j < parsed.length; j++) {
      const b = parsed[j]!;
      if (a.start < b.end && b.start < a.end) {
        const entryA = conflicts.get(a.session.id) ?? {
          sessionId: a.session.id,
          conflictingSessionIds: [],
          conflictingTitles: [],
        };
        if (!entryA.conflictingSessionIds.includes(b.session.id)) {
          entryA.conflictingSessionIds.push(b.session.id);
          entryA.conflictingTitles.push(b.session.title);
        }
        conflicts.set(a.session.id, entryA);

        const entryB = conflicts.get(b.session.id) ?? {
          sessionId: b.session.id,
          conflictingSessionIds: [],
          conflictingTitles: [],
        };
        if (!entryB.conflictingSessionIds.includes(a.session.id)) {
          entryB.conflictingSessionIds.push(a.session.id);
          entryB.conflictingTitles.push(a.session.title);
        }
        conflicts.set(b.session.id, entryB);
      }
    }
  }

  return conflicts;
}
