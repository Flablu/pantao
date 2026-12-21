import { useState } from 'react';
import {
  MapPinPlus,
  Pause,
  Play,
  Route,
  Smartphone,
  Square,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  GeofenceZone,
  LocationFix,
  SharedDeviceRecord,
  TrackingState,
} from '../../types/pantau';
import {
  degreesToCompass,
  degreesToCompassEn,
  formatCoord,
  formatDistance,
  formatRelativeTime,
  formatSpeedKmh,
} from '../../lib/gpsMath';
import { PantauMap } from '../PantauMap';

interface LiveMapScreenProps {
  language: AppLanguage;
  trackingState: TrackingState;
  currentFix: LocationFix | null;
  sessionTrail: LocationFix[];
  historyPoints: LocationFix[];
  sessionDistanceMeters: number;
  geofences: GeofenceZone[];
  sharedDevices: SharedDeviceRecord[];
  selectedDeviceId: string; // 'self' or shared deviceId
  autoFollow: boolean;
  onSelectDevice: (id: string) => void;
  onAutoFollowChange: (val: boolean) => void;
  onStart: () => void;
  onPause: () => void;
  onStop: () => void;
  onAddGeofence: (zone: Omit<GeofenceZone, 'id' | 'createdAt' | 'isInside'>) => void;
}

