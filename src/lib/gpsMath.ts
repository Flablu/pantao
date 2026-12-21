import type {
  GeofenceZone,
  LocationFix,
  MovementState,
  ProfileConfig,
  TrackingProfile,
  TripStats,
} from '../types/pantau';

const EARTH_RADIUS_METERS = 6371000;

export function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function toDegrees(rad: number): number {
  return (rad * 180) / Math.PI;
}

/**
 * Great-circle Haversine distance in meters between two WGS84 coordinates.
 */
export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  if (!Number.isFinite(lat1) || !Number.isFinite(lng1) || !Number.isFinite(lat2) || !Number.isFinite(lng2)) {
    return 0;
  }
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

/**
 * Forward azimuth bearing in degrees (0-360) from point 1 to point 2.
 */
export function calculateBearingDegrees(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const y = Math.sin(toRadians(lng2 - lng1)) * Math.cos(toRadians(lat2));
  const x =
    Math.cos(toRadians(lat1)) * Math.sin(toRadians(lat2)) -
    Math.sin(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.cos(toRadians(lng2 - lng1));
  const brng = toDegrees(Math.atan2(y, x));
  return (brng + 360) % 360;
}

export function degreesToCompass(deg: number | null | undefined): string {
  if (deg === null || deg === undefined || !Number.isFinite(deg)) {
    return '--';
  }
  const dirs = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'];
  const normalized = ((deg % 360) + 360) % 360;
  const idx = Math.round(normalized / 45) % 8;
  return dirs[idx];
}

export function degreesToCompassEn(deg: number | null | undefined): string {
  if (deg === null || deg === undefined || !Number.isFinite(deg)) {
    return '--';
  }
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const normalized = ((deg % 360) + 360) % 360;
  const idx = Math.round(normalized / 45) % 8;
  return dirs[idx];
}

export function getProfileConfig(profile: TrackingProfile): ProfileConfig {
  switch (profile) {
    case 'HIGH_ACCURACY':
      return {
        id: 'HIGH_ACCURACY',
        enableHighAccuracy: true,
        maximumAgeMs: 0,
        timeoutMs: 15000,
        maxAcceptableAccuracyMeters: 50,
        minDistanceMeters: 3,
        maxPlausibleSpeedMps: 85,
        intervalMultiplier: 1,
      };
    case 'BATTERY_SAVER':
      return {
        id: 'BATTERY_SAVER',
        enableHighAccuracy: false,
        maximumAgeMs: 30000,
        timeoutMs: 25000,
        maxAcceptableAccuracyMeters: 300,
        minDistanceMeters: 25,
        maxPlausibleSpeedMps: 100,
        intervalMultiplier: 2,
      };
    case 'BALANCED':
    default:
      return {
        id: 'BALANCED',
        enableHighAccuracy: true,
        maximumAgeMs: 5000,
        timeoutMs: 20000,
        maxAcceptableAccuracyMeters: 150,
        minDistanceMeters: 8,
        maxPlausibleSpeedMps: 90,
        intervalMultiplier: 1,
      };
  }
}

export function isValidCoordinate(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function isAccuratePosition(accuracyMeters: number, maxAcceptableMeters: number): boolean {
  return Number.isFinite(accuracyMeters) && accuracyMeters >= 0 && accuracyMeters <= maxAcceptableMeters;
}

/**
 * Rejects impossible GPS teleports / multipath jumps.
 */
export function isPlausibleJump(
  prev: Pick<LocationFix, 'lat' | 'lng' | 'timestamp'>,
  next: Pick<LocationFix, 'lat' | 'lng' | 'timestamp'>,
  maxSpeedMps = 90
): boolean {
  const dtSeconds = (next.timestamp - prev.timestamp) / 1000;
  if (dtSeconds <= 0) {
    return false;
  }
  const dist = haversineDistanceMeters(prev.lat, prev.lng, next.lat, next.lng);
  if (dist < 15) {
    return true;
  }
  const impliedSpeed = dist / dtSeconds;
  return impliedSpeed <= maxSpeedMps;
}

export function detectMovementState(speedMps: number, distanceDeltaMeters: number): MovementState {
  if (!Number.isFinite(speedMps) || !Number.isFinite(distanceDeltaMeters)) {
    return 'UNKNOWN';
  }
  if (speedMps >= 0.7 || distanceDeltaMeters >= 10) {
    return 'MOVING';
  }
  return 'STATIONARY';
}

export function isPointStale(timestampMs: number, nowMs: number, staleThresholdMs = 60000): boolean {
  if (!timestampMs || !Number.isFinite(timestampMs)) {
    return true;
  }
  return nowMs - timestampMs > staleThresholdMs;
}

export function checkGeofenceTransition(
  zone: Pick<GeofenceZone, 'lat' | 'lng' | 'radiusMeters' | 'enabled'>,
  wasInside: boolean | undefined,
  point: Pick<LocationFix, 'lat' | 'lng'>
): { isInside: boolean; transition: 'ENTER' | 'EXIT' | null } {
  const distance = haversineDistanceMeters(zone.lat, zone.lng, point.lat, point.lng);
  const isInside = distance <= zone.radiusMeters;
  if (!zone.enabled || wasInside === undefined) {
    return { isInside, transition: null };
  }
  if (!wasInside && isInside) {
    return { isInside, transition: 'ENTER' };
  }
  if (wasInside && !isInside) {
    return { isInside, transition: 'EXIT' };
  }
  return { isInside, transition: null };
}

export function computeTripStats(points: LocationFix[]): TripStats {
  if (points.length === 0) {
    return {
      totalDistanceMeters: 0,
      durationMs: 0,
      movingDurationMs: 0,
      stationaryDurationMs: 0,
      averageSpeedMps: 0,
      maxSpeedMps: 0,
      pointCount: 0,
    };
  }

  const sorted = [...points].sort((a, b) => a.timestamp - b.timestamp);
  let totalDistanceMeters = 0;
  let movingDurationMs = 0;
  let stationaryDurationMs = 0;
  let maxSpeedMps = sorted[0].speed || 0;

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    const dt = Math.max(0, curr.timestamp - prev.timestamp);
    const d = haversineDistanceMeters(prev.lat, prev.lng, curr.lat, curr.lng);
    // Avoid adding giant jumps or GPS jitter when stationary
    if (dt > 0 && d / (dt / 1000) <= 95) {
      if (d >= 3) {
        totalDistanceMeters += d;
      }
      if (curr.movementState === 'MOVING' || d >= 8) {
        movingDurationMs += dt;
      } else {
        stationaryDurationMs += dt;
      }
    }
    if ((curr.speed || 0) > maxSpeedMps) {
      maxSpeedMps = curr.speed || 0;
    }
  }

  const durationMs = Math.max(0, sorted[sorted.length - 1].timestamp - sorted[0].timestamp);
  const averageSpeedMps = durationMs > 0 ? totalDistanceMeters / (durationMs / 1000) : 0;

  return {
    totalDistanceMeters,
    durationMs,
    movingDurationMs,
    stationaryDurationMs,
    averageSpeedMps,
    maxSpeedMps,
    pointCount: sorted.length,
  };
}

/**
 * Decides whether a new GPS fix should be transmitted remotely,
 * deduplicating redundant stationary writes and honoring the configured interval.
 */
export function shouldTransmitUpdate(
  lastSent: Pick<LocationFix, 'lat' | 'lng' | 'timestamp'> | null,
  current: Pick<LocationFix, 'lat' | 'lng' | 'timestamp' | 'movementState'>,
  intervalSeconds: number,
  profile: TrackingProfile
): boolean {
  if (!lastSent) {
    return true;
  }
  const elapsedMs = current.timestamp - lastSent.timestamp;
  if (elapsedMs <= 0) {
    return false;
  }
  const cfg = getProfileConfig(profile);
  const distance = haversineDistanceMeters(lastSent.lat, lastSent.lng, current.lat, current.lng);
  const effectiveIntervalMs = intervalSeconds * 1000 * cfg.intervalMultiplier;

  // Always transmit on significant movement after at least 3 seconds
  if (distance >= Math.max(cfg.minDistanceMeters * 2, 20) && elapsedMs >= 3000) {
    return true;
  }
  // When stationary, throttle transmissions by 3x to conserve battery & quota
  if (current.movementState === 'STATIONARY' && distance < cfg.minDistanceMeters) {
    return elapsedMs >= Math.max(effectiveIntervalMs * 3, 60000);
  }
  return elapsedMs >= effectiveIntervalMs;
}

export function generateInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += alphabet[bytes[i] % alphabet.length];
    if (i === 3) code += '-';
  }
  return `PNT-${code}`;
}

