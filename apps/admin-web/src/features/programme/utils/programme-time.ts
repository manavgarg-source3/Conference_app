function zonedParts(instant: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(instant);
  return Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]));
}

function sameLocalMinute(parts: Record<string, number>, year: number, month: number, day: number, hour: number, minute: number) {
  return parts.year === year && parts.month === month && parts.day === day && parts.hour === hour && parts.minute === minute;
}

export function localDateTimeToIso(value: string, timeZone: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) throw new Error('Enter a valid local date and time.');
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
    .filter((candidate) => sameLocalMinute(zonedParts(candidate, timeZone), year, month, day, hour, minute));
  const unique = [...new Map(matches.map((candidate) => [candidate.getTime(), candidate])).values()];
  if (unique.length === 0) throw new Error(`That local time does not exist in ${timeZone} because of a daylight-saving clock change.`);
  if (unique.length > 1) throw new Error(`That local time occurs twice in ${timeZone}. Choose a time outside the daylight-saving change.`);
  return unique[0].toISOString();
}

export function isoToLocalDateTime(value: string | null, timeZone: string): string {
  if (!value) return '';
  const p = zonedParts(new Date(value), timeZone);
  const pad = (number: number) => String(number).padStart(2, '0');
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

export function formatTimeInTimeZone(value: string, timeZone: string): string {
  return new Intl.DateTimeFormat(undefined, { timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}
