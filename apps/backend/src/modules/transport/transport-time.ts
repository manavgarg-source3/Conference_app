export function conferenceDayRange(date: string, timezone: string) {
  const [year, month, day] = date.split('-').map(Number);
  const startLocalAsUtc = Date.UTC(year!, month! - 1, day!);
  const midnightInZone = (target: number) => {
    let candidate = target;
    const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
    for (let i = 0; i < 4; i += 1) {
      const parts = Object.fromEntries(formatter.formatToParts(new Date(candidate)).map(({ type, value }) => [type, Number(value)]));
      const representedAsUtc = Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!, parts.second!);
      candidate += target - representedAsUtc;
    }
    return new Date(candidate);
  };
  return { gte: midnightInZone(startLocalAsUtc), lt: midnightInZone(startLocalAsUtc + 86_400_000) };
}
