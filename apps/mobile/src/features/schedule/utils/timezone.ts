/**
 * Timezone and date formatting utilities for Participant Mobile Schedule.
 * Always formats conference and session times in the conference's designated IANA timezone.
 */

export interface DayTabLabel {
  dayNumber: number;
  dayLabel: string; // e.g. 'Day 1'
  weekday: string;  // e.g. 'Mon'
  dateLabel: string; // e.g. 'Feb 15'
  isoDate: string;  // '2027-02-15'
}

export type SessionTimingState = 'upcoming' | 'in_progress' | 'completed';

/**
 * Format an ISO timestamp to local time in the specified IANA timezone (e.g. '9:30 AM')
 */
export function formatSessionTime(
  isoString: string | null | undefined,
  timeZone: string = 'UTC'
): string {
  if (!isoString) return '--:--';
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '--:--';

    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: timeZone || 'UTC',
    }).format(date);
  } catch {
    // If timezone string is invalid, fallback to UTC
    try {
      return new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
        timeZone: 'UTC',
      }).format(new Date(isoString));
    } catch {
      return '--:--';
    }
  }
}

/**
 * Format a start and end ISO timestamp into a readable range (e.g. '09:00 AM – 10:30 AM')
 */
export function formatSessionTimeRange(
  startIso: string | null | undefined,
  endIso: string | null | undefined,
  timeZone: string = 'UTC'
): string {
  const startStr = formatSessionTime(startIso, timeZone);
  if (!endIso) return startStr;
  const endStr = formatSessionTime(endIso, timeZone);
  return `${startStr} – ${endStr}`;
}

/**
 * Format a date string (YYYY-MM-DD or ISO) into a human readable long date
 * (e.g. 'Monday, Feb 15, 2027')
 */
export function formatConferenceDate(
  dateStr: string,
  timeZone: string = 'UTC'
): string {
  try {
    // Ensure dateStr is treated properly
    const date = dateStr.includes('T') ? new Date(dateStr) : new Date(`${dateStr}T12:00:00Z`);
    if (isNaN(date.getTime())) return dateStr;

    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: timeZone || 'UTC',
    }).format(date);
  } catch {
    return dateStr;
  }
}

/**
 * Format day tab labels from a list of sorted YYYY-MM-DD dates
 */
export function buildDayTabLabels(
  dates: string[],
  timeZone: string = 'UTC'
): DayTabLabel[] {
  return dates.map((isoDate, index) => {
    let weekday = 'Day';
    let dateLabel = isoDate;
    try {
      const date = new Date(`${isoDate}T12:00:00Z`);
      if (!isNaN(date.getTime())) {
        weekday = new Intl.DateTimeFormat('en-US', {
          weekday: 'short',
          timeZone: timeZone || 'UTC',
        }).format(date);
        dateLabel = new Intl.DateTimeFormat('en-US', {
          month: 'short',
          day: 'numeric',
          timeZone: timeZone || 'UTC',
        }).format(date);
      }
    } catch {
      // fallback
    }

    return {
      dayNumber: index + 1,
      dayLabel: `Day ${index + 1}`,
      weekday,
      dateLabel,
      isoDate,
    };
  });
}

/**
 * Determine timing state relative to current wall-clock time
 */
export function getSessionTimingState(
  startIso: string | null | undefined,
  endIso: string | null | undefined,
  now: Date = new Date()
): SessionTimingState {
  if (!startIso) return 'upcoming';
  const startTime = new Date(startIso).getTime();
  if (isNaN(startTime)) return 'upcoming';

  const currentTime = now.getTime();
  if (currentTime < startTime) {
    return 'upcoming';
  }

  if (endIso) {
    const endTime = new Date(endIso).getTime();
    if (!isNaN(endTime) && currentTime > endTime) {
      return 'completed';
    }
  }

  return 'in_progress';
}
