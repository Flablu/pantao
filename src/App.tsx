import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Bell,
  Clock,
  LayoutDashboard,
  Map as MapIcon,
  Moon,
  Settings,
  Sun,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  acceptInvitation,
  clearRemoteHistory,
  createInvitation,
  deleteGeofenceRemote,
  ensureUserAndDevice,
  fetchRemoteHistory,
  leaveSharedDevice,
  recordHistoryPointRemote,
  revokeAndDeleteGrant,
  revokeInvitation,
  saveUserPreferences,
  subscribeMyGrants,
  subscribeMyInvitations,
  subscribeSharedDeviceLive,
  subscribeSharedWithMe,
  syncGeofenceRemote,
  toggleGrantEnabled,
  transmitLiveLocation,
} from './lib/firestoreService';
import {
  applyRetentionFilter,
  calculateBearingDegrees,
  checkGeofenceTransition,
  detectMovementState,
  getProfileConfig,
  haversineDistanceMeters,
  isAccuratePosition,
  isPlausibleJump,
  isValidCoordinate,
  shouldTransmitUpdate,
} from './lib/gpsMath';
import {
  clearAllLocalTrackingData,
  loadConsent,
  loadGeofences,
  loadHistory,
  loadLastFix,
  loadNotifications,
  loadPendingQueue,
  loadSettings,
  saveConsent,
  saveGeofences,
  saveHistory,
  saveLastFix,
  saveNotifications,
  savePendingQueue,
  saveSettings,
  type StoredSettings,
} from './lib/storage';
import type {
  AppNotification,
  AppScreen,
  GeofenceZone,
  InvitationRecord,
  LocationFix,
  LocationGrantRecord,
  PermissionConsentState,
  SharedDeviceRecord,
  TrackingProfile,
  TrackingState,
  TransmissionIntervalSeconds,
  TransmissionStatus,
} from './types/pantau';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { OnboardingModal } from './components/OnboardingModal';
import { AuthModal } from './components/AuthModal';
import { DashboardScreen } from './components/screens/DashboardScreen';
import { LiveMapScreen } from './components/screens/LiveMapScreen';
import { HistoryScreen } from './components/screens/HistoryScreen';
import { RecipientsScreen } from './components/screens/RecipientsScreen';
import { SettingsScreen } from './components/screens/SettingsScreen';

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

