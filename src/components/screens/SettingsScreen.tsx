import { useState } from 'react';
import {
  Battery,
  Bell,
  Clock,
  Globe,
  Info,
  MapPin,
  Moon,
  Plus,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';
import type {
  AppLanguage,
  AppTheme,
  GeofenceZone,
  LocationFix,
  NotificationPrefs,
  TrackingProfile,
  TransmissionIntervalSeconds,
} from '../../types/pantau';
import { formatCoord } from '../../lib/gpsMath';
import { ConfirmDialog } from '../ConfirmDialog';

interface SettingsScreenProps {
  language: AppLanguage;
  theme: AppTheme;
  deviceName: string;
  trackingProfile: TrackingProfile;
  intervalSeconds: TransmissionIntervalSeconds;
  retentionDays: number;
  notificationPrefs: NotificationPrefs;
  geofences: GeofenceZone[];
  currentFix: LocationFix | null;
  pendingQueueCount: number;
  onChangeDeviceName: (name: string) => void;
  onChangeProfile: (p: TrackingProfile) => void;
  onChangeInterval: (s: TransmissionIntervalSeconds) => void;
  onChangeRetention: (days: number) => void;
  onChangeLanguage: (lang: AppLanguage) => void;
  onChangeTheme: (t: AppTheme) => void;
  onChangeNotifPrefs: (prefs: NotificationPrefs) => void;
  onAddGeofence: (zone: Omit<GeofenceZone, 'id' | 'createdAt' | 'isInside'>) => void;
  onToggleGeofence: (id: string) => void;
  onDeleteGeofence: (id: string) => void;
  onOpenOnboarding: () => void;
  onClearAllData: () => void;
}

export function SettingsScreen({
  language,
  theme,
  deviceName,
  trackingProfile,
  intervalSeconds,
  retentionDays,
  notificationPrefs,
  geofences,
  currentFix,
  pendingQueueCount,
  onChangeDeviceName,
  onChangeProfile,
  onChangeInterval,
  onChangeRetention,
  onChangeLanguage,
  onChangeTheme,
  onChangeNotifPrefs,
  onAddGeofence,
  onToggleGeofence,
  onDeleteGeofence,
  onOpenOnboarding,
  onClearAllData,
}: SettingsScreenProps) {
  const isId = language === 'id';
  const [zoneName, setZoneName] = useState('');
  const [zoneLat, setZoneLat] = useState(currentFix ? String(currentFix.lat.toFixed(6)) : '');
  const [zoneLng, setZoneLng] = useState(currentFix ? String(currentFix.lng.toFixed(6)) : '');
  const [zoneRadius, setZoneRadius] = useState(200);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleUseCurrentGps = () => {
    if (!currentFix) return;
    setZoneLat(currentFix.lat.toFixed(6));
    setZoneLng(currentFix.lng.toFixed(6));
  };

  const handleCreateZone = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(zoneLat);
    const lng = Number(zoneLng);
    if (!zoneName.trim() || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return;
    onAddGeofence({
      name: zoneName.trim().slice(0, 60),
      lat,
      lng,
      radiusMeters: Math.min(Math.max(Number(zoneRadius) || 200, 25), 50000),
      enabled: true,
      notifyEnter: true,
      notifyExit: true,
    });
    setZoneName('');
  };

  return (
    <div className="space-y-5">
      {/* Device & Appearance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="nb-card bg-white dark:bg-[#202020] p-5 space-y-4">
          <h2 className="font-display text-lg uppercase">
            {isId ? 'Perangkat & Tampilan' : 'Device & Appearance'}
          </h2>
          <div>
            <label className="block font-mono text-[11px] font-bold uppercase mb-1">
              {isId ? 'Nama Perangkat' : 'Device Name'}
            </label>
            <input
              type="text"
              maxLength={80}
              value={deviceName}
              onChange={(e) => onChangeDeviceName(e.target.value)}
              className="nb-input w-full px-3 py-2 text-sm font-bold"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onChangeTheme(theme === 'light' ? 'dark' : 'light')}
              className="nb-btn bg-[#A78BFA] text-[#111111] font-bold uppercase text-xs px-4 py-2.5 inline-flex items-center gap-2"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              {theme === 'light'
                ? isId
                  ? 'Mode Gelap'
                  : 'Dark Theme'
                : isId
                  ? 'Mode Terang'
                  : 'Light Theme'}
            </button>
            <button
              type="button"
              onClick={() => onChangeLanguage(language === 'id' ? 'en' : 'id')}
              className="nb-btn bg-[#DFFF00] text-[#111111] font-bold uppercase text-xs px-4 py-2.5 inline-flex items-center gap-2"
            >
              <Globe className="w-4 h-4" />
              {language === 'id' ? 'Bahasa: Indonesia' : 'Language: English'}
            </button>
          </div>
        </section>

        {/* Transmission Interval */}
        <section className="nb-card bg-white dark:bg-[#202020] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5" strokeWidth={2.5} />
            <h2 className="font-display text-lg uppercase">
              {isId ? 'Interval Transmisi' : 'Transmission Interval'}
            </h2>
          </div>
          <p className="font-mono text-xs opacity-75">
            {isId
              ? 'Frekuensi pengiriman lokasi otomatis ke server saat aktif. Saat diam, Pantau mengurangi pengiriman untuk hemat daya.'
              : 'Automatic location upload interval while active. Throttles automatically when stationary to save battery.'}
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {([5, 10, 30, 60, 300] as TransmissionIntervalSeconds[]).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => onChangeInterval(sec)}
                className={`nb-btn font-mono font-bold text-xs py-2.5 ${
                  intervalSeconds === sec
                    ? 'bg-[#DFFF00] text-[#111111]'
                    : 'bg-white text-[#111111]'
                }`}
              >
                {sec < 60 ? `${sec}s` : `${sec / 60}m`}
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Battery & Tracking Profiles */}
      <section className="nb-card bg-white dark:bg-[#202020] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Battery className="w-5 h-5" strokeWidth={2.5} />
          <h2 className="font-display text-lg uppercase">
            {isId ? 'Profil Akurasi & Baterai' : 'Accuracy & Battery Profile'}
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(
            [
              {
                id: 'HIGH_ACCURACY' as TrackingProfile,
                title: 'HIGH ACCURACY',
                desc: isId
                  ? 'Prioritas presisi GPS tertinggi (<50m). Konsumsi baterai lebih tinggi.'
                  : 'Highest GPS precision (<50m). Higher battery consumption.',
                accent: 'bg-[#FF5A36]',
              },
              {
                id: 'BALANCED' as TrackingProfile,
                title: 'BALANCED',
                desc: isId
                  ? 'Keseimbangan akurasi (<150m) dan daya tahan baterai. Direkomendasikan.'
                  : 'Balances accuracy (<150m) and battery life. Recommended default.',
                accent: 'bg-[#DFFF00]',
              },
              {
                id: 'BATTERY_SAVER' as TrackingProfile,
                title: 'BATTERY SAVER',
                desc: isId
                  ? 'Interval lebih jarang dan prioritas hemat daya untuk pemantauan panjang.'
                  : 'Reduced polling frequency for maximum battery efficiency.',
                accent: 'bg-[#A78BFA]',
              },
            ] as const
          ).map((p) => {
            const active = trackingProfile === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onChangeProfile(p.id)}
                className={`nb-btn text-left p-4 space-y-2 ${
                  active ? `${p.accent} text-[#111111]` : 'bg-white text-[#111111]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm uppercase">{p.title}</span>
                  {active && (
                    <span className="font-mono text-[10px] font-bold bg-[#111111] text-white px-1.5 py-0.5">
                      AKTIF
                    </span>
                  )}
                </div>
                <p className="text-xs font-medium leading-relaxed opacity-85">{p.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Smart Geofencing Manager */}
      <section className="nb-card bg-white dark:bg-[#202020] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <MapPin className="w-5 h-5" strokeWidth={2.5} />
          <h2 className="font-display text-lg uppercase">
            {isId ? 'Geofencing Pintar' : 'Smart Geofencing'}
          </h2>
        </div>

        <form onSubmit={handleCreateZone} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            required
            maxLength={60}
            placeholder={isId ? 'Nama zona' : 'Zone name'}
            value={zoneName}
            onChange={(e) => setZoneName(e.target.value)}
            className="nb-input px-3 py-2 text-sm font-bold lg:col-span-2"
          />
          <input
            type="number"
            step="any"
            required
            placeholder="Latitude"
            value={zoneLat}
            onChange={(e) => setZoneLat(e.target.value)}
            className="nb-input px-3 py-2 text-sm font-mono"
          />
          <input
            type="number"
            step="any"
            required
            placeholder="Longitude"
            value={zoneLng}
            onChange={(e) => setZoneLng(e.target.value)}
            className="nb-input px-3 py-2 text-sm font-mono"
          />
          <input
            type="number"
            min={25}
            max={50000}
            required
            placeholder="Radius (m)"
            value={zoneRadius}
            onChange={(e) => setZoneRadius(Number(e.target.value))}
            className="nb-input px-3 py-2 text-sm font-mono"
          />
          <div className="sm:col-span-2 lg:col-span-5 flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className="nb-btn bg-[#DFFF00] text-[#111111] font-bold uppercase text-xs px-4 py-2.5 inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              {isId ? 'Tambah Zona' : 'Add Zone'}
            </button>
            <button
              type="button"
              disabled={!currentFix}
              onClick={handleUseCurrentGps}
              className="nb-btn bg-white text-[#111111] font-bold uppercase text-xs px-4 py-2.5"
            >
              {isId ? 'Pakai Posisi GPS Saat Ini' : 'Use Current GPS'}
            </button>
          </div>
        </form>

        {geofences.length === 0 ? (
          <p className="text-xs font-mono opacity-70">
            {isId
              ? 'Belum ada zona geofence. Tambahkan di sini atau klik peta pada menu LIVE MAP.'
              : 'No geofence zones yet. Add one here or click the map in LIVE MAP.'}
          </p>
        ) : (
          <div className="divide-y-[2px] divide-[#111111] dark:divide-white/30 border-[3px] border-[#111111] dark:border-white">
            {geofences.map((z) => (
              <div key={z.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-sm">
                    {z.name}{' '}
                    <span className="font-mono text-xs opacity-70">({z.radiusMeters} m)</span>
                  </p>
                  <p className="font-mono text-xs opacity-70 tabular-nums">
                    {formatCoord(z.lat, 5)}, {formatCoord(z.lng, 5)} ·{' '}
                    {z.isInside ? (isId ? 'DI DALAM' : 'INSIDE') : isId ? 'DI LUAR' : 'OUTSIDE'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleGeofence(z.id)}
                    className={`nb-btn text-xs font-bold uppercase px-3 py-1.5 ${
                      z.enabled ? 'bg-[#DFFF00] text-[#111111]' : 'bg-white text-[#111111]'
                    }`}
                  >
                    {z.enabled ? (isId ? 'Aktif' : 'On') : isId ? 'Mati' : 'Off'}
                  </button>
                  <button
                    type="button"
                    aria-label={`Hapus zona ${z.name}`}
                    onClick={() => onDeleteGeofence(z.id)}
                    className="nb-btn bg-[#FF5A36] text-[#111111] p-2"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={2.5} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Notification Preferences & Data Management */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="nb-card bg-white dark:bg-[#202020] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5" strokeWidth={2.5} />
            <h2 className="font-display text-lg uppercase">
              {isId ? 'Notifikasi & Peringatan' : 'Notifications & Alerts'}
            </h2>
          </div>
          <div className="space-y-2.5">
            {(
              [
                { key: 'geofence', label: isId ? 'Masuk / Keluar Geofence' : 'Geofence Enter / Exit' },
                { key: 'tracking', label: isId ? 'Pelacakan Mulai / Jeda / Stop' : 'Tracking Start / Pause / Stop' },
                { key: 'transmission', label: isId ? 'Lokasi Berhasil Terkirim' : 'Transmission Succeeded' },
                { key: 'network', label: isId ? 'Koneksi Putus / Pulih' : 'Network Lost / Restored' },
                { key: 'gps', label: isId ? 'Sinyal GPS Tidak Tersedia' : 'GPS Signal Unavailable' },
                { key: 'battery', label: isId ? 'Baterai Kritis (<15%)' : 'Battery Critically Low (<15%)' },
                { key: 'sharing', label: isId ? 'Undangan & Berbagi Lokasi' : 'Invitations & Sharing' },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-3 cursor-pointer py-1 border-b border-[#111111]/15 dark:border-white/15"
              >
                <span className="text-sm font-semibold">{item.label}</span>
                <input
                  type="checkbox"
                  checked={notificationPrefs[item.key]}
                  onChange={(e) =>
                    onChangeNotifPrefs({ ...notificationPrefs, [item.key]: e.target.checked })
                  }
                  className="w-5 h-5 accent-[#111111]"
                />
              </label>
            ))}
          </div>
        </section>

        <section className="nb-card bg-white dark:bg-[#202020] p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5" strokeWidth={2.5} />
              <h2 className="font-display text-lg uppercase">
                {isId ? 'Data & Privasi' : 'Data & Privacy'}
              </h2>
            </div>

            <div>
              <label className="block font-mono text-[11px] font-bold uppercase mb-1">
                {isId ? 'Retensi Riwayat Lokasi' : 'History Retention Policy'}
              </label>
              <select
                value={retentionDays}
                onChange={(e) => onChangeRetention(Number(e.target.value))}
                className="nb-input w-full px-3 py-2 text-sm font-mono"
              >
                <option value={7}>{isId ? '7 Hari' : '7 Days'}</option>
                <option value={30}>{isId ? '30 Hari' : '30 Days'}</option>
                <option value={90}>{isId ? '90 Hari' : '90 Days'}</option>
                <option value={0}>{isId ? 'Simpan Selamanya' : 'Keep Forever'}</option>
              </select>
            </div>

            <div className="nb-card-flat bg-[#F5F0E8] dark:bg-[#111111] p-3 text-xs font-mono space-y-1.5">
              <p className="font-bold inline-flex items-center gap-1.5 uppercase">
                <Info className="w-4 h-4 shrink-0" />
                {isId ? 'Catatan Keandalan' : 'Reliability Notice'}
              </p>
              <p className="opacity-80 leading-relaxed">
                {isId
                  ? `Pelacakan berbasis browser dapat dijeda oleh penghemat daya OS saat tab ditutup atau layar terkunci. Antrean offline saat ini: ${pendingQueueCount} titik.`
                  : `Browser tracking may be paused by OS battery management when the tab is closed or locked. Current offline queue: ${pendingQueueCount} points.`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="button"
              onClick={onOpenOnboarding}
              className="nb-btn bg-[#A78BFA] text-[#111111] font-bold uppercase text-xs px-4 py-2.5"
            >
              {isId ? 'Tinjau Izin & Privasi' : 'Review Permissions'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="nb-btn bg-[#FF5A36] text-[#111111] font-bold uppercase text-xs px-4 py-2.5"
            >
              {isId ? 'Hapus Data Lokal' : 'Wipe Local Data'}
            </button>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title={isId ? 'Hapus Semua Data Lokal?' : 'Wipe All Local Data?'}
        message={
          isId
            ? 'Tindakan ini akan menghapus riwayat lokal, antrean offline, dan log notifikasi pada perangkat ini.'
            : 'This will remove local location history, pending offline queue, and notifications on this device.'
        }
        confirmLabel={isId ? 'Ya, Hapus' : 'Wipe Data'}
        cancelLabel={isId ? 'Batal' : 'Cancel'}
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false);
          onClearAllData();
        }}
      />
    </div>
  );
}
