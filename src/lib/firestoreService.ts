import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, isPermissionDeniedError, OperationType } from './firebase';
import { generateInviteCode } from './gpsMath';
import type {
  AppLanguage,
  AppTheme,
  GeofenceZone,
  InvitationRecord,
  LocationFix,
  LocationGrantRecord,
  SharedDeviceRecord,
  TrackingProfile,
  TrackingState,
  TransmissionIntervalSeconds,
} from '../types/pantau';

export function getOwnerDeviceId(uid: string): string {
  return `dev_${uid}`;
}

export async function ensureUserAndDevice(
  user: User,
  prefs: {
    trackingProfile: TrackingProfile;
    intervalSeconds: TransmissionIntervalSeconds;
    retentionDays: number;
    language: AppLanguage;
    theme: AppTheme;
    deviceName: string;
  }
): Promise<string> {
  const userPath = `users/${user.uid}`;
  const deviceId = getOwnerDeviceId(user.uid);
  const devicePath = `devices/${deviceId}`;
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Pengguna Pantau').slice(0, 80);
  const email = (user.email || '').slice(0, 160);

  try {
    const existingUser = await getDoc(doc(db, 'users', user.uid));
    if (!existingUser.exists()) {
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        displayName,
        email,
        photoURL: (user.photoURL || '').slice(0, 500),
        trackingProfile: prefs.trackingProfile,
        intervalSeconds: prefs.intervalSeconds,
        retentionDays: prefs.retentionDays,
        language: prefs.language,
        theme: prefs.theme,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName,
        photoURL: (user.photoURL || '').slice(0, 500),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  try {
    const existingDevice = await getDoc(doc(db, 'devices', deviceId));
    if (!existingDevice.exists()) {
      await setDoc(doc(db, 'devices', deviceId), {
        deviceId,
        ownerId: user.uid,
        ownerDisplayName: displayName,
        deviceName: prefs.deviceName.slice(0, 80) || 'Perangkat Utama',
        status: 'PAUSED',
        hasFix: false,
        isOnline: navigator.onLine,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, devicePath);
  }

  return deviceId;
}

export async function saveUserPreferences(
  uid: string,
  prefs: {
    trackingProfile: TrackingProfile;
    intervalSeconds: TransmissionIntervalSeconds;
    retentionDays: number;
    language: AppLanguage;
    theme: AppTheme;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      trackingProfile: prefs.trackingProfile,
      intervalSeconds: prefs.intervalSeconds,
      retentionDays: prefs.retentionDays,
      language: prefs.language,
      theme: prefs.theme,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function transmitLiveLocation(
  user: User,
  deviceName: string,
  status: TrackingState,
  fix: LocationFix | null
): Promise<void> {
  const deviceId = getOwnerDeviceId(user.uid);
  const path = `devices/${deviceId}`;
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Pengguna Pantau').slice(0, 80);

  const payload: Record<string, unknown> = {
    ownerDisplayName: displayName,
    deviceName: (deviceName || 'Perangkat Utama').slice(0, 80),
    status,
    isOnline: navigator.onLine,
    hasFix: Boolean(fix),
    updatedAt: serverTimestamp(),
  };

  if (fix) {
    payload.lat = fix.lat;
    payload.lng = fix.lng;
    payload.accuracy = Math.min(Math.max(fix.accuracy, 0), 100000);
    payload.speed = Math.min(Math.max(fix.speed || 0, 0), 500);
    payload.movementState = fix.movementState;
    payload.provider = (fix.provider || 'GPS').slice(0, 32);
    payload.lastUpdateAt = fix.timestamp;
    if (fix.altitude !== null && Number.isFinite(fix.altitude)) {
      payload.altitude = Math.min(Math.max(fix.altitude, -500), 20000);
    }
    if (fix.heading !== null && Number.isFinite(fix.heading)) {
      payload.heading = ((fix.heading % 360) + 360) % 360;
    }
    if (fix.battery !== null && Number.isFinite(fix.battery)) {
      payload.battery = Math.min(Math.max(fix.battery, 0), 100);
    }
    if (fix.isCharging !== null) {
      payload.isCharging = fix.isCharging;
    }
  }

  try {
    const devRef = doc(db, 'devices', deviceId);
    const snap = await getDoc(devRef);
    if (!snap.exists()) {
      await setDoc(devRef, {
        ...payload,
        deviceId,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(devRef, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordHistoryPointRemote(user: User, fix: LocationFix): Promise<void> {
  const deviceId = getOwnerDeviceId(user.uid);
  const safePointId = `pt_${fix.timestamp}_${Math.random().toString(36).slice(2, 7)}`.replace(
    /[^a-zA-Z0-9_-]/g,
    ''
  );
  const path = `devices/${deviceId}/history/${safePointId}`;

  const payload: Record<string, unknown> = {
    ownerId: user.uid,
    deviceId,
    lat: fix.lat,
    lng: fix.lng,
    accuracy: Math.min(Math.max(fix.accuracy, 0), 100000),
    speed: Math.min(Math.max(fix.speed || 0, 0), 500),
    provider: (fix.provider || 'GPS').slice(0, 32),
    movementState: fix.movementState,
    recordedAt: fix.timestamp,
    createdAt: serverTimestamp(),
  };

  if (fix.altitude !== null && Number.isFinite(fix.altitude)) {
    payload.altitude = Math.min(Math.max(fix.altitude, -500), 20000);
  }
  if (fix.heading !== null && Number.isFinite(fix.heading)) {
    payload.heading = ((fix.heading % 360) + 360) % 360;
  }
  if (fix.battery !== null && Number.isFinite(fix.battery)) {
    payload.battery = Math.min(Math.max(fix.battery, 0), 100);
  }

  try {
    await setDoc(doc(db, 'devices', deviceId, 'history', safePointId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchRemoteHistory(uid: string, maxItems = 250): Promise<LocationFix[]> {
  const deviceId = getOwnerDeviceId(uid);
  const path = `devices/${deviceId}/history`;
  try {
    const q = query(
      collection(db, 'devices', deviceId, 'history'),
      where('ownerId', '==', uid),
      orderBy('recordedAt', 'desc'),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        lat: Number(data.lat),
        lng: Number(data.lng),
        accuracy: Number(data.accuracy || 0),
        altitude: data.altitude !== undefined ? Number(data.altitude) : null,
        speed: Number(data.speed || 0),
        heading: data.heading !== undefined ? Number(data.heading) : null,
        timestamp: Number(data.recordedAt),
        battery: data.battery !== undefined ? Number(data.battery) : null,
        isCharging: null,
        provider: String(data.provider || 'GPS'),
        movementState: (data.movementState as LocationFix['movementState']) || 'UNKNOWN',
        synced: true,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function clearRemoteHistory(uid: string): Promise<void> {
  const deviceId = getOwnerDeviceId(uid);
  const path = `devices/${deviceId}/history`;
  try {
    const q = query(
      collection(db, 'devices', deviceId, 'history'),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncGeofenceRemote(user: User, zone: GeofenceZone): Promise<void> {
  const deviceId = getOwnerDeviceId(user.uid);
  const safeId = zone.id.replace(/[^a-zA-Z0-9_-]/g, '');
  const path = `devices/${deviceId}/geofences/${safeId}`;
  try {
    const ref = doc(db, 'devices', deviceId, 'geofences', safeId);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        name: zone.name.slice(0, 60),
        lat: zone.lat,
        lng: zone.lng,
        radiusMeters: Math.min(Math.max(zone.radiusMeters, 25), 50000),
        enabled: zone.enabled,
        notifyEnter: zone.notifyEnter,
        notifyExit: zone.notifyExit,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: user.uid,
        deviceId,
        name: zone.name.slice(0, 60),
        lat: zone.lat,
        lng: zone.lng,
        radiusMeters: Math.min(Math.max(zone.radiusMeters, 25), 50000),
        enabled: zone.enabled,
        notifyEnter: zone.notifyEnter,
        notifyExit: zone.notifyExit,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteGeofenceRemote(user: User, zoneId: string): Promise<void> {
  const deviceId = getOwnerDeviceId(user.uid);
  const safeId = zoneId.replace(/[^a-zA-Z0-9_-]/g, '');
  const path = `devices/${deviceId}/geofences/${safeId}`;
  try {
    await deleteDoc(doc(db, 'devices', deviceId, 'geofences', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createInvitation(
  user: User,
  deviceName: string,
  invitedEmail: string,
  label: string,
  expiresInHours: number
): Promise<InvitationRecord> {
  const deviceId = getOwnerDeviceId(user.uid);
  const code = generateInviteCode();
  const expiresAt = expiresInHours > 0 ? Date.now() + expiresInHours * 3600 * 1000 : 0;
  const normalizedEmail = invitedEmail.trim().toLowerCase().slice(0, 160);
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Pengguna Pantau').slice(0, 80);

  const path = `invitations/${code}`;
  try {
    await setDoc(doc(db, 'invitations', code), {
      code,
      ownerId: user.uid,
      ownerDisplayName: displayName,
      deviceId,
      deviceName: (deviceName || 'Perangkat Utama').slice(0, 80),
      invitedEmail: normalizedEmail,
      label: label.trim().slice(0, 60),
      status: 'PENDING',
      expiresAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      code,
      ownerId: user.uid,
      ownerDisplayName: displayName,
      deviceId,
      deviceName: deviceName || 'Perangkat Utama',
      invitedEmail: normalizedEmail,
      label: label.trim().slice(0, 60),
      status: 'PENDING',
      expiresAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function revokeInvitation(code: string): Promise<void> {
  const path = `invitations/${code}`;
  try {
    await updateDoc(doc(db, 'invitations', code), {
      status: 'REVOKED',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function acceptInvitation(user: User, rawCode: string): Promise<SharedDeviceRecord> {
  const code = rawCode.trim().toUpperCase();
  const invRef = doc(db, 'invitations', code);
  const invSnap = await getDoc(invRef);
  if (!invSnap.exists()) {
    throw new Error('Kode undangan tidak ditemukan atau Anda tidak berhak mengaksesnya.');
  }
  const inv = invSnap.data();
  if (inv.status !== 'PENDING') {
    throw new Error('Undangan ini sudah digunakan atau telah dicabut.');
  }
  if (inv.expiresAt > 0 && inv.expiresAt < Date.now()) {
    throw new Error('Undangan ini sudah kedaluwarsa.');
  }
  if ((inv.invitedEmail || '').toLowerCase() !== (user.email || '').toLowerCase()) {
    throw new Error('Email akun Anda tidak cocok dengan penerima undangan ini.');
  }

  const deviceId = String(inv.deviceId);
  const ownerId = String(inv.ownerId);
  const batch = writeBatch(db);

  batch.update(invRef, {
    status: 'ACCEPTED',
    recipientUid: user.uid,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'devices', deviceId, 'grants', user.uid), {
    deviceId,
    ownerId,
    recipientUid: user.uid,
    recipientEmail: (user.email || '').toLowerCase().slice(0, 160),
    recipientName: (user.displayName || user.email?.split('@')[0] || 'Penerima').slice(0, 80),
    label: String(inv.label || '').slice(0, 60),
    inviteCode: code,
    enabled: true,
    status: 'ACTIVE',
    expiresAt: Number(inv.expiresAt || 0),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'sharedWithMe', user.uid, 'items', deviceId), {
    deviceId,
    ownerId,
    ownerDisplayName: String(inv.ownerDisplayName || 'Pemilik').slice(0, 80),
    deviceName: String(inv.deviceName || 'Perangkat').slice(0, 80),
    recipientUid: user.uid,
    inviteCode: code,
    expiresAt: Number(inv.expiresAt || 0),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `invitations/${code}`);
  }

  return {
    deviceId,
    ownerId,
    ownerDisplayName: String(inv.ownerDisplayName || 'Pemilik'),
    deviceName: String(inv.deviceName || 'Perangkat'),
    inviteCode: code,
    expiresAt: Number(inv.expiresAt || 0),
  };
}

export async function toggleGrantEnabled(
  ownerUid: string,
  recipientUid: string,
  enabled: boolean
): Promise<void> {
  const deviceId = getOwnerDeviceId(ownerUid);
  const path = `devices/${deviceId}/grants/${recipientUid}`;
  try {
    await updateDoc(doc(db, 'devices', deviceId, 'grants', recipientUid), {
      enabled,
      status: enabled ? 'ACTIVE' : 'REVOKED',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function revokeAndDeleteGrant(ownerUid: string, recipientUid: string): Promise<void> {
  const deviceId = getOwnerDeviceId(ownerUid);
  const path = `devices/${deviceId}/grants/${recipientUid}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'devices', deviceId, 'grants', recipientUid));
    batch.delete(doc(db, 'sharedWithMe', recipientUid, 'items', deviceId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function leaveSharedDevice(recipientUid: string, deviceId: string): Promise<void> {
  const path = `sharedWithMe/${recipientUid}/items/${deviceId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'devices', deviceId, 'grants', recipientUid));
    batch.delete(doc(db, 'sharedWithMe', recipientUid, 'items', deviceId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeMyGrants(
  uid: string,
  onData: (grants: LocationGrantRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const deviceId = getOwnerDeviceId(uid);
  const path = `devices/${deviceId}/grants`;
  const q = query(
    collection(db, 'devices', deviceId, 'grants'),
    where('ownerId', '==', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const grants = snap.docs.map((d) => {
        const data = d.data();
        return {
          deviceId: String(data.deviceId),
          ownerId: String(data.ownerId),
          recipientUid: String(data.recipientUid),
          recipientEmail: String(data.recipientEmail),
          recipientName: data.recipientName ? String(data.recipientName) : undefined,
          label: data.label ? String(data.label) : undefined,
          enabled: Boolean(data.enabled),
          status: (data.status as 'ACTIVE' | 'REVOKED') || 'ACTIVE',
          expiresAt: Number(data.expiresAt || 0),
          inviteCode: data.inviteCode ? String(data.inviteCode) : undefined,
        };
      });
      onData(grants);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeMyInvitations(
  uid: string,
  onData: (invites: InvitationRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'invitations';
  const q = query(collection(db, 'invitations'), where('ownerId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const invites = snap.docs.map((d) => {
        const data = d.data();
        return {
          code: String(data.code),
          ownerId: String(data.ownerId),
          ownerDisplayName: String(data.ownerDisplayName),
          deviceId: String(data.deviceId),
          deviceName: String(data.deviceName),
          invitedEmail: String(data.invitedEmail),
          label: data.label ? String(data.label) : undefined,
          status: (data.status as InvitationRecord['status']) || 'PENDING',
          recipientUid: data.recipientUid ? String(data.recipientUid) : undefined,
          expiresAt: Number(data.expiresAt || 0),
        };
      });
      onData(invites);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeSharedWithMe(
  uid: string,
  onData: (refs: SharedDeviceRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = `sharedWithMe/${uid}/items`;
  const q = query(
    collection(db, 'sharedWithMe', uid, 'items'),
    where('recipientUid', '==', uid),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      const refs = snap.docs.map((d) => {
        const data = d.data();
        return {
          deviceId: String(data.deviceId),
          ownerId: String(data.ownerId),
          ownerDisplayName: String(data.ownerDisplayName),
          deviceName: String(data.deviceName),
          inviteCode: String(data.inviteCode),
          expiresAt: Number(data.expiresAt || 0),
        };
      });
      onData(refs);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeSharedDeviceLive(
  deviceId: string,
  onData: (patch: Partial<SharedDeviceRecord>) => void
): Unsubscribe {
  const ref = doc(db, 'devices', deviceId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData({ accessError: 'Perangkat tidak ditemukan' });
        return;
      }
      const d = snap.data();
      onData({
        status: (d.status as TrackingState) || 'OFFLINE',
        hasFix: Boolean(d.hasFix),
        lat: d.lat !== undefined ? Number(d.lat) : undefined,
        lng: d.lng !== undefined ? Number(d.lng) : undefined,
        accuracy: d.accuracy !== undefined ? Number(d.accuracy) : undefined,
        altitude: d.altitude !== undefined ? Number(d.altitude) : undefined,
        speed: d.speed !== undefined ? Number(d.speed) : undefined,
        heading: d.heading !== undefined ? Number(d.heading) : undefined,
        battery: d.battery !== undefined ? Number(d.battery) : undefined,
        isCharging: d.isCharging !== undefined ? Boolean(d.isCharging) : undefined,
        movementState: d.movementState as SharedDeviceRecord['movementState'],
        isOnline: Boolean(d.isOnline),
        lastUpdateAt: d.lastUpdateAt !== undefined ? Number(d.lastUpdateAt) : undefined,
        accessError: undefined,
      });
    },
    (error) => {
      if (isPermissionDeniedError(error)) {
        onData({
          accessError: 'Akses lokasi telah dicabut atau kedaluwarsa oleh pemilik.',
          status: 'OFFLINE',
          hasFix: false,
        });
      }
    }
  );
}
