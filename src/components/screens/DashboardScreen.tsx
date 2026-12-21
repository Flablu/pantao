import {
  AlertTriangle,
  ArrowUpRight,
  Battery,
  BatteryCharging,
  Compass,
  Gauge,
  Mountain,
  Pause,
  Play,
  Radio,
  Send,
  ShieldCheck,
  Square,
  Target,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  AppLanguage,
  GeofenceZone,
  LocationFix,
  TrackingProfile,
  TrackingState,
  TransmissionIntervalSeconds,
  TransmissionStatus,
} from '../../types/pantau';
import {
  degreesToCompass,
  degreesToCompassEn,
  formatCoord,
  formatDistance,
  formatDuration,
  formatRelativeTime,
  formatSpeedKmh,
  isPointStale,
} from '../../lib/gpsMath';
import { PantauMap } from '../PantauMap';

interface DashboardScreenProps {
  language: AppLanguage;
  trackingState: TrackingState;
  gpsStatusText: string;
  gpsError: string | null;
  currentFix: LocationFix | null;
  sessionTrail: LocationFix[];
  sessionDistanceMeters: number;
  sessionDurationMs: number;
  geofences: GeofenceZone[];
  isOnline: boolean;
  batteryLevel: number | null;
  isCharging: boolean | null;
  transmissionStatus: TransmissionStatus;
  lastTransmissionAt: number | null;
  pendingQueueCount: number;
  activeRecipientCount: number;
  trackingProfile: TrackingProfile;
  intervalSeconds: TransmissionIntervalSeconds;
  isSignedIn: boolean;
  onStart: () => void;
  onPause: () => void;
  onStop: () => void;
  onOpenLiveMap: () => void;
  onOpenRecipients: () => void;
  onOpenAuth: () => void;
}

