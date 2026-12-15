export interface DayTabLabel {
  dayNumber: number;
  dayLabel: string;
  weekday: string;
  dateLabel: string;
  isoDate: string;
}

export type SessionTimingState = 'upcoming' | 'in_progress' | 'completed';

export function formatSessionTime(
  isoString: string | null | undefined,
  timeZone: string = 'UTC',
): string {
  if (!isoString) return '--:--';
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '--:--';
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: timeZone || 'UTC',
    }).format(date);
  } catch {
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

export function formatSessionTimeRange(
  startIso: string | null | undefined,
  endIso: string | null | undefined,
  timeZone: string = 'UTC',
): string {
  const startStr = formatSessionTime(startIso, timeZone);
  if (!endIso) return startStr;
  const endStr = formatSessionTime(endIso, timeZone);
  return `${startStr} – ${endStr}`;
}

export function formatDurationLabel(
  startIso: string | null | undefined,
  endIso: string | null | undefined,
): string | null {
  if (!startIso || !endIso) return null;
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return null;
  const totalMinutes = Math.round((end - start) / 60_000);
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

export function formatConferenceDate(
  dateStr: string,
  timeZone: string = 'UTC',
): string {
  try {
    const date = dateStr.includes('T') ? new Date(dateStr) : new Date(`${dateStr}T12:00:00Z`);
    if (Number.isNaN(date.getTime())) return dateStr;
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

export function buildDayTabLabels(
  dates: string[],
  timeZone: string = 'UTC',
): DayTabLabel[] {
  return dates.map((isoDate, index) => {
    let weekday = 'Day';
    let dateLabel = isoDate;
    try {
      const date = new Date(`${isoDate}T12:00:00Z`);
      if (!Number.isNaN(date.getTime())) {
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

export function getSessionTimingState(
  startIso: string | null | undefined,
  endIso: string | null | undefined,
  now: Date = new Date(),
): SessionTimingState {
  if (!startIso) return 'upcoming';
  const startTime = new Date(startIso).getTime();
  if (Number.isNaN(startTime)) return 'upcoming';

  const currentTime = now.getTime();
  if (currentTime < startTime) return 'upcoming';

  if (endIso) {
    const endTime = new Date(endIso).getTime();
    if (!Number.isNaN(endTime) && currentTime > endTime) return 'completed';
  }
  return 'in_progress';
}
