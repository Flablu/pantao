import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  Pause,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { AppLanguage, GeofenceZone, LocationFix } from '../../types/pantau';
import {
  computeTripStats,
  formatCoord,
  formatDistance,
  formatDuration,
  formatHistoryCsv,
  formatHistoryJson,
  formatSpeedKmh,
  haversineDistanceMeters,
  triggerFileDownload,
} from '../../lib/gpsMath';
import { PantauMap } from '../PantauMap';
import { ConfirmDialog } from '../ConfirmDialog';

interface HistoryScreenProps {
  language: AppLanguage;
  historyPoints: LocationFix[];
  geofences: GeofenceZone[];
  retentionDays: number;
  onClearHistory: () => void;
}

type RangeFilter = 'today' | 'week' | 'month' | 'all' | 'custom';

export function HistoryScreen({
  language,
  historyPoints,
  geofences,
  retentionDays,
  onClearHistory,
}: HistoryScreenProps) {
  const isId = language === 'id';
  const [range, setRange] = useState<RangeFilter>('all');
  const [customDate, setCustomDate] = useState('');
  const [replayIndex, setReplayIndex] = useState(0);
  const [isReplaying, setIsReplaying] = useState(false);
  const [replaySpeed, setReplaySpeed] = useState<1 | 2 | 4>(1);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const filtered = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return [...historyPoints]
      .filter((p) => {
        if (range === 'today') return p.timestamp >= startOfToday;
        if (range === 'week') return p.timestamp >= Date.now() - 7 * 86400 * 1000;
        if (range === 'month') return p.timestamp >= Date.now() - 30 * 86400 * 1000;
        if (range === 'custom' && customDate) {
          const d = new Date(customDate);
          const start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
          const end = start + 86400 * 1000;
          return p.timestamp >= start && p.timestamp < end;
        }
        return true;
      })
      .sort((a, b) => a.timestamp - b.timestamp);
  }, [historyPoints, range, customDate]);

  const stats = useMemo(() => computeTripStats(filtered), [filtered]);

  useEffect(() => {
    setReplayIndex(0);
    setIsReplaying(false);
  }, [range, customDate, filtered.length]);

  useEffect(() => {
    if (!isReplaying || filtered.length < 2) return;
    const ms = Math.max(150, Math.floor(800 / replaySpeed));
    const timer = window.setInterval(() => {
      setReplayIndex((prev) => {
        if (prev >= filtered.length - 1) {
          setIsReplaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, ms);
    return () => window.clearInterval(timer);
  }, [isReplaying, filtered.length, replaySpeed]);

  const replayPoint = filtered.length > 0 ? filtered[Math.min(replayIndex, filtered.length - 1)] : null;

  const handleExportCsv = () => {
    const csv = formatHistoryCsv(filtered);
    triggerFileDownload(csv, `pantau-riwayat-${Date.now()}.csv`, 'text/csv;charset=utf-8;');
  };

  const handleExportJson = () => {
    const json = formatHistoryJson(filtered);
    triggerFileDownload(json, `pantau-riwayat-${Date.now()}.json`, 'application/json');
  };

  return (
    <div className="space-y-5">
      {/* Header & Filters */}
      <div className="nb-card bg-white dark:bg-[#202020] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl uppercase">
              {isId ? 'Riwayat & Linimasa Lokasi' : 'Location History & Timeline'}
            </h2>
            <p className="font-mono text-xs opacity-70">
              {isId
                ? `Kebijakan retensi: ${retentionDays === 0 ? 'Selamanya' : `${retentionDays} hari`}`
                : `Retention policy: ${retentionDays === 0 ? 'Forever' : `${retentionDays} days`}`}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={handleExportCsv}
              className="nb-btn bg-[#DFFF00] text-[#111111] font-bold uppercase text-xs px-3 py-2 inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={2.5} />
              CSV
            </button>
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={handleExportJson}
              className="nb-btn bg-[#A78BFA] text-[#111111] font-bold uppercase text-xs px-3 py-2 inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={2.5} />
              JSON
            </button>
            <button
              type="button"
              disabled={historyPoints.length === 0}
              onClick={() => setConfirmClearOpen(true)}
              className="nb-btn bg-[#FF5A36] text-[#111111] font-bold uppercase text-xs px-3 py-2 inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" strokeWidth={2.5} />
              {isId ? 'Hapus' : 'Delete'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'today', label: isId ? 'Hari Ini' : 'Today' },
              { id: 'week', label: isId ? '7 Hari' : '7 Days' },
              { id: 'month', label: isId ? '30 Hari' : '30 Days' },
              { id: 'all', label: isId ? 'Semua' : 'All' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setRange(item.id)}
              className={`nb-btn text-xs font-bold uppercase px-3 py-1.5 ${
                range === item.id ? 'bg-[#111111] text-[#DFFF00]' : 'bg-white text-[#111111]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <label className="inline-flex items-center gap-2 font-mono text-xs ml-auto">
            <Calendar className="w-4 h-4" />
            <input
              type="date"
              value={customDate}
              onChange={(e) => {
                setCustomDate(e.target.value);
                setRange('custom');
              }}
              aria-label={isId ? 'Filter tanggal' : 'Filter date'}
              className="nb-input px-2.5 py-1 text-xs font-mono"
            />
          </label>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="nb-card-sm bg-[#DFFF00] text-[#111111] p-4">
          <span className="font-mono text-[10px] font-bold uppercase opacity-75">
            {isId ? 'TOTAL JARAK' : 'TOTAL DISTANCE'}
          </span>
          <p className="font-mono text-2xl md:text-3xl font-bold tabular-nums mt-1">
            {formatDistance(stats.totalDistanceMeters)}
          </p>
        </div>
        <div className="nb-card-sm bg-white dark:bg-[#202020] p-4">
          <span className="font-mono text-[10px] font-bold uppercase opacity-70">
            {isId ? 'DURASI PERJALANAN' : 'DURATION'}
          </span>
          <p className="font-mono text-2xl md:text-3xl font-bold tabular-nums mt-1">
            {formatDuration(stats.durationMs)}
          </p>
        </div>
        <div className="nb-card-sm bg-white dark:bg-[#202020] p-4">
          <span className="font-mono text-[10px] font-bold uppercase opacity-70">
            {isId ? 'TITIK TERCATAT' : 'RECORDED POINTS'}
          </span>
          <p className="font-mono text-2xl md:text-3xl font-bold tabular-nums mt-1">
            {stats.pointCount}
          </p>
        </div>
        <div className="nb-card-sm bg-white dark:bg-[#202020] p-4">
          <span className="font-mono text-[10px] font-bold uppercase opacity-70">
            {isId ? 'KECEPATAN RATA-RATA' : 'AVG SPEED'}
          </span>
          <p className="font-mono text-2xl md:text-3xl font-bold tabular-nums mt-1">
            {formatSpeedKmh(stats.averageSpeedMps)} <span className="text-xs">km/h</span>
          </p>
        </div>
      </div>

      {/* Historical Route Map & Replay Controls */}
      <section className="nb-card bg-white dark:bg-[#202020] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base uppercase">
            {isId ? 'Putar Ulang Rute' : 'Route Replay'}
          </h3>
          {filtered.length >= 2 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (replayIndex >= filtered.length - 1) setReplayIndex(0);
                  setIsReplaying((r) => !r);
                }}
                className="nb-btn bg-[#DFFF00] text-[#111111] font-bold uppercase text-xs px-3 py-1.5 inline-flex items-center gap-1.5"
              >
                {isReplaying ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
                {isReplaying ? (isId ? 'Jeda' : 'Pause') : isId ? 'Putar' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsReplaying(false);
                  setReplayIndex(0);
                }}
                className="nb-btn bg-white text-[#111111] font-bold uppercase text-xs px-2.5 py-1.5"
                aria-label="Reset replay"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={2.5} />
              </button>
              <button
                type="button"
                onClick={() => setReplaySpeed((s) => (s === 1 ? 2 : s === 2 ? 4 : 1))}
                className="nb-btn bg-[#A78BFA] text-[#111111] font-mono font-bold text-xs px-2.5 py-1.5"
              >
                {replaySpeed}x
              </button>
            </div>
          )}
        </div>

        <PantauMap
          currentFix={null}
          trail={[]}
          historicalTrail={filtered}
          replayPoint={replayPoint}
          geofences={geofences}
          trackingState="PAUSED"
          compact
        />

        {filtered.length >= 2 && (
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={filtered.length - 1}
              value={Math.min(replayIndex, filtered.length - 1)}
              onChange={(e) => {
                setIsReplaying(false);
                setReplayIndex(Number(e.target.value));
              }}
              aria-label="Garis waktu putar ulang rute"
              className="flex-1 accent-[#111111]"
            />
            <span className="font-mono text-xs font-bold tabular-nums shrink-0">
              {replayIndex + 1}/{filtered.length}
            </span>
          </div>
        )}
      </section>

      {/* Chronological Timeline List */}
      <section className="nb-card bg-white dark:bg-[#202020] overflow-hidden">
        <div className="p-4 border-b-[3px] border-[#111111] dark:border-white flex items-center justify-between">
          <h3 className="font-display text-base uppercase">
            {isId ? 'Linimasa Koordinat' : 'Coordinate Timeline'}
          </h3>
          <span className="font-mono text-xs opacity-70 tabular-nums">
            {filtered.length} {isId ? 'entri' : 'entries'}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="font-display text-base uppercase">
              {isId ? 'Belum Ada Riwayat Tercatat' : 'No History Recorded Yet'}
            </p>
            <p className="text-xs font-mono opacity-75 max-w-md mx-auto">
              {isId
                ? 'Mulai pelacakan GPS dari Dashboard untuk merekam perjalanan asli perangkat Anda secara otomatis.'
                : 'Start GPS tracking from the Dashboard to automatically record your real device journey.'}
            </p>
          </div>
        ) : (
          <div className="max-h-[420px] overflow-y-auto divide-y-[2px] divide-[#111111] dark:divide-white/30">
            {[...filtered].reverse().slice(0, 120).map((pt, idx, arr) => {
              const prev = arr[idx + 1];
              const delta = prev
                ? haversineDistanceMeters(prev.lat, prev.lng, pt.lat, pt.lng)
                : 0;
              return (
                <div
                  key={pt.id}
                  className="p-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F5F0E8] dark:hover:bg-[#2a2a2a] transition-colors"
                >
                  <div className="space-y-0.5">
                    <p className="font-mono text-xs font-bold tabular-nums">
                      {new Date(pt.timestamp).toLocaleString(isId ? 'id-ID' : 'en-US')}
                    </p>
                    <p className="font-mono text-xs opacity-80 tabular-nums">
                      {formatCoord(pt.lat, 6)}, {formatCoord(pt.lng, 6)} · ±{Math.round(pt.accuracy)}m
                    </p>
                  </div>
                  <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
                    <span>{formatSpeedKmh(pt.speed)} km/h</span>
                    <span>{delta > 0 ? `+${formatDistance(delta)}` : '0 m'}</span>
                    <span
                      className={`px-2 py-0.5 border-[2px] border-[#111111] text-[10px] font-bold uppercase ${
                        pt.movementState === 'MOVING'
                          ? 'bg-[#DFFF00] text-[#111111]'
                          : 'bg-[#A78BFA] text-[#111111]'
                      }`}
                    >
                      {pt.movementState}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmClearOpen}
        title={isId ? 'Hapus Riwayat Lokasi?' : 'Delete Location History?'}
        message={
          isId
            ? 'Semua titik riwayat perjalanan lokal dan di Cloud Firestore akan dihapus permanen.'
            : 'All recorded local and Cloud Firestore location history points will be permanently deleted.'
        }
        confirmLabel={isId ? 'Ya, Hapus Semua' : 'Delete All'}
        cancelLabel={isId ? 'Batal' : 'Cancel'}
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          setConfirmClearOpen(false);
          onClearHistory();
        }}
      />
    </div>
  );
}
