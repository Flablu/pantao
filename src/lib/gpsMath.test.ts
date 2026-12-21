import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRetentionFilter,
  calculateBearingDegrees,
  checkGeofenceTransition,
  computeTripStats,
  degreesToCompass,
  detectMovementState,
  escapeCsvCell,
  formatDistance,
  formatDuration,
  formatHistoryCsv,
  formatHistoryJson,
  formatSpeedKmh,
  generateInviteCode,
  getProfileConfig,
  haversineDistanceMeters,
  isAccuratePosition,
  isPlausibleJump,
  isPointStale,
  isValidCoordinate,
  shouldTransmitUpdate,
} from './gpsMath';
import type { LocationFix } from '../types/pantau';

test('haversineDistanceMeters computes Jakarta Monas to Bundaran HI accurately (~2.2km)', () => {
  const dist = haversineDistanceMeters(-6.175392, 106.827153, -6.194985, 106.823047);
  assert.ok(dist > 2100 && dist < 2400, `Expected ~2225m, got ${dist}`);
});

test('haversineDistanceMeters returns 0 for identical coordinates', () => {
  assert.equal(haversineDistanceMeters(-6.2, 106.8, -6.2, 106.8), 0);
});

test('calculateBearingDegrees computes cardinal directions', () => {
  const north = calculateBearingDegrees(-6.2, 106.8, -6.1, 106.8);
  assert.ok(north < 1 || north > 359, `Expected ~0 deg, got ${north}`);
  const east = calculateBearingDegrees(0, 0, 0, 1);
  assert.ok(Math.abs(east - 90) < 1, `Expected ~90 deg, got ${east}`);
  assert.equal(degreesToCompass(0), 'U');
  assert.equal(degreesToCompass(90), 'T');
  assert.equal(degreesToCompass(180), 'S');
  assert.equal(degreesToCompass(270), 'B');
  assert.equal(degreesToCompass(null), '--');
});

test('isValidCoordinate rejects out-of-range coordinates', () => {
  assert.equal(isValidCoordinate(-6.2, 106.8), true);
  assert.equal(isValidCoordinate(95, 106.8), false);
  assert.equal(isValidCoordinate(-6.2, 181), false);
  assert.equal(isValidCoordinate(Number.NaN, 106.8), false);
});

test('isAccuratePosition enforces profile accuracy limit', () => {
  assert.equal(isAccuratePosition(12, getProfileConfig('HIGH_ACCURACY').maxAcceptableAccuracyMeters), true);
  assert.equal(isAccuratePosition(120, getProfileConfig('HIGH_ACCURACY').maxAcceptableAccuracyMeters), false);
  assert.equal(isAccuratePosition(120, getProfileConfig('BALANCED').maxAcceptableAccuracyMeters), true);
});

test('isPlausibleJump rejects bogus teleport spikes', () => {
  const prev = { lat: -6.2, lng: 106.8, timestamp: 10000 };
  const bogus = { lat: -6.5, lng: 107.1, timestamp: 11000 }; // ~47km in 1s
  const normal = { lat: -6.2001, lng: 106.8001, timestamp: 15000 }; // ~15m in 5s
  assert.equal(isPlausibleJump(prev, bogus, 90), false);
  assert.equal(isPlausibleJump(prev, normal, 90), true);
  assert.equal(isPlausibleJump(prev, normal, 90), true);
  assert.equal(isPlausibleJump(normal, prev, 90), false); // negative dt
});

test('detectMovementState differentiates moving and stationary', () => {
  assert.equal(detectMovementState(0.1, 2), 'STATIONARY');
  assert.equal(detectMovementState(1.8, 1), 'MOVING');
  assert.equal(detectMovementState(0.2, 15), 'MOVING');
});

test('isPointStale flags coordinates older than threshold', () => {
  const now = 100000;
  assert.equal(isPointStale(now - 30000, now, 60000), false);
  assert.equal(isPointStale(now - 61000, now, 60000), true);
});