export function formatCoord(val: number | null | undefined, digits = 6): string {
  if (val === null || val === undefined || !Number.isFinite(val)) {
    return '---.------';
  }
  return val.toFixed(digits);
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '00:00:00';
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '0 m';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

export function formatSpeedKmh(speedMps: number | null | undefined): string {
  if (speedMps === null || speedMps === undefined || !Number.isFinite(speedMps) || speedMps < 0) {
    return '0.0';
  }
  return (speedMps * 3.6).toFixed(1);
}

export function formatRelativeTime(timestampMs: number | null | undefined, lang: 'id' | 'en' = 'id'): string {
  if (!timestampMs) return lang === 'id' ? 'Belum ada' : 'Never';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 5) return lang === 'id' ? 'Baru saja' : 'Just now';
  if (diffSec < 60) return lang === 'id' ? `${diffSec} dtk lalu` : `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return lang === 'id' ? `${diffMin} mnt lalu` : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return lang === 'id' ? `${diffHr} jam lalu` : `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return lang === 'id' ? `${diffDay} hari lalu` : `${diffDay}d ago`;
}

export function applyRetentionFilter(points: LocationFix[], retentionDays: number, nowMs = Date.now()): LocationFix[] {
  if (retentionDays <= 0) return points;
  const cutoff = nowMs - retentionDays * 86400 * 1000;
  return points.filter((p) => p.timestamp >= cutoff);
}