function PantauApp() {
  const [settings, setSettings] = useState<StoredSettings>(() => loadSettings());
  const [consent, setConsent] = useState<PermissionConsentState>(() => loadConsent());
  const [activeScreen, setActiveScreen] = useState<AppScreen>('dashboard');

  // Auth state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Modals / Drawers
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  // Tracking & GPS state
  const [isTrackingDesired, setIsTrackingDesired] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [currentFix, setCurrentFix] = useState<LocationFix | null>(() => loadLastFix());
  const [sessionTrail, setSessionTrail] = useState<LocationFix[]>([]);
  const [sessionStartMs, setSessionStartMs] = useState<number | null>(null);
  const [sessionDistanceMeters, setSessionDistanceMeters] = useState(0);
  const [sessionDurationMs, setSessionDurationMs] = useState(0);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsStatusText, setGpsStatusText] = useState<string>('Siaga');

  // History, Queue, Geofences, Notifications
  const [historyPoints, setHistoryPoints] = useState<LocationFix[]>(() => loadHistory());
  const [pendingQueue, setPendingQueue] = useState<LocationFix[]>(() => loadPendingQueue());
  const [geofences, setGeofences] = useState<GeofenceZone[]>(() => loadGeofences());
  const [notifications, setNotifications] = useState<AppNotification[]>(() => loadNotifications());

  // Transmission state
  const [transmissionStatus, setTransmissionStatus] = useState<TransmissionStatus>('IDLE');
  const [lastTransmissionAt, setLastTransmissionAt] = useState<number | null>(null);

  // Device Battery
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [isCharging, setIsCharging] = useState<boolean | null>(null);

  // Sharing & Multi-device state
  const [grants, setGrants] = useState<LocationGrantRecord[]>([]);
  const [invitations, setInvitations] = useState<InvitationRecord[]>([]);
  const [sharedRefs, setSharedRefs] = useState<SharedDeviceRecord[]>([]);
  const [sharedLiveMap, setSharedLiveMap] = useState<Record<string, Partial<SharedDeviceRecord>>>({});
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('self');

  // Refs for callbacks inside geolocation watchers
  const watchIdRef = useRef<number | null>(null);
  const lastAcceptedFixRef = useRef<LocationFix | null>(currentFix);
  const lastTransmittedRef = useRef<LocationFix | null>(null);
  const geofencesRef = useRef<GeofenceZone[]>(geofences);
  const settingsRef = useRef<StoredSettings>(settings);
  const userRef = useRef<User | null>(user);
  const isOnlineRef = useRef<boolean>(isOnline);
  const batteryRef = useRef<{ level: number | null; charging: boolean | null }>({
    level: batteryLevel,
    charging: isCharging,
  });
  const lowBatteryWarnedRef = useRef(false);

  geofencesRef.current = geofences;
  settingsRef.current = settings;
  userRef.current = user;
  isOnlineRef.current = isOnline;
  batteryRef.current = { level: batteryLevel, charging: isCharging };

  const isId = settings.language === 'id';

  const trackingState: TrackingState = !isOnline
    ? 'OFFLINE'
    : isTrackingDesired
      ? 'ACTIVE'
      : 'PAUSED';

  const pushNotification = useCallback(
    (type: AppNotification['type'], title: string, message: string) => {
      const prefs = settingsRef.current.notificationPrefs;
      const allow =
        type === 'GEOFENCE_ENTER' || type === 'GEOFENCE_EXIT'
          ? prefs.geofence
          : type === 'TRACKING_STARTED' || type === 'TRACKING_PAUSED' || type === 'TRACKING_STOPPED'
            ? prefs.tracking
            : type === 'TRANSMITTED'
              ? prefs.transmission
              : type === 'NETWORK_LOST' || type === 'NETWORK_RESTORED'
                ? prefs.network
                : type === 'GPS_ERROR'
                  ? prefs.gps
                  : type === 'LOW_BATTERY'
                    ? prefs.battery
                    : prefs.sharing;

      if (!allow) return;

      const entry: AppNotification = {
        id: `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type,
        title,
        message,
        timestamp: Date.now(),
        read: false,
      };
      setNotifications((prev) => {
        const next = [entry, ...prev].slice(0, 60);
        saveNotifications(next);
        return next;
      });

      if (
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted' &&
        document.visibilityState !== 'visible'
      ) {
        try {
          new Notification(`Pantau — ${title}`, { body: message });
        } catch {
          // Ignore notification constructor errors
        }
      }
    },
    []
  );

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Persist settings & apply retention
  useEffect(() => {
    saveSettings(settings);
    setHistoryPoints((prev) => {
      const next = applyRetentionFilter(prev, settings.retentionDays);
      if (next.length !== prev.length) saveHistory(next);
      return next;
    });
  }, [settings]);

  useEffect(() => {
    saveGeofences(geofences);
  }, [geofences]);

  useEffect(() => {
    savePendingQueue(pendingQueue);
  }, [pendingQueue]);

  useEffect(() => {
    saveConsent(consent);
  }, [consent]);

  // Update Firestore test connection & auth listener
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          await ensureUserAndDevice(nextUser, {
            trackingProfile: settingsRef.current.trackingProfile,
            intervalSeconds: settingsRef.current.intervalSeconds,
            retentionDays: settingsRef.current.retentionDays,
            language: settingsRef.current.language,
            theme: settingsRef.current.theme,
            deviceName: settingsRef.current.deviceName,
          });
          // Merge remote history if available
          const remote = await fetchRemoteHistory(nextUser.uid, 200);
          if (remote.length > 0) {
            setHistoryPoints((prev) => {
              const byTs = new Map<number, LocationFix>();
              prev.forEach((p) => byTs.set(p.timestamp, p));
              remote.forEach((p) => byTs.set(p.timestamp, p));
              const merged = Array.from(byTs.values()).sort((a, b) => a.timestamp - b.timestamp);
              saveHistory(merged);
              return merged;
            });
          }
        } catch (err) {
          console.error('Pantau init sync warning:', err);
        }
      } else {
        setGrants([]);
        setInvitations([]);
        setSharedRefs([]);
        setSharedLiveMap({});
        setSelectedDeviceId('self');
      }
    });
    return unsub;
  }, []);

  // Battery API reader
  useEffect(() => {
    let batteryObj: BatteryManagerLike | null = null;
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> };
    if (typeof nav.getBattery !== 'function') return;

    const update = () => {
      if (!batteryObj) return;
      const pct = Math.round(batteryObj.level * 100);
      setBatteryLevel(pct);
      setIsCharging(batteryObj.charging);
      if (pct <= 15 && !batteryObj.charging && !lowBatteryWarnedRef.current) {
        lowBatteryWarnedRef.current = true;
        pushNotification(
          'LOW_BATTERY',
          isId ? 'Baterai Kritis' : 'Battery Critically Low',
          isId
            ? `Sisa baterai ${pct}%. Pertimbangkan mengaktifkan mode BATTERY SAVER.`
            : `Battery at ${pct}%. Consider switching to BATTERY SAVER.`
        );
      }
      if (pct > 20 || batteryObj.charging) {
        lowBatteryWarnedRef.current = false;
      }
    };

    nav
      .getBattery()
      .then((b) => {
        batteryObj = b;
        update();
        b.addEventListener('levelchange', update);
        b.addEventListener('chargingchange', update);
      })
      .catch(() => {
        // Ignore unsupported battery API rejections
      });

    return () => {
      if (batteryObj) {
        batteryObj.removeEventListener('levelchange', update);
        batteryObj.removeEventListener('chargingchange', update);
      }
    };
  }, [pushNotification, isId]);

  // Network connectivity listener & auto-flush queue
  const flushOfflineQueue = useCallback(async () => {
    const u = userRef.current;
    if (!u || !isOnlineRef.current) return;
    setPendingQueue((currentQueue) => {
      if (currentQueue.length === 0) return currentQueue;
      const toFlush = [...currentQueue];
      (async () => {
        setTransmissionStatus('SENDING');
        try {
          for (const pt of toFlush) {
            await recordHistoryPointRemote(u, pt);
          }
          const latest = toFlush[toFlush.length - 1];
          await transmitLiveLocation(
            u,
            settingsRef.current.deviceName,
            isTrackingDesired ? 'ACTIVE' : 'PAUSED',
            latest
          );
          setLastTransmissionAt(Date.now());
          setTransmissionStatus('TRANSMITTED');
          setPendingQueue([]);
        } catch {
          setTransmissionStatus('FAILED');
        }
      })();
      return currentQueue;
    });
  }, [isTrackingDesired]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      pushNotification(
        'NETWORK_RESTORED',
        isId ? 'Koneksi Pulih' : 'Connection Restored',
        isId
          ? 'Perangkat kembali online. Menyinkronkan pembaruan lokasi...'
          : 'Device is back online. Syncing pending updates...'
      );
      flushOfflineQueue();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setTransmissionStatus('WAITING');
      pushNotification(
        'NETWORK_LOST',
        isId ? 'Koneksi Terputus' : 'Connection Lost',
        isId
          ? 'Beralih ke mode OFFLINE. Koordinat disimpan sementara di perangkat.'
          : 'Switched to OFFLINE mode. Coordinates queued locally.'
      );
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [flushOfflineQueue, pushNotification, isId]);

  // Firestore real-time subscriptions for grants, invites, and shared devices
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;
    const unsubGrants = subscribeMyGrants(uid, setGrants, () => {});
    const unsubInvites = subscribeMyInvitations(uid, setInvitations, () => {});
    const unsubShared = subscribeSharedWithMe(uid, setSharedRefs, () => {});
    return () => {
      unsubGrants();
      unsubInvites();
      unsubShared();
    };
  }, [authReady, user]);

  // Subscribe live data for each authorized shared device
  useEffect(() => {
    if (!authReady || !user || sharedRefs.length === 0) {
      setSharedLiveMap({});
      return;
    }
    const unsubs = sharedRefs.map((ref) =>
      subscribeSharedDeviceLive(ref.deviceId, (patch) => {
        setSharedLiveMap((prev) => ({ ...prev, [ref.deviceId]: patch }));
      })
    );
    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, user, sharedRefs]);

  const sharedDevices: SharedDeviceRecord[] = useMemo(
    () =>
      sharedRefs.map((ref) => ({
        ...ref,
        ...(sharedLiveMap[ref.deviceId] || {}),
      })),
    [sharedRefs, sharedLiveMap]
  );

  // Duration ticker while tracking
  useEffect(() => {
    if (!isTrackingDesired || !sessionStartMs) return;
    const timer = window.setInterval(() => {
      setSessionDurationMs(Date.now() - sessionStartMs);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isTrackingDesired, sessionStartMs]);

  // Send single fix to Firestore or offline queue
  const transmitFix = useCallback(
    async (fix: LocationFix, force = false) => {
      const u = userRef.current;
      if (!u) {
        setTransmissionStatus('IDLE');
        return;
      }
      if (!isOnlineRef.current) {
        setTransmissionStatus('WAITING');
        setPendingQueue((prev) => [...prev, fix].slice(-200));
        return;
      }
      if (
        !force &&
        !shouldTransmitUpdate(
          lastTransmittedRef.current,
          fix,
          settingsRef.current.intervalSeconds,
          settingsRef.current.trackingProfile
        )
      ) {
        return;
      }
      setTransmissionStatus('SENDING');
      try {
        await transmitLiveLocation(u, settingsRef.current.deviceName, 'ACTIVE', fix);
        await recordHistoryPointRemote(u, fix);
        lastTransmittedRef.current = fix;
        setLastTransmissionAt(Date.now());
        setTransmissionStatus('TRANSMITTED');
        pushNotification(
          'TRANSMITTED',
          isId ? 'Lokasi Terkirim' : 'Location Transmitted',
          `${fix.lat.toFixed(5)}, ${fix.lng.toFixed(5)}`
        );
      } catch {
        setTransmissionStatus('FAILED');
        setPendingQueue((prev) => [...prev, fix].slice(-200));
      }
    },
    [pushNotification, isId]
  );

  // Core GPS watcher lifecycle
  useEffect(() => {
    if (!isTrackingDesired) {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setGpsStatusText(isId ? 'Siaga' : 'Standby');
      return;
    }

    if (!('geolocation' in navigator)) {
      setGpsError(
        isId
          ? 'Browser ini tidak mendukung Geolocation API.'
          : 'This browser does not support the Geolocation API.'
      );
      setIsTrackingDesired(false);
      return;
    }

    const cfg = getProfileConfig(settings.trackingProfile);
    setGpsError(null);
    setGpsStatusText(isId ? 'Mencari sinyal GPS...' : 'Acquiring GPS...');

    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy, altitude, speed, heading } = pos.coords;
        if (!isValidCoordinate(latitude, longitude)) return;
        if (!isAccuratePosition(accuracy, cfg.maxAcceptableAccuracyMeters)) {
          setGpsStatusText(
            isId
              ? `Akurasi rendah (±${Math.round(accuracy)}m)`
              : `Low accuracy (±${Math.round(accuracy)}m)`
          );
          return;
        }

        const prev = lastAcceptedFixRef.current;
        const ts = pos.timestamp || Date.now();
        if (prev && !isPlausibleJump(prev, { lat: latitude, lng: longitude, timestamp: ts }, cfg.maxPlausibleSpeedMps)) {
          return;
        }

        const distDelta = prev ? haversineDistanceMeters(prev.lat, prev.lng, latitude, longitude) : 0;
        const safeSpeed = speed !== null && Number.isFinite(speed) && speed >= 0 ? speed : prev && ts > prev.timestamp ? distDelta / ((ts - prev.timestamp) / 1000) : 0;
        const safeHeading =
          heading !== null && Number.isFinite(heading) && heading >= 0
            ? heading
            : prev && distDelta >= 4
              ? calculateBearingDegrees(prev.lat, prev.lng, latitude, longitude)
              : null;

        const movementState = detectMovementState(safeSpeed, distDelta);

        const fix: LocationFix = {
          id: `fx_${ts}`,
          lat: latitude,
          lng: longitude,
          accuracy,
          altitude: altitude !== null && Number.isFinite(altitude) ? altitude : null,
          speed: safeSpeed,
          heading: safeHeading,
          timestamp: ts,
          battery: batteryRef.current.level,
          isCharging: batteryRef.current.charging,
          provider: settings.trackingProfile === 'BATTERY_SAVER' ? 'NET/GPS' : 'GPS',
          movementState,
        };

        lastAcceptedFixRef.current = fix;
        setCurrentFix(fix);
        saveLastFix(fix);
        setGpsError(null);
        setGpsStatusText(isId ? `Terkunci ±${Math.round(accuracy)}m` : `Locked ±${Math.round(accuracy)}m`);

        if (distDelta >= 3 || !prev) {
          if (distDelta >= 3) {
            setSessionDistanceMeters((d) => d + distDelta);
          }
          setSessionTrail((t) => [...t, fix].slice(-400));
          setHistoryPoints((h) => {
            const next = applyRetentionFilter([...h, fix], settingsRef.current.retentionDays);
            saveHistory(next);
            return next;
          });
        }

        // Evaluate geofences
        const zones = geofencesRef.current;
        if (zones.length > 0) {
          let changed = false;
          const updated = zones.map((z) => {
            const result = checkGeofenceTransition(z, z.isInside, fix);
            if (result.isInside !== z.isInside) changed = true;
            if (result.transition === 'ENTER' && z.notifyEnter) {
              pushNotification(
                'GEOFENCE_ENTER',
                isId ? `Masuk Zona: ${z.name}` : `Entered Zone: ${z.name}`,
                `${fix.lat.toFixed(5)}, ${fix.lng.toFixed(5)}`
              );
            } else if (result.transition === 'EXIT' && z.notifyExit) {
              pushNotification(
                'GEOFENCE_EXIT',
                isId ? `Keluar Zona: ${z.name}` : `Exited Zone: ${z.name}`,
                `${fix.lat.toFixed(5)}, ${fix.lng.toFixed(5)}`
              );
            }
            return { ...z, isInside: result.isInside };
          });
          if (changed) setGeofences(updated);
        }

        transmitFix(fix, !lastTransmittedRef.current);
      },
      (err) => {
        const msg =
          err.code === err.PERMISSION_DENIED
            ? isId
              ? 'Izin lokasi ditolak browser. Aktifkan izin lokasi untuk Pantau lalu tekan Mulai Pantau.'
              : 'Location permission denied. Enable location access in your browser and press Start Tracking.'
            : err.code === err.POSITION_UNAVAILABLE
              ? isId
                ? 'Sinyal GPS tidak tersedia saat ini. Pastikan layanan lokasi perangkat aktif.'
                : 'GPS position unavailable. Verify device location services are enabled.'
              : isId
                ? 'Waktu pencarian sinyal GPS habis. Mencoba ulang...'
                : 'GPS signal timed out. Retrying...';
        setGpsError(msg);
        setGpsStatusText(isId ? 'Gagal GPS' : 'GPS Error');
        pushNotification(
          'GPS_ERROR',
          isId ? 'Sinyal GPS Bermasalah' : 'GPS Signal Issue',
          msg
        );
        if (err.code === err.PERMISSION_DENIED) {
          setIsTrackingDesired(false);
        }
      },
      {
        enableHighAccuracy: cfg.enableHighAccuracy,
        maximumAge: cfg.maximumAgeMs,
        timeout: cfg.timeoutMs,
      }
    );

    watchIdRef.current = id;
    return () => {
      navigator.geolocation.clearWatch(id);
      watchIdRef.current = null;
    };
  }, [isTrackingDesired, settings.trackingProfile, transmitFix, pushNotification, isId]);

  // Actions
  const beginTracking = useCallback(() => {
    setIsTrackingDesired(true);
    setSessionStartMs((prev) => prev ?? Date.now());
    setGpsError(null);
    pushNotification(
      'TRACKING_STARTED',
      isId ? 'Pelacakan Dimulai' : 'Tracking Started',
      isId
        ? `Pantau aktif dengan profil ${settingsRef.current.trackingProfile.replace('_', ' ')}.`
        : `Pantau active on ${settingsRef.current.trackingProfile.replace('_', ' ')} profile.`
    );
  }, [pushNotification, isId]);

  const handleStartRequest = () => {
    if (!consent.consentAccepted && !window.location.search.includes('autostart=1')) {
      setOnboardingOpen(true);
      return;
    }
    beginTracking();
  };

  const handlePause = () => {
    setIsTrackingDesired(false);
    pushNotification(
      'TRACKING_PAUSED',
      isId ? 'Pelacakan Dijeda' : 'Tracking Paused',
      isId
        ? 'Pembaruan lokasi dijeda sementara.'
        : 'Location monitoring temporarily paused.'
    );
    if (user && isOnline) {
      transmitLiveLocation(user, settings.deviceName, 'PAUSED', currentFix).catch(() => {});
    }
  };

  const handleStop = () => {
    setIsTrackingDesired(false);
    setSessionStartMs(null);
    setSessionDurationMs(0);
    setSessionTrail([]);
    setSessionDistanceMeters(0);
    pushNotification(
      'TRACKING_STOPPED',
      isId ? 'Pelacakan Dihentikan' : 'Tracking Stopped',
      isId
        ? 'Sesi pelacakan selesai dan transmisi dihentikan.'
        : 'Tracking session ended and transmission stopped.'
    );
    if (user && isOnline) {
      transmitLiveLocation(user, settings.deviceName, 'PAUSED', currentFix).catch(() => {});
    }
  };

  const handleAddGeofence = (input: Omit<GeofenceZone, 'id' | 'createdAt' | 'isInside'>) => {
    const zone: GeofenceZone = {
      ...input,
      id: `gz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
      isInside: currentFix
        ? haversineDistanceMeters(input.lat, input.lng, currentFix.lat, currentFix.lng) <= input.radiusMeters
        : undefined,
    };
    setGeofences((prev) => [...prev, zone]);
    if (user && isOnline) {
      syncGeofenceRemote(user, zone).catch(() => {});
    }
  };

  const handleToggleGeofence = (id: string) => {
    setGeofences((prev) =>
      prev.map((z) => {
        if (z.id !== id) return z;
        const updated = { ...z, enabled: !z.enabled };
        if (user && isOnline) syncGeofenceRemote(user, updated).catch(() => {});
        return updated;
      })
    );
  };

  const handleDeleteGeofence = (id: string) => {
    setGeofences((prev) => prev.filter((z) => z.id !== id));
    if (user && isOnline) deleteGeofenceRemote(user, id).catch(() => {});
  };

  const handleClearHistory = async () => {
    setHistoryPoints([]);
    setSessionTrail([]);
    setSessionDistanceMeters(0);
    saveHistory([]);
    if (user && isOnline) {
      await clearRemoteHistory(user.uid).catch(() => {});
    }
  };

  const handleClearAllLocalData = () => {
    clearAllLocalTrackingData();
    setHistoryPoints([]);
    setPendingQueue([]);
    setSessionTrail([]);
    setNotifications([]);
    setCurrentFix(null);
    lastAcceptedFixRef.current = null;
  };

  const handleSignInGoogle = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
      setAuthModalOpen(false);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : isId
            ? 'Gagal masuk dengan Google.'
            : 'Failed to sign in with Google.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setAuthModalOpen(false);
  };

  const updateSetting = <K extends keyof StoredSettings>(key: K, value: StoredSettings[K]) => {
    setSettings((prev) => {
      const next = { ...prev, [key]: value };
      if (user && isOnline && key !== 'deviceName' && key !== 'autoFollow' && key !== 'notificationPrefs') {
        saveUserPreferences(user.uid, {
          trackingProfile: next.trackingProfile,
          intervalSeconds: next.intervalSeconds,
          retentionDays: next.retentionDays,
          language: next.language,
          theme: next.theme,
        }).catch(() => {});
      }
      return next;
    });
  };

  const unreadCount = notifications.filter((n) => !n.read).length;
  const activeRecipientCount = grants.filter(
    (g) => g.enabled && g.status === 'ACTIVE' && (g.expiresAt === 0 || g.expiresAt > Date.now())
  ).length;

  const navItems: { id: AppScreen; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'DASHBOARD', icon: LayoutDashboard },
    { id: 'map', label: 'LIVE MAP', icon: MapIcon },
    { id: 'history', label: 'HISTORY', icon: Clock },
    { id: 'recipients', label: 'RECIPIENTS', icon: Users },
    { id: 'settings', label: 'SETTINGS', icon: Settings },
  ];

  const statusPillBg =
    trackingState === 'ACTIVE'
      ? 'bg-[#DFFF00] text-[#111111]'
      : trackingState === 'OFFLINE'
        ? 'bg-[#FF5A36] text-[#111111]'
        : 'bg-[#A78BFA] text-[#111111]';

  return (
    <div className="min-h-screen bg-[#F5F0E8] dark:bg-[#111111] text-[#111111] dark:text-white flex flex-col">
      {/* Top Neo-Brutalist Header */}
      <header className="sticky top-0 z-50 bg-white dark:bg-[#202020] border-b-[4px] border-[#111111] dark:border-white px-4 md:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setActiveScreen('dashboard')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer"
            aria-label="Kembali ke Dashboard Pantau"
          >
            <div className="w-9 h-9 bg-[#DFFF00] border-[3px] border-[#111111] shadow-[2px_2px_0px_#111111] flex items-center justify-center">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#111111" strokeWidth="3">
                <circle cx="12" cy="12" r="7" />
                <line x1="12" y1="2" x2="12" y2="6" />
                <line x1="12" y1="18" x2="12" y2="22" />
                <line x1="2" y1="12" x2="6" y2="12" />
                <line x1="18" y1="12" x2="22" y2="12" />
                <circle cx="12" cy="12" r="2" fill="#111111" />
              </svg>
            </div>
            <span className="font-display text-xl md:text-2xl tracking-tight uppercase whitespace-nowrap">
              PANTAU
            </span>
          </button>

          <span
            data-testid="header-status"
            className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 border-[2px] border-[#111111] font-mono text-[11px] font-bold uppercase whitespace-nowrap ${statusPillBg}`}
          >
            {trackingState}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-label={isId ? 'Ganti tema gelap atau terang' : 'Toggle dark or light theme'}
            onClick={() => updateSetting('theme', settings.theme === 'light' ? 'dark' : 'light')}
            className="nb-btn bg-[#F5F0E8] text-[#111111] w-10 h-10 flex items-center justify-center"
          >
            {settings.theme === 'light' ? (
              <Moon className="w-4 h-4" strokeWidth={2.5} />
            ) : (
              <Sun className="w-4 h-4" strokeWidth={2.5} />
            )}
          </button>

          <button
            type="button"
            aria-label={isId ? 'Buka notifikasi' : 'Open notifications'}
            onClick={() => setNotifDrawerOpen(true)}
            className="nb-btn relative bg-white text-[#111111] w-10 h-10 flex items-center justify-center"
          >
            <Bell className="w-4 h-4" strokeWidth={2.5} />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-[#FF5A36] text-[#111111] border-[2px] border-[#111111] font-mono text-[10px] font-bold flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label={user ? 'Akun pengguna' : 'Masuk dengan Google'}
            onClick={() => setAuthModalOpen(true)}
            className="nb-btn bg-[#A78BFA] text-[#111111] h-10 px-3 flex items-center gap-2 font-bold uppercase text-xs whitespace-nowrap"
          >
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'User'}
                referrerPolicy="no-referrer"
                className="w-5 h-5 border-[2px] border-[#111111] object-cover"
              />
            ) : (
              <UserIcon className="w-4 h-4" strokeWidth={2.5} />
            )}
            <span className="hidden sm:inline">
              {user ? (user.displayName || user.email?.split('@')[0] || 'Akun').slice(0, 12) : isId ? 'Masuk' : 'Sign In'}
            </span>
          </button>
        </div>
      </header>

      {/* Main Responsive Body: Sidebar on Desktop + Content */}
      <div className="flex-1 flex w-full">
        {/* Desktop Sidebar Nav */}
        <aside className="hidden md:flex flex-col sticky top-16 h-[calc(100vh-4rem)] w-56 lg:w-64 shrink-0 border-r-[4px] border-[#111111] dark:border-white bg-white dark:bg-[#202020] p-4 gap-3 overflow-y-auto">
          <nav aria-label="Navigasi utama" className="flex flex-col gap-2.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveScreen(item.id)}
                  className={`nb-btn w-full px-4 py-3 flex items-center gap-3 font-display text-xs uppercase tracking-wide whitespace-nowrap ${
                    active
                      ? 'bg-[#DFFF00] text-[#111111]'
                      : 'bg-[#F5F0E8] text-[#111111]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={2.5} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-auto nb-card-flat bg-[#F5F0E8] dark:bg-[#111111] p-3 space-y-1.5 font-mono text-[11px]">
            <p className="font-bold uppercase">{settings.deviceName}</p>
            <p className="opacity-75">
              {settings.trackingProfile.replace('_', ' ')} · {settings.intervalSeconds}s
            </p>
            <p className="opacity-75">
              {isId ? `${activeRecipientCount} penerima aktif` : `${activeRecipientCount} active recipients`}
            </p>
          </div>
        </aside>

        {/* Scrollable Screen Viewport */}
        <main className="flex-1 min-w-0 p-4 md:p-6 pb-24 md:pb-8 max-w-7xl w-full mx-auto">
          {activeScreen === 'dashboard' && (
            <DashboardScreen
              language={settings.language}
              trackingState={trackingState}
              gpsStatusText={gpsStatusText}
              gpsError={gpsError}
              currentFix={currentFix}
              sessionTrail={sessionTrail}
              sessionDistanceMeters={sessionDistanceMeters}
              sessionDurationMs={sessionDurationMs}
              geofences={geofences}
              isOnline={isOnline}
              batteryLevel={batteryLevel}
              isCharging={isCharging}
              transmissionStatus={transmissionStatus}
              lastTransmissionAt={lastTransmissionAt}
              pendingQueueCount={pendingQueue.length}
              activeRecipientCount={activeRecipientCount}
              trackingProfile={settings.trackingProfile}
              intervalSeconds={settings.intervalSeconds}
              isSignedIn={Boolean(user)}
              onStart={handleStartRequest}
              onPause={handlePause}
              onStop={handleStop}
              onOpenLiveMap={() => setActiveScreen('map')}
              onOpenRecipients={() => setActiveScreen('recipients')}
              onOpenAuth={() => setAuthModalOpen(true)}
            />
          )}

          {activeScreen === 'map' && (
            <LiveMapScreen
              language={settings.language}
              trackingState={trackingState}
              currentFix={currentFix}
              sessionTrail={sessionTrail}
              historyPoints={historyPoints}
              sessionDistanceMeters={sessionDistanceMeters}
              geofences={geofences}
              sharedDevices={sharedDevices}
              selectedDeviceId={selectedDeviceId}
              autoFollow={settings.autoFollow}
              onSelectDevice={setSelectedDeviceId}
              onAutoFollowChange={(val) => updateSetting('autoFollow', val)}
              onStart={handleStartRequest}
              onPause={handlePause}
              onStop={handleStop}
              onAddGeofence={handleAddGeofence}
            />
          )}

          {activeScreen === 'history' && (
            <HistoryScreen
              language={settings.language}
              historyPoints={historyPoints}
              geofences={geofences}
              retentionDays={settings.retentionDays}
              onClearHistory={handleClearHistory}
            />
          )}

          {activeScreen === 'recipients' && (
            <RecipientsScreen
              language={settings.language}
              user={user}
              grants={grants}
              invitations={invitations}
              sharedDevices={sharedDevices}
              onOpenAuth={() => setAuthModalOpen(true)}
              onCreateInvite={async (email, label, expiresHours) => {
                if (!user) return null;
                return createInvitation(user, settings.deviceName, email, label, expiresHours);
              }}
              onRevokeInvite={async (code) => {
                await revokeInvitation(code);
              }}
              onAcceptInvite={async (code) => {
                if (!user) return;
                await acceptInvitation(user, code);
                pushNotification(
                  'INVITE',
                  isId ? 'Undangan Diterima' : 'Invitation Accepted',
                  isId ? 'Perangkat baru ditambahkan ke daftar pantau.' : 'New device added to monitoring.'
                );
              }}
              onToggleGrant={async (recipientUid, enabled) => {
                if (!user) return;
                await toggleGrantEnabled(user.uid, recipientUid, enabled);
              }}
              onDeleteGrant={async (recipientUid) => {
                if (!user) return;
                await revokeAndDeleteGrant(user.uid, recipientUid);
              }}
              onLeaveShared={async (deviceId) => {
                if (!user) return;
                await leaveSharedDevice(user.uid, deviceId);
                if (selectedDeviceId === deviceId) setSelectedDeviceId('self');
              }}
              onViewSharedOnMap={(deviceId) => {
                setSelectedDeviceId(deviceId);
                setActiveScreen('map');
              }}
            />
          )}

          {activeScreen === 'settings' && (
            <SettingsScreen
              language={settings.language}
              theme={settings.theme}
              deviceName={settings.deviceName}
              trackingProfile={settings.trackingProfile}
              intervalSeconds={settings.intervalSeconds}
              retentionDays={settings.retentionDays}
              notificationPrefs={settings.notificationPrefs}
              geofences={geofences}
              currentFix={currentFix}
              pendingQueueCount={pendingQueue.length}
              onChangeDeviceName={(name) => updateSetting('deviceName', name)}
              onChangeProfile={(p: TrackingProfile) => updateSetting('trackingProfile', p)}
              onChangeInterval={(s: TransmissionIntervalSeconds) => updateSetting('intervalSeconds', s)}
              onChangeRetention={(days) => updateSetting('retentionDays', days)}
              onChangeLanguage={(lang) => updateSetting('language', lang)}
              onChangeTheme={(t) => updateSetting('theme', t)}
              onChangeNotifPrefs={(prefs) => updateSetting('notificationPrefs', prefs)}
              onAddGeofence={handleAddGeofence}
              onToggleGeofence={handleToggleGeofence}
              onDeleteGeofence={handleDeleteGeofence}
              onOpenOnboarding={() => setOnboardingOpen(true)}
              onClearAllData={handleClearAllLocalData}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi bawah"
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 grid grid-cols-5 bg-white dark:bg-[#202020] border-t-[4px] border-[#111111] dark:border-white h-16"
      >
        {navItems.map((item, idx) => {
          const Icon = item.icon;
          const active = activeScreen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveScreen(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                idx < 4 ? 'border-r-[2px] border-[#111111] dark:border-white' : ''
              } ${active ? 'bg-[#DFFF00] text-[#111111]' : 'text-[#111111] dark:text-white'}`}
            >
              <Icon className="w-5 h-5" strokeWidth={2.5} />
              <span className="font-mono text-[9px] font-bold uppercase tracking-tight">
                {item.id === 'dashboard'
                  ? 'HOME'
                  : item.id === 'map'
                    ? 'MAP'
                    : item.id === 'recipients'
                      ? 'SHARE'
                      : item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Drawers & Modals */}
      <NotificationsDrawer
        open={notifDrawerOpen}
        notifications={notifications}
        language={settings.language}
        onClose={() => setNotifDrawerOpen(false)}
        onMarkAllRead={() => {
          setNotifications((prev) => {
            const next = prev.map((n) => ({ ...n, read: true }));
            saveNotifications(next);
            return next;
          });
        }}
        onClearAll={() => {
          setNotifications([]);
          saveNotifications([]);
        }}
      />

      <OnboardingModal
        open={onboardingOpen}
        consent={consent}
        language={settings.language}
        onClose={() => setOnboardingOpen(false)}
        onComplete={(updated, startNow) => {
          setConsent(updated);
          setOnboardingOpen(false);
          if (startNow) beginTracking();
        }}
      />

      <AuthModal
        open={authModalOpen}
        user={user}
        authLoading={authLoading}
        authError={authError}
        language={settings.language}
        onClose={() => setAuthModalOpen(false)}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PantauApp />
    </ErrorBoundary>
  );
}