test('checkGeofenceTransition emits ENTER and EXIT properly', () => {
  const zone = { lat: -6.2, lng: 106.8, radiusMeters: 100, enabled: true };
  const inside = { lat: -6.2001, lng: 106.8001 };
  const outside = { lat: -6.21, lng: 106.81 };

  assert.deepEqual(checkGeofenceTransition(zone, undefined, inside), { isInside: true, transition: null });
  assert.deepEqual(checkGeofenceTransition(zone, false, inside), { isInside: true, transition: 'ENTER' });
  assert.deepEqual(checkGeofenceTransition(zone, true, outside), { isInside: false, transition: 'EXIT' });
  assert.deepEqual(checkGeofenceTransition({ ...zone, enabled: false }, false, inside), {
    isInside: true,
    transition: null,
  });
});

test('computeTripStats calculates distance, duration, and speed accurately', () => {
  const baseTs = 1700000000000;
  const points: LocationFix[] = [
    {
      id: '1',
      lat: -6.2,
      lng: 106.8,
      accuracy: 10,
      altitude: 15,
      speed: 0,
      heading: 0,
      timestamp: baseTs,
      battery: 80,
      isCharging: false,
      provider: 'GPS',
      movementState: 'STATIONARY',
    },
    {
      id: '2',
      lat: -6.201,
      lng: 106.8,
      accuracy: 10,
      altitude: 16,
      speed: 5.5,
      heading: 180,
      timestamp: baseTs + 20000,
      battery: 79,
      isCharging: false,
      provider: 'GPS',
      movementState: 'MOVING',
    },
  ];
  const stats = computeTripStats(points);
  assert.ok(stats.totalDistanceMeters > 100 && stats.totalDistanceMeters < 120);
  assert.equal(stats.durationMs, 20000);
  assert.equal(stats.maxSpeedMps, 5.5);
  assert.equal(stats.pointCount, 2);
});

test('shouldTransmitUpdate deduplicates stationary spam and sends significant moves', () => {
  const last = { lat: -6.2, lng: 106.8, timestamp: 100000 };
  const sameStationarySoon = { lat: -6.2, lng: 106.8, timestamp: 105000, movementState: 'STATIONARY' as const };
  const significantMove = { lat: -6.2005, lng: 106.8, timestamp: 105000, movementState: 'MOVING' as const };
  const duplicateTs = { lat: -6.201, lng: 106.8, timestamp: 100000, movementState: 'MOVING' as const };

  assert.equal(shouldTransmitUpdate(null, sameStationarySoon, 10, 'BALANCED'), true);
  assert.equal(shouldTransmitUpdate(last, duplicateTs, 10, 'BALANCED'), false);
  assert.equal(shouldTransmitUpdate(last, sameStationarySoon, 10, 'BALANCED'), false);
  assert.equal(shouldTransmitUpdate(last, significantMove, 10, 'BALANCED'), true);
});

test('generateInviteCode produces valid Firestore rule pattern', () => {
  const code = generateInviteCode();
  assert.match(code, /^PNT-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
});

test('formatters and CSV/JSON export produce valid escaped outputs', () => {
  assert.equal(formatDuration(3661000), '01:01:01');
  assert.equal(formatDistance(450), '450 m');
  assert.equal(formatDistance(1550), '1.55 km');
  assert.equal(formatSpeedKmh(10), '36.0');
  assert.equal(escapeCsvCell('Jakarta, ID'), '"Jakarta, ID"');

  const sample: LocationFix[] = [
    {
      id: 'p1',
      lat: -6.2,
      lng: 106.8,
      accuracy: 8.5,
      altitude: 12,
      speed: 2.5,
      heading: 90,
      timestamp: 1700000000000,
      battery: 75,
      isCharging: false,
      provider: 'GPS',
      movementState: 'MOVING',
    },
  ];
  const csv = formatHistoryCsv(sample);
  assert.ok(csv.startsWith('timestamp_iso,latitude,longitude'));
  assert.ok(csv.includes('-6.200000,106.800000'));
  const parsed = JSON.parse(formatHistoryJson(sample));
  assert.equal(parsed.app, 'Pantau');
  assert.equal(parsed.count, 1);

  const retained = applyRetentionFilter(sample, 7, 1700000000000 + 8 * 86400 * 1000);
  assert.equal(retained.length, 0);
});