export function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatHistoryCsv(points: LocationFix[]): string {
  const header = [
    'timestamp_iso',
    'latitude',
    'longitude',
    'accuracy_m',
    'altitude_m',
    'speed_kmh',
    'heading_deg',
    'battery_pct',
    'movement_state',
    'provider',
  ].join(',');

  const rows = points.map((p) =>
    [
      new Date(p.timestamp).toISOString(),
      p.lat.toFixed(6),
      p.lng.toFixed(6),
      p.accuracy.toFixed(1),
      p.altitude !== null ? p.altitude.toFixed(1) : '',
      (p.speed * 3.6).toFixed(2),
      p.heading !== null ? p.heading.toFixed(1) : '',
      p.battery !== null ? Math.round(p.battery) : '',
      p.movementState,
      p.provider,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [header, ...rows].join('\n');
}

export function formatHistoryJson(points: LocationFix[]): string {
  return JSON.stringify(
    {
      app: 'Pantau',
      exportedAt: new Date().toISOString(),
      count: points.length,
      points: points.map((p) => ({
        timestamp: new Date(p.timestamp).toISOString(),
        lat: p.lat,
        lng: p.lng,
        accuracyMeters: p.accuracy,
        altitudeMeters: p.altitude,
        speedMps: p.speed,
        speedKmh: Number((p.speed * 3.6).toFixed(2)),
        headingDeg: p.heading,
        batteryPercent: p.battery,
        movementState: p.movementState,
        provider: p.provider,
      })),
    },
    null,
    2
  );
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
