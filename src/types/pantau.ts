export type TrackingState = 'ACTIVE' | 'PAUSED' | 'OFFLINE';

export type TrackingProfile = 'HIGH_ACCURACY' | 'BALANCED' | 'BATTERY_SAVER';

export type TransmissionStatus = 'IDLE' | 'SENDING' | 'TRANSMITTED' | 'FAILED' | 'WAITING';

export type MovementState = 'MOVING' | 'STATIONARY' | 'UNKNOWN';

export type AppLanguage = 'id' | 'en';

export type AppTheme = 'light' | 'dark';

export type AppScreen = 'dashboard' | 'map' | 'history' | 'recipients' | 'settings';

export type TransmissionIntervalSeconds = 5 | 10 | 30 | 60 | 300;

export interface LocationFix {
  id: string;
  lat: number;
  lng: number;
  accuracy: number;
  altitude: number | null;
  speed: number; // m/s
  heading: number | null; // degrees 0-360
  timestamp: number; // epoch ms
  battery: number | null; // 0-100
  isCharging: boolean | null;
  provider: string;
  movementState: MovementState;
  synced?: boolean;
}

export interface GeofenceZone {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  enabled: boolean;
  notifyEnter: boolean;
  notifyExit: boolean;
  isInside?: boolean;
  createdAt: number;
}

export interface AppNotification {
  id: string;
  type:
    | 'GEOFENCE_ENTER'
    | 'GEOFENCE_EXIT'
    | 'TRACKING_STARTED'
    | 'TRACKING_PAUSED'
    | 'TRACKING_STOPPED'
    | 'TRANSMITTED'
    | 'NETWORK_LOST'
    | 'NETWORK_RESTORED'
    | 'GPS_ERROR'
    | 'LOW_BATTERY'
    | 'SESSION_EXPIRED'
    | 'INVITE';
  title: string;
  message: string;
  timestamp: number;
  read: boolean;
}

export interface NotificationPrefs {
  geofence: boolean;
  tracking: boolean;
  transmission: boolean;
  network: boolean;
  gps: boolean;
  battery: boolean;
  sharing: boolean;
}

export interface LocationGrantRecord {
  deviceId: string;
  ownerId: string;
  recipientUid: string;
  recipientEmail: string;
  recipientName?: string;
  label?: string;
  enabled: boolean;
  status: 'ACTIVE' | 'REVOKED';
  expiresAt: number; // 0 = no expiry
  inviteCode?: string;
}

export interface InvitationRecord {
  code: string;
  ownerId: string;
  ownerDisplayName: string;
  deviceId: string;
  deviceName: string;
  invitedEmail: string;
  label?: string;
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED';
  recipientUid?: string;
  expiresAt: number;
}

export interface SharedDeviceRecord {
  deviceId: string;
  ownerId: string;
  ownerDisplayName: string;
  deviceName: string;
  inviteCode: string;
  expiresAt: number;
  status?: TrackingState;
  hasFix?: boolean;
  lat?: number;
  lng?: number;
  accuracy?: number;
  altitude?: number;
  speed?: number;
  heading?: number;
  battery?: number;
  isCharging?: boolean;
  movementState?: MovementState;
  isOnline?: boolean;
  lastUpdateAt?: number;
  accessError?: string;
}

export interface ProfileConfig {
  id: TrackingProfile;
  enableHighAccuracy: boolean;
  maximumAgeMs: number;
  timeoutMs: number;
  maxAcceptableAccuracyMeters: number;
  minDistanceMeters: number;
  maxPlausibleSpeedMps: number;
  intervalMultiplier: number;
}

export interface TripStats {
  totalDistanceMeters: number;
  durationMs: number;
  movingDurationMs: number;
  stationaryDurationMs: number;
  averageSpeedMps: number;
  maxSpeedMps: number;
  pointCount: number;
}

export interface PermissionConsentState {
  consentAccepted: boolean;
  locationPermission: 'granted' | 'denied' | 'prompt' | 'unknown';
  notificationPermission: 'granted' | 'denied' | 'default' | 'unsupported';
  onboardingCompleted: boolean;
}
