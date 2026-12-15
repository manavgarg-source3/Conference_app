/**
 * Safe external URL and geographic coordinate helpers for the Participant Web App.
 * Rejects unsafe protocols (javascript:, data:, vbscript:) and never fabricates coordinates.
 */

export function sanitizeExternalHttpUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function isValidGeoCoordinate(
  latitude: number | string | null | undefined,
  longitude: number | string | null | undefined,
): boolean {
  if (latitude === null || latitude === undefined || longitude === null || longitude === undefined) {
    return false;
  }
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return false;
  }
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return false;
  }
  // Reject sentinel (0, 0) unconfigured coordinates
  if (lat === 0 && lng === 0) {
    return false;
  }
  return true;
}

export function buildSafeExternalMapUrl(
  latitude: number | string | null | undefined,
  longitude: number | string | null | undefined,
): string | null {
  if (!isValidGeoCoordinate(latitude, longitude)) {
    return null;
  }
  const lat = Number(latitude).toFixed(6);
  const lng = Number(longitude).toFixed(6);
  const url = new URL('https://www.openstreetmap.org/');
  url.searchParams.set('mlat', lat);
  url.searchParams.set('mlon', lng);
  url.hash = `map=17/${lat}/${lng}`;
  return url.toString();
}

export function formatMinuteOfDay(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) {
    return '--:--';
  }
  const normalized = Math.max(0, Math.min(1439, Math.floor(minutes)));
  const hours = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHour = hours % 12 === 0 ? 12 : hours % 12;
  const displayMinute = mins < 10 ? `0${mins}` : `${mins}`;
  return `${displayHour}:${displayMinute} ${period}`;
}
