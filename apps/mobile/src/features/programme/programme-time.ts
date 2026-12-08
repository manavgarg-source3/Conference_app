function zonedParts(instant: Date, timeZone: string): Record<string, number> {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timeZone || 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  return Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]));
}

function sameLocalMinute(
  parts: Record<string, number>,
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number
): boolean {
  return (
    parts.year === year &&
    parts.month === month &&
    parts.day === day &&
    parts.hour === hour &&
    parts.minute === minute
  );
}

/**
 * Converts a local `YYYY-MM-DDTHH:mm` string interpreted in the conference's
 * IANA timezone into a canonical UTC ISO-8601 string with DST handling.
 */
export function localDateTimeToIso(value: string, timeZone: string = 'UTC'): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) {
    throw new Error('Enter a valid local date and time.');
  }
  const [, y, mo, d, h, mi] = match;
  const [year, month, day, hour, minute] = [y, mo, d, h, mi].map(Number);
  const targetUtc = Date.UTC(year, month - 1, day, hour, minute);
  const offsets = new Set<number>();

  for (let hours = -36; hours <= 36; hours += 3) {
    const sample = new Date(targetUtc + hours * 60 * 60 * 1000);
    const p = zonedParts(sample, timeZone);
    const representedUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    offsets.add(representedUtc - Math.floor(sample.getTime() / 1000) * 1000);
  }

  const matches = [...offsets]
    .map((offset) => new Date(targetUtc - offset))
    .filter((candidate) =>
      sameLocalMinute(zonedParts(candidate, timeZone), year, month, day, hour, minute)
    );
  const unique = [
    ...new Map(matches.map((candidate) => [candidate.getTime(), candidate])).values(),
  ];

  if (unique.length === 0) {
    throw new Error(
      `That local time does not exist in ${timeZone} due to a daylight-saving clock shift.`
    );
  }
  if (unique.length > 1) {
    throw new Error(
      `That local time occurs twice in ${timeZone}. Pick another time outside the clock shift.`
    );
  }

  return unique[0].toISOString();
}

export function isoToLocalDateTime(value: string | null | undefined, timeZone: string = 'UTC'): string {
  if (!value) return '';
  try {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const p = zonedParts(date, timeZone);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
  } catch {
    return '';
  }
}

export function extractLocalDatePart(value: string | null | undefined, timeZone: string = 'UTC'): string {
  const local = isoToLocalDateTime(value, timeZone);
  return local ? local.slice(0, 10) : '';
}

export function extractLocalTimePart(value: string | null | undefined, timeZone: string = 'UTC'): string {
  const local = isoToLocalDateTime(value, timeZone);
  return local ? local.slice(11, 16) : '';
}

export function formatProgrammeDate(dateStr: string | null | undefined, timeZone: string = 'UTC'): string {
  if (!dateStr) return 'Unscheduled Date';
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

export function formatProgrammeTime(isoStr: string | null | undefined, timeZone: string = 'UTC'): string {
  if (!isoStr) return '--:--';
  try {
    const date = new Date(isoStr);
    if (Number.isNaN(date.getTime())) return '--:--';
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: timeZone || 'UTC',
    }).format(date);
  } catch {
    return '--:--';
  }
}

export function formatProgrammeTimeRange(
  startIso: string | null | undefined,
  endIso: string | null | undefined,
  timeZone: string = 'UTC'
): string {
  if (!startIso && !endIso) return 'Time TBA';
  const start = formatProgrammeTime(startIso, timeZone);
  if (!endIso) return start;
  const end = formatProgrammeTime(endIso, timeZone);
  return `${start} – ${end}`;
}

export function formatProgrammeDateTime(isoStr: string | null | undefined, timeZone: string = 'UTC'): string {
  if (!isoStr) return '—';
  try {
    const date = new Date(isoStr);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: timeZone || 'UTC',
    }).format(date);
  } catch {
    return isoStr;
  }
}