export function LiveMapScreen({
  language,
  trackingState,
  currentFix,
  sessionTrail,
  historyPoints,
  sessionDistanceMeters,
  geofences,
  sharedDevices,
  selectedDeviceId,
  autoFollow,
  onSelectDevice,
  onAutoFollowChange,
  onStart,
  onPause,
  onStop,
  onAddGeofence,
}: LiveMapScreenProps) {
  const isId = language === 'id';
  const [showHistorical, setShowHistorical] = useState(false);
  const [pickZoneMode, setPickZoneMode] = useState(false);
  const [draftCoords, setDraftCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [zoneName, setZoneName] = useState('');
  const [zoneRadius, setZoneRadius] = useState(200);

  const selectedShared =
    selectedDeviceId !== 'self'
      ? sharedDevices.find((d) => d.deviceId === selectedDeviceId) || null
      : null;

  const externalMarker =
    selectedShared && selectedShared.hasFix && selectedShared.lat !== undefined && selectedShared.lng !== undefined
      ? {
          lat: selectedShared.lat,
          lng: selectedShared.lng,
          accuracy: selectedShared.accuracy,
          heading: selectedShared.heading,
          label: selectedShared.deviceName,
          status: selectedShared.status || 'OFFLINE',
        }
      : null;

  const activeStatus: TrackingState = selectedShared
    ? selectedShared.status || 'OFFLINE'
    : trackingState;

  const activeLat = selectedShared ? selectedShared.lat : currentFix?.lat;
  const activeLng = selectedShared ? selectedShared.lng : currentFix?.lng;
  const activeSpeed = selectedShared ? selectedShared.speed : currentFix?.speed;
  const activeAcc = selectedShared ? selectedShared.accuracy : currentFix?.accuracy;
  const activeHeading = selectedShared ? selectedShared.heading : currentFix?.heading;
  const activeUpdated = selectedShared ? selectedShared.lastUpdateAt : currentFix?.timestamp;

  const handleMapClick = (lat: number, lng: number) => {
    if (!pickZoneMode) return;
    setDraftCoords({ lat, lng });
    setPickZoneMode(false);
  };

  const handleSaveZone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftCoords || !zoneName.trim()) return;
    onAddGeofence({
      name: zoneName.trim().slice(0, 60),
      lat: draftCoords.lat,
      lng: draftCoords.lng,
      radiusMeters: Math.min(Math.max(Number(zoneRadius) || 200, 25), 50000),
      enabled: true,
      notifyEnter: true,
      notifyExit: true,
    });
    setDraftCoords(null);
    setZoneName('');
    setZoneRadius(200);
  };

  return (
    <div className="space-y-4">
      {/* Device Switcher & Toolbar */}
      <div className="nb-card bg-white dark:bg-[#202020] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => onSelectDevice('self')}
            className={`nb-btn text-xs font-bold uppercase px-3 py-2 inline-flex items-center gap-1.5 ${
              selectedDeviceId === 'self'
                ? 'bg-[#DFFF00] text-[#111111]'
                : 'bg-white text-[#111111]'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" strokeWidth={2.5} />
            {isId ? 'Perangkat Saya' : 'My Device'}
          </button>

          {sharedDevices.map((dev) => (
            <button
              key={dev.deviceId}
              type="button"
              onClick={() => onSelectDevice(dev.deviceId)}
              className={`nb-btn text-xs font-bold uppercase px-3 py-2 inline-flex items-center gap-1.5 ${
                selectedDeviceId === dev.deviceId
                  ? 'bg-[#DFFF00] text-[#111111]'
                  : 'bg-[#A78BFA] text-[#111111]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" strokeWidth={2.5} />
              {dev.deviceName}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowHistorical((s) => !s)}
            className={`nb-btn text-xs font-bold uppercase px-3 py-2 inline-flex items-center gap-1.5 ${
              showHistorical ? 'bg-[#A78BFA] text-[#111111]' : 'bg-white text-[#111111]'
            }`}
          >
            <Route className="w-3.5 h-3.5" strokeWidth={2.5} />
            {isId ? 'Jalur Riwayat' : 'History Route'}
          </button>
          {selectedDeviceId === 'self' && (
            <button
              type="button"
              onClick={() => {
                setDraftCoords(null);
                setPickZoneMode((p) => !p);
              }}
              className={`nb-btn text-xs font-bold uppercase px-3 py-2 inline-flex items-center gap-1.5 ${
                pickZoneMode ? 'bg-[#FF5A36] text-[#111111]' : 'bg-white text-[#111111]'
              }`}
            >
              <MapPinPlus className="w-3.5 h-3.5" strokeWidth={2.5} />
              {pickZoneMode
                ? isId
                  ? 'Batal Pilih'
                  : 'Cancel Pick'
                : isId
                  ? 'Tambah Geofence'
                  : 'Add Geofence'}
            </button>
          )}
        </div>
      </div>

      {selectedShared?.accessError && (
        <div className="nb-card bg-[#FF5A36] text-[#111111] p-3 font-mono text-xs font-bold">
          {selectedShared.accessError}
        </div>
      )}

      {/* Map Centerpiece */}
      <div className="nb-card bg-white dark:bg-[#202020] p-2">
        <PantauMap
          currentFix={currentFix}
          trail={sessionTrail}
          historicalTrail={showHistorical && selectedDeviceId === 'self' ? historyPoints : []}
          geofences={selectedDeviceId === 'self' ? geofences : []}
          trackingState={activeStatus}
          autoFollow={autoFollow}
          onAutoFollowChange={onAutoFollowChange}
          onMapClick={handleMapClick}
          pickZoneMode={pickZoneMode}
          externalMarker={externalMarker}
        />
      </div>

      {/* Quick Geofence Creator Form (triggered by clicking map) */}
      {draftCoords && (
        <form
          onSubmit={handleSaveZone}
          className="nb-card bg-[#DFFF00] text-[#111111] p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base uppercase">
              {isId ? 'Zona Geofence Baru' : 'New Geofence Zone'}
            </h3>
            <button
              type="button"
              aria-label="Tutup form geofence"
              onClick={() => setDraftCoords(null)}
              className="nb-btn bg-white text-[#111111] w-8 h-8 flex items-center justify-center"
            >
              <X className="w-4 h-4" strokeWidth={2.5} />
            </button>
          </div>
          <p className="font-mono text-xs">
            {formatCoord(draftCoords.lat, 5)}, {formatCoord(draftCoords.lng, 5)}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              maxLength={60}
              placeholder={isId ? 'Nama zona (mis. Rumah)' : 'Zone name (e.g. Home)'}
              value={zoneName}
              onChange={(e) => setZoneName(e.target.value)}
              className="nb-input px-3 py-2 text-sm font-bold sm:col-span-2 bg-white text-[#111111] border-[#111111]"
            />
            <input
              type="number"
              required
              min={25}
              max={50000}
              value={zoneRadius}
              onChange={(e) => setZoneRadius(Number(e.target.value))}
              className="nb-input px-3 py-2 text-sm font-mono font-bold bg-white text-[#111111] border-[#111111]"
              aria-label="Radius dalam meter"
            />
          </div>
          <button
            type="submit"
            className="nb-btn bg-[#111111] text-[#DFFF00] font-bold uppercase text-xs px-5 py-2.5"
          >
            {isId ? 'Simpan Zona' : 'Save Zone'}
          </button>
        </form>
      )}

      {/* Telemetry Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div
          className={`nb-card-sm p-3 ${
            activeStatus === 'ACTIVE'
              ? 'bg-[#DFFF00] text-[#111111]'
              : activeStatus === 'OFFLINE'
                ? 'bg-[#FF5A36] text-[#111111]'
                : 'bg-[#A78BFA] text-[#111111]'
          }`}
        >
          <span className="font-mono text-[10px] font-bold uppercase opacity-75">STATUS</span>
          <p className="font-display text-lg uppercase">{activeStatus}</p>
          <p className="font-mono text-[10px] tabular-nums">
            {formatRelativeTime(activeUpdated, language)}
          </p>
        </div>

        <div className="nb-card-sm bg-white dark:bg-[#202020] p-3">
          <span className="font-mono text-[10px] font-bold uppercase opacity-70">
            {isId ? 'KOORDINAT' : 'COORDINATES'}
          </span>
          <p className="font-mono text-xs font-bold tabular-nums mt-0.5">
            {formatCoord(activeLat, 5)}
          </p>
          <p className="font-mono text-xs font-bold tabular-nums">
            {formatCoord(activeLng, 5)}
          </p>
        </div>

        <div className="nb-card-sm bg-white dark:bg-[#202020] p-3">
          <span className="font-mono text-[10px] font-bold uppercase opacity-70">
            {isId ? 'KECEPATAN' : 'SPEED'}
          </span>
          <p className="font-mono text-xl font-bold tabular-nums">
            {formatSpeedKmh(activeSpeed)} <span className="text-xs">km/h</span>
          </p>
        </div>

        <div className="nb-card-sm bg-white dark:bg-[#202020] p-3">
          <span className="font-mono text-[10px] font-bold uppercase opacity-70">
            {isId ? 'AKURASI' : 'ACCURACY'}
          </span>
          <p className="font-mono text-xl font-bold tabular-nums">
            {activeAcc !== undefined ? `±${Math.round(activeAcc)} m` : '--'}
          </p>
        </div>

        <div className="nb-card-sm bg-white dark:bg-[#202020] p-3 col-span-2 md:col-span-1">
          <span className="font-mono text-[10px] font-bold uppercase opacity-70">
            {isId ? 'JARAK / ARAH' : 'DIST / HEADING'}
          </span>
          <p className="font-mono text-sm font-bold tabular-nums mt-0.5">
            {selectedDeviceId === 'self' ? formatDistance(sessionDistanceMeters) : '--'}
          </p>
          <p className="font-mono text-[10px] opacity-75">
            {activeHeading !== null && activeHeading !== undefined
              ? `${Math.round(activeHeading)}° ${
                  isId ? degreesToCompass(activeHeading) : degreesToCompassEn(activeHeading)
                }`
              : '--'}
          </p>
        </div>
      </div>

      {/* Bottom Tracking Controls (for own device) */}
      {selectedDeviceId === 'self' && (
        <div className="flex items-center gap-3 flex-wrap">
          {trackingState !== 'ACTIVE' ? (
            <button
              type="button"
              onClick={onStart}
              className="nb-btn bg-[#DFFF00] text-[#111111] font-bold uppercase text-xs px-5 py-3 inline-flex items-center gap-2"
            >
              <Play className="w-4 h-4 fill-current" strokeWidth={2.5} />
              {isId ? 'Mulai Pantau' : 'Start Tracking'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onPause}
              className="nb-btn bg-[#A78BFA] text-[#111111] font-bold uppercase text-xs px-5 py-3 inline-flex items-center gap-2"
            >
              <Pause className="w-4 h-4 fill-current" strokeWidth={2.5} />
              {isId ? 'Jeda Pantau' : 'Pause Tracking'}
            </button>
          )}
          <button
            type="button"
            onClick={onStop}
            className="nb-btn bg-[#FF5A36] text-[#111111] font-bold uppercase text-xs px-5 py-3 inline-flex items-center gap-2"
          >
            <Square className="w-4 h-4 fill-current" strokeWidth={2.5} />
            {isId ? 'Hentikan' : 'Stop'}
          </button>
        </div>
      )}
    </div>
  );
}