export function DashboardScreen({
  language,
  trackingState,
  gpsStatusText,
  gpsError,
  currentFix,
  sessionTrail,
  sessionDistanceMeters,
  sessionDurationMs,
  geofences,
  isOnline,
  batteryLevel,
  isCharging,
  transmissionStatus,
  lastTransmissionAt,
  pendingQueueCount,
  activeRecipientCount,
  trackingProfile,
  intervalSeconds,
  isSignedIn,
  onStart,
  onPause,
  onStop,
  onOpenLiveMap,
  onOpenRecipients,
  onOpenAuth,
}: DashboardScreenProps) {
  const isId = language === 'id';
  const stale = currentFix ? isPointStale(currentFix.timestamp, Date.now(), 60000) : false;

  const mainCardBg =
    trackingState === 'ACTIVE'
      ? 'bg-[#DFFF00] text-[#111111]'
      : trackingState === 'OFFLINE'
        ? 'bg-[#FF5A36] text-[#111111]'
        : 'bg-[#A78BFA] text-[#111111]';

  const statusLabel =
    trackingState === 'ACTIVE'
      ? isId
        ? 'ACTIVE · MELACAK LIVE'
        : 'ACTIVE · LIVE TRACKING'
      : trackingState === 'OFFLINE'
        ? isId
          ? 'OFFLINE · TANPA KONEKSI'
          : 'OFFLINE · NO CONNECTION'
        : isId
          ? 'PAUSED · DIJEDA'
          : 'PAUSED · STANDBY';

  const txLabel = (() => {
    switch (transmissionStatus) {
      case 'SENDING':
        return isId ? 'Mengirim...' : 'Sending...';
      case 'TRANSMITTED':
        return isId ? 'Terkirim' : 'Transmitted';
      case 'FAILED':
        return isId ? 'Gagal Kirim' : 'Failed';
      case 'WAITING':
        return isId ? 'Menunggu Koneksi' : 'Waiting for connection';
      default:
        return isId ? 'Siaga' : 'Idle';
    }
  })();

  const compass = isId
    ? degreesToCompass(currentFix?.heading)
    : degreesToCompassEn(currentFix?.heading);

  const batteryDisplay =
    batteryLevel !== null && Number.isFinite(batteryLevel) ? `${Math.round(batteryLevel)}%` : '--';

  const lowBattery = batteryLevel !== null && batteryLevel <= 15 && !isCharging;

  return (
    <div className="space-y-5">
      {/* Error / Edge-Case Recovery Banners */}
      {gpsError && (
        <div
          role="alert"
          className="nb-card bg-[#FF5A36] text-[#111111] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 shrink-0 mt-0.5" strokeWidth={2.5} />
            <div>
              <p className="font-display text-sm uppercase">
                {isId ? 'Kendala Sinyal GPS' : 'GPS Signal Issue'}
              </p>
              <p className="text-xs font-mono font-semibold mt-0.5">{gpsError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onStart}
            className="nb-btn bg-[#DFFF00] text-[#111111] text-xs font-bold uppercase px-4 py-2 shrink-0 whitespace-nowrap"
          >
            {isId ? 'Coba Lagi' : 'Retry'}
          </button>
        </div>
      )}

      {!isOnline && (
        <div className="nb-card bg-[#FF5A36] text-[#111111] p-3.5 flex items-center gap-3">
          <WifiOff className="w-5 h-5 shrink-0" strokeWidth={2.5} />
          <p className="text-xs font-mono font-bold">
            {isId
              ? `Perangkat sedang OFFLINE. Koordinat disimpan lokal${
                  pendingQueueCount > 0 ? ` (${pendingQueueCount} titik antre sinkronisasi)` : ''
                } dan akan otomatis dikirim saat koneksi pulih.`
              : `Device is OFFLINE. Coordinates are saved locally${
                  pendingQueueCount > 0 ? ` (${pendingQueueCount} queued)` : ''
                } and will sync when connectivity returns.`}
          </p>
        </div>
      )}

      {lowBattery && (
        <div className="nb-card bg-[#FF5A36] text-[#111111] p-3.5 flex items-center gap-3">
          <Battery className="w-5 h-5 shrink-0" strokeWidth={2.5} />
          <p className="text-xs font-mono font-bold">
            {isId
              ? `Baterai kritis (${Math.round(batteryLevel)}%). Pertimbangkan profil BATTERY SAVER di Pengaturan.`
              : `Battery critically low (${Math.round(batteryLevel)}%). Consider switching to BATTERY SAVER in Settings.`}
          </p>
        </div>
      )}

      {/* Top Row: Main Tracking Hero Card + Quick Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section
          className={`lg:col-span-8 nb-card ${mainCardBg} p-5 md:p-6 flex flex-col justify-between gap-5`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="relative flex items-center justify-center w-5 h-5">
                {trackingState === 'ACTIVE' && (
                  <span className="pantau-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[#111111]/40" />
                )}
                <span className="relative inline-flex w-3.5 h-3.5 border-[2px] border-[#111111] bg-white" />
              </div>
              <span className="font-mono text-xs font-bold uppercase tracking-wider">
                {statusLabel}
              </span>
            </div>
            <span className="font-mono text-xs font-bold uppercase bg-[#111111] text-white px-2.5 py-1 border-[2px] border-[#111111]">
              {trackingProfile.replace('_', ' ')} · {intervalSeconds}s
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white/95 border-[3px] border-[#111111] p-3.5">
              <p className="font-mono text-[11px] font-bold uppercase text-[#111111]/70">
                {isId ? 'LINTANG (LATITUDE)' : 'LATITUDE'}
              </p>
              <p
                data-testid="dash-lat"
                className="font-mono text-2xl md:text-3xl font-bold tabular-nums text-[#111111] mt-1 tracking-tight"
              >
                {formatCoord(currentFix?.lat)}
              </p>
            </div>
            <div className="bg-white/95 border-[3px] border-[#111111] p-3.5">
              <p className="font-mono text-[11px] font-bold uppercase text-[#111111]/70">
                {isId ? 'BUJUR (LONGITUDE)' : 'LONGITUDE'}
              </p>
              <p
                data-testid="dash-lng"
                className="font-mono text-2xl md:text-3xl font-bold tabular-nums text-[#111111] mt-1 tracking-tight"
              >
                {formatCoord(currentFix?.lng)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t-[3px] border-[#111111] pt-4">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-mono font-bold">
              <div>
                <span className="opacity-70 uppercase block text-[10px]">
                  {isId ? 'DURASI SESI' : 'DURATION'}
                </span>
                <span className="text-base tabular-nums">{formatDuration(sessionDurationMs)}</span>
              </div>
              <div>
                <span className="opacity-70 uppercase block text-[10px]">
                  {isId ? 'JARAK TEMPUH' : 'DISTANCE'}
                </span>
                <span className="text-base tabular-nums">{formatDistance(sessionDistanceMeters)}</span>
              </div>
              <div>
                <span className="opacity-70 uppercase block text-[10px]">
                  {isId ? 'UPDATE TERAKHIR' : 'LAST UPDATE'}
                </span>
                <span className="text-base tabular-nums">
                  {formatRelativeTime(currentFix?.timestamp, language)}
                  {stale ? (isId ? ' (USANG)' : ' (STALE)') : ''}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              {trackingState !== 'ACTIVE' ? (
                <button
                  type="button"
                  onClick={onStart}
                  className="nb-btn bg-[#111111] text-[#DFFF00] font-bold uppercase text-xs px-5 py-3 inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" strokeWidth={2.5} />
                  {isId ? 'Mulai Pantau' : 'Start Tracking'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onPause}
                  className="nb-btn bg-[#A78BFA] text-[#111111] font-bold uppercase text-xs px-5 py-3 inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Pause className="w-4 h-4 fill-current" strokeWidth={2.5} />
                  {isId ? 'Jeda' : 'Pause'}
                </button>
              )}
              <button
                type="button"
                onClick={onStop}
                disabled={trackingState === 'PAUSED' && !currentFix}
                className="nb-btn bg-[#FF5A36] text-[#111111] font-bold uppercase text-xs px-5 py-3 inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Square className="w-4 h-4 fill-current" strokeWidth={2.5} />
                {isId ? 'Hentikan' : 'Stop'}
              </button>
            </div>
          </div>
        </section>

        {/* Transmission & Connection Card */}
        <section className="lg:col-span-4 nb-card bg-white dark:bg-[#202020] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between border-b-[3px] border-[#111111] dark:border-white pb-3">
            <div className="flex items-center gap-2">
              <Send className="w-5 h-5" strokeWidth={2.5} />
              <h2 className="font-display text-base uppercase">
                {isId ? 'Transmisi' : 'Transmission'}
              </h2>
            </div>
            <span
              className={`px-2 py-0.5 border-[2px] border-[#111111] font-mono text-[10px] font-bold uppercase ${
                transmissionStatus === 'TRANSMITTED'
                  ? 'bg-[#DFFF00] text-[#111111]'
                  : transmissionStatus === 'FAILED' || transmissionStatus === 'WAITING'
                    ? 'bg-[#FF5A36] text-[#111111]'
                    : 'bg-[#A78BFA] text-[#111111]'
              }`}
            >
              {txLabel}
            </span>
          </div>

          <div className="space-y-3 text-xs font-mono">
            <div className="flex items-center justify-between gap-2">
              <span className="opacity-70 uppercase inline-flex items-center gap-1.5">
                {isOnline ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4 text-[#FF5A36]" />}
                {isId ? 'Jaringan' : 'Network'}
              </span>
              <span className="font-bold uppercase">
                {isOnline ? (isId ? 'ONLINE' : 'ONLINE') : 'OFFLINE'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="opacity-70 uppercase inline-flex items-center gap-1.5">
                <Radio className="w-4 h-4" />
                {isId ? 'Status GPS' : 'GPS Signal'}
              </span>
              <span className="font-bold text-right truncate max-w-[160px]">{gpsStatusText}</span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="opacity-70 uppercase inline-flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                {isId ? 'Penerima Aktif' : 'Active Recipients'}
              </span>
              <span className="font-bold tabular-nums">{activeRecipientCount}</span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="opacity-70 uppercase">{isId ? 'Kirim Terakhir' : 'Last Sent'}</span>
              <span className="font-bold tabular-nums">
                {formatRelativeTime(lastTransmissionAt, language)}
              </span>
            </div>

            {pendingQueueCount > 0 && (
              <div className="flex items-center justify-between gap-2 text-[#FF5A36] font-bold">
                <span className="uppercase">{isId ? 'Antrean Offline' : 'Offline Queue'}</span>
                <span className="tabular-nums">{pendingQueueCount} pts</span>
              </div>
            )}
          </div>

          <div className="pt-2 flex flex-col gap-2">
            {isSignedIn ? (
              <button
                type="button"
                onClick={onOpenRecipients}
                className="nb-btn bg-[#A78BFA] text-[#111111] font-bold uppercase text-xs w-full py-2.5 inline-flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" strokeWidth={2.5} />
                {isId ? 'Kelola Penerima' : 'Manage Recipients'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="nb-btn bg-[#DFFF00] text-[#111111] font-bold uppercase text-xs w-full py-2.5 inline-flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" strokeWidth={2.5} />
                {isId ? 'Aktifkan Cloud Sync' : 'Enable Cloud Sync'}
              </button>
            )}
          </div>
        </section>
      </div>

      {/* 4 Oversized Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="nb-card bg-white dark:bg-[#202020] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold uppercase opacity-75">
              {isId ? 'KECEPATAN' : 'SPEED'}
            </span>
            <Gauge className="w-5 h-5" strokeWidth={2.5} />
          </div>
          <p className="font-mono text-3xl md:text-4xl font-bold tabular-nums leading-none">
            {formatSpeedKmh(currentFix?.speed)}
          </p>
          <p className="font-mono text-[11px] uppercase opacity-70">
            km/h · {currentFix?.movementState === 'MOVING' ? (isId ? 'BERGERAK' : 'MOVING') : (isId ? 'DIAM' : 'IDLE')}
          </p>
        </div>

        <div className="nb-card bg-white dark:bg-[#202020] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold uppercase opacity-75">
              {isId ? 'AKURASI GPS' : 'GPS ACCURACY'}
            </span>
            <Target className="w-5 h-5" strokeWidth={2.5} />
          </div>
          <p className="font-mono text-3xl md:text-4xl font-bold tabular-nums leading-none">
            {currentFix ? `±${Math.round(currentFix.accuracy)}` : '--'}
          </p>
          <p className="font-mono text-[11px] uppercase opacity-70">
            {isId ? 'meter radius' : 'meters radius'}
          </p>
        </div>

        <div className="nb-card bg-white dark:bg-[#202020] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold uppercase opacity-75">
              {isId ? 'BATERAI' : 'BATTERY'}
            </span>
            {isCharging ? (
              <BatteryCharging className="w-5 h-5" strokeWidth={2.5} />
            ) : (
              <Battery className="w-5 h-5" strokeWidth={2.5} />
            )}
          </div>
          <p className="font-mono text-3xl md:text-4xl font-bold tabular-nums leading-none">
            {batteryDisplay}
          </p>
          <p className="font-mono text-[11px] uppercase opacity-70">
            {batteryLevel === null
              ? isId
                ? 'tidak terbaca browser'
                : 'browser N/A'
              : isCharging
                ? isId
                  ? 'sedang mengisi'
                  : 'charging'
                : isId
                  ? 'mode baterai'
                  : 'discharging'}
          </p>
        </div>

        <div className="nb-card bg-white dark:bg-[#202020] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold uppercase opacity-75">
              {isId ? 'KETINGGIAN & ARAH' : 'ALTITUDE & HEADING'}
            </span>
            <Mountain className="w-5 h-5" strokeWidth={2.5} />
          </div>
          <p className="font-mono text-3xl md:text-4xl font-bold tabular-nums leading-none">
            {currentFix?.altitude !== null && currentFix?.altitude !== undefined
              ? Math.round(currentFix.altitude)
              : '--'}
          </p>
          <p className="font-mono text-[11px] uppercase opacity-70 inline-flex items-center gap-1">
            <span>m mdpl ·</span>
            <Compass className="w-3 h-3" />
            <span>
              {currentFix?.heading !== null && currentFix?.heading !== undefined
                ? `${Math.round(currentFix.heading)}° ${compass}`
                : '--'}
            </span>
          </p>
        </div>
      </div>

      {/* Live Map Preview Card */}
      <section className="nb-card bg-white dark:bg-[#202020] p-4 md:p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg uppercase">
              {isId ? 'Pratinjau Peta Langsung' : 'Live Map Preview'}
            </h2>
            <p className="font-mono text-xs opacity-70">
              {isId
                ? `OpenStreetMap · ${sessionTrail.length} titik jalur · ${geofences.length} zona geofence`
                : `OpenStreetMap · ${sessionTrail.length} trail pts · ${geofences.length} geofences`}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenLiveMap}
            className="nb-btn bg-[#DFFF00] text-[#111111] font-bold uppercase text-xs px-4 py-2.5 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {isId ? 'Buka Peta Penuh' : 'Open Full Map'}
            <ArrowUpRight className="w-4 h-4" strokeWidth={2.5} />
          </button>
        </div>
        <PantauMap
          currentFix={currentFix}
          trail={sessionTrail}
          geofences={geofences}
          trackingState={trackingState}
          compact
        />
      </section>
    </div>
  );
}
