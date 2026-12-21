import type {
  AppLanguage,
  AppNotification,
  AppTheme,
  GeofenceZone,
  LocationFix,
  NotificationPrefs,
  PermissionConsentState,
  TrackingProfile,
  TransmissionIntervalSeconds,
} from '../types/pantau';

const KEYS = {
  HISTORY: 'pantau_history_v1',
  QUEUE: 'pantau_pending_queue_v1',
  GEOFENCES: 'pantau_geofences_v1',
  SETTINGS: 'pantau_settings_v1',
  NOTIFICATIONS: 'pantau_notifications_v1',
  CONSENT: 'pantau_consent_v1',
  LAST_FIX: 'pantau_last_fix_v1',
};

export interface StoredSettings {
  deviceName: string;
  trackingProfile: TrackingProfile;
  intervalSeconds: TransmissionIntervalSeconds;
  retentionDays: number;
  language: AppLanguage;
  theme: AppTheme;
  autoFollow: boolean;
  notificationPrefs: NotificationPrefs;
}

export const DEFAULT_SETTINGS: StoredSettings = {
  deviceName: 'Perangkat Utama',
  trackingProfile: 'BALANCED',
  intervalSeconds: 10,
  retentionDays: 30,
  language: 'id',
  theme: 'light',
  autoFollow: true,
  notificationPrefs: {
    geofence: true,
    tracking: true,
    transmission: false,
    network: true,
    gps: true,
    battery: true,
    sharing: true,
  },
};

export const DEFAULT_CONSENT: PermissionConsentState = {
  consentAccepted: false,
  locationPermission: 'unknown',
  notificationPermission: 'default',
  onboardingCompleted: false,
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSettings(): StoredSettings {
  const saved = safeRead<Partial<StoredSettings>>(KEYS.SETTINGS, {});
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    notificationPrefs: {
      ...DEFAULT_SETTINGS.notificationPrefs,
      ...(saved.notificationPrefs || {}),
    },
  };
}

export function saveSettings(settings: StoredSettings): void {
  safeWrite(KEYS.SETTINGS, settings);
}

export function loadHistory(): LocationFix[] {
  return safeRead<LocationFix[]>(KEYS.HISTORY, []);
}

export function saveHistory(points: LocationFix[]): void {
  // Keep latest 2000 points locally to stay within localStorage budget
  safeWrite(KEYS.HISTORY, points.slice(-2000));
}

export function loadPendingQueue(): LocationFix[] {
  return safeRead<LocationFix[]>(KEYS.QUEUE, []);
}

export function savePendingQueue(queue: LocationFix[]): void {
  safeWrite(KEYS.QUEUE, queue.slice(-200));
}

export function loadGeofences(): GeofenceZone[] {
  return safeRead<GeofenceZone[]>(KEYS.GEOFENCES, []);
}

export function saveGeofences(zones: GeofenceZone[]): void {
  safeWrite(KEYS.GEOFENCES, zones);
}

export function loadNotifications(): AppNotification[] {
  return safeRead<AppNotification[]>(KEYS.NOTIFICATIONS, []);
}

export function saveNotifications(items: AppNotification[]): void {
  safeWrite(KEYS.NOTIFICATIONS, items.slice(0, 60));
}

export function loadConsent(): PermissionConsentState {
  return { ...DEFAULT_CONSENT, ...safeRead<Partial<PermissionConsentState>>(KEYS.CONSENT, {}) };
}

export function saveConsent(consent: PermissionConsentState): void {
  safeWrite(KEYS.CONSENT, consent);
}

export function loadLastFix(): LocationFix | null {
  return safeRead<LocationFix | null>(KEYS.LAST_FIX, null);
}

export function saveLastFix(fix: LocationFix | null): void {
  safeWrite(KEYS.LAST_FIX, fix);
}

export function clearAllLocalTrackingData(): void {
  localStorage.removeItem(KEYS.HISTORY);
  localStorage.removeItem(KEYS.QUEUE);
  localStorage.removeItem(KEYS.LAST_FIX);
  localStorage.removeItem(KEYS.NOTIFICATIONS);
}
