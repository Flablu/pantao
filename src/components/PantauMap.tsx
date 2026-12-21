import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Crosshair,
  Layers,
  Minus,
  Navigation2,
  Plus,
  Radio,
} from 'lucide-react';
import type { GeofenceZone, LocationFix, TrackingState } from '../types/pantau';
import { formatCoord } from '../lib/gpsMath';

const DEFAULT_CENTER: [number, number] = [-6.2088, 106.8456]; // Jakarta, Indonesia (neutral default view before GPS lock)

interface PantauMapProps {
  currentFix: LocationFix | null;
  trail: LocationFix[];
  historicalTrail?: LocationFix[];
  replayPoint?: LocationFix | null;
  geofences?: GeofenceZone[];
  trackingState: TrackingState;
  autoFollow?: boolean;
  onAutoFollowChange?: (val: boolean) => void;
  showControls?: boolean;
  compact?: boolean;
  onMapClick?: (lat: number, lng: number) => void;
  pickZoneMode?: boolean;
  externalMarker?: {
    lat: number;
    lng: number;
    accuracy?: number;
    heading?: number | null;
    label: string;
    status: TrackingState;
  } | null;
  className?: string;
}

type TileLayerKey = 'street' | 'topo';

const TILE_LAYERS: Record<TileLayerKey, { url: string; attribution: string; label: string }> = {
  street: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap',
    label: 'Jalan',
  },
  topo: {
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenTopoMap',
    label: 'Topo',
  },
};

function createMarkerIcon(status: TrackingState, heading: number | null | undefined, label?: string) {
  const color =
    status === 'ACTIVE' ? '#DFFF00' : status === 'OFFLINE' ? '#FF5A36' : '#A78BFA';
  const rotation = heading !== null && heading !== undefined && Number.isFinite(heading) ? heading : 0;
  const showPulse = status === 'ACTIVE';

  return L.divIcon({
    className: 'pantau-marker-wrap',
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    html: `
      <div style="position:relative;width:44px;height:44px;display:flex;align-items:center;justify-content:center;">
        ${
          showPulse
            ? `<div class="pantau-pulse-ring" style="position:absolute;width:36px;height:36px;border-radius:9999px;background:${color};border:2px solid #111111;"></div>`
            : ''
        }
        <div style="position:relative;width:28px;height:28px;background:${color};border:3px solid #111111;box-shadow:3px 3px 0px #111111;display:flex;align-items:center;justify-content:center;transform:rotate(${rotation}deg);">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="#111111" stroke="#111111" stroke-width="2">
            <polygon points="12 2 20 21 12 17 4 21 12 2" />
          </svg>
        </div>
        ${
          label
            ? `<div style="position:absolute;top:-26px;left:50%;transform:translateX(-50%);white-space:nowrap;background:#111111;color:#FFFFFF;font-family:'IBM Plex Mono',monospace;font-size:10px;font-weight:700;padding:2px 6px;border:2px solid #111111;">${label.replace(/</g, '&lt;')}</div>`
            : ''
        }
      </div>
    `,
  });
}

function createReplayIcon() {
  return L.divIcon({
    className: 'pantau-marker-wrap',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `
      <div style="width:24px;height:24px;background:#FF5A36;border:3px solid #111111;box-shadow:2px 2px 0px #111111;display:flex;align-items:center;justify-content:center;">
        <div style="width:6px;height:6px;background:#111111;"></div>
      </div>
    `,
  });
}

export function PantauMap({
  currentFix,
  trail,
  historicalTrail = [],
  replayPoint = null,
  geofences = [],
  trackingState,
  autoFollow = true,
  onAutoFollowChange,
  showControls = true,
  compact = false,
  onMapClick,
  pickZoneMode = false,
  externalMarker = null,
  className = '',
}: PantauMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const accuracyRef = useRef<L.Circle | null>(null);
  const trailRef = useRef<L.Polyline | null>(null);
  const histTrailRef = useRef<L.Polyline | null>(null);
  const replayMarkerRef = useRef<L.Marker | null>(null);
  const geofenceGroupRef = useRef<L.LayerGroup | null>(null);
  const hasCenteredRef = useRef(false);
  const onMapClickRef = useRef(onMapClick);
  onMapClickRef.current = onMapClick;

  const [tileKey, setTileKey] = useState<TileLayerKey>('street');

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] = externalMarker
      ? [externalMarker.lat, externalMarker.lng]
      : currentFix
        ? [currentFix.lat, currentFix.lng]
        : historicalTrail.length > 0
          ? [historicalTrail[historicalTrail.length - 1].lat, historicalTrail[historicalTrail.length - 1].lng]
          : DEFAULT_CENTER;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: externalMarker || currentFix || historicalTrail.length > 0 ? 15 : 12,
      zoomControl: false,
      attributionControl: true,
    });

    const layerCfg = TILE_LAYERS.street;
    tileRef.current = L.tileLayer(layerCfg.url, {
      attribution: layerCfg.attribution,
      maxZoom: 19,
    }).addTo(map);

    geofenceGroupRef.current = L.layerGroup().addTo(map);

    map.on('dragstart', () => {
      onAutoFollowChange?.(false);
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      onMapClickRef.current?.(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      markerRef.current = null;
      accuracyRef.current = null;
      trailRef.current = null;
      histTrailRef.current = null;
      replayMarkerRef.current = null;
      geofenceGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }
    const cfg = TILE_LAYERS[tileKey];
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 19,
    }).addTo(map);
  }, [tileKey]);

  // Update live marker & accuracy circle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const target = externalMarker
      ? {
          lat: externalMarker.lat,
          lng: externalMarker.lng,
          accuracy: externalMarker.accuracy ?? 0,
          heading: externalMarker.heading ?? null,
          status: externalMarker.status,
          label: externalMarker.label,
        }
      : currentFix
        ? {
            lat: currentFix.lat,
            lng: currentFix.lng,
            accuracy: currentFix.accuracy,
            heading: currentFix.heading,
            status: trackingState,
            label: undefined,
          }
        : null;

    if (!target) {
      if (markerRef.current) {
        map.removeLayer(markerRef.current);
        markerRef.current = null;
      }
      if (accuracyRef.current) {
        map.removeLayer(accuracyRef.current);
        accuracyRef.current = null;
      }
      return;
    }

    const latlng: [number, number] = [target.lat, target.lng];
    const icon = createMarkerIcon(target.status, target.heading, target.label);

    if (!markerRef.current) {
      markerRef.current = L.marker(latlng, { icon, zIndexOffset: 500 }).addTo(map);
    } else {
      markerRef.current.setLatLng(latlng);
      markerRef.current.setIcon(icon);
    }

    if (target.accuracy > 0) {
      const circleColor = target.status === 'ACTIVE' ? '#DFFF00' : target.status === 'OFFLINE' ? '#FF5A36' : '#A78BFA';
      if (!accuracyRef.current) {
        accuracyRef.current = L.circle(latlng, {
          radius: target.accuracy,
          color: '#111111',
          weight: 2,
          fillColor: circleColor,
          fillOpacity: 0.22,
          dashArray: '6 4',
        }).addTo(map);
      } else {
        accuracyRef.current.setLatLng(latlng);
        accuracyRef.current.setRadius(target.accuracy);
        accuracyRef.current.setStyle({ fillColor: circleColor });
      }
    } else if (accuracyRef.current) {
      map.removeLayer(accuracyRef.current);
      accuracyRef.current = null;
    }

    if (!hasCenteredRef.current || autoFollow) {
      map.setView(latlng, Math.max(map.getZoom(), 15), { animate: hasCenteredRef.current });
      hasCenteredRef.current = true;
    }
  }, [currentFix, externalMarker, trackingState, autoFollow]);

  // Update active live trail
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const coords: [number, number][] = trail.map((p) => [p.lat, p.lng]);
    if (coords.length < 2 || externalMarker) {
      if (trailRef.current) {
        map.removeLayer(trailRef.current);
        trailRef.current = null;
      }
      return;
    }

    if (!trailRef.current) {
      trailRef.current = L.polyline(coords, {
        color: '#111111',
        weight: 5,
        opacity: 0.9,
      }).addTo(map);
    } else {
      trailRef.current.setLatLngs(coords);
    }
  }, [trail, externalMarker]);

  // Update historical trail overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const coords: [number, number][] = historicalTrail.map((p) => [p.lat, p.lng]);
    if (coords.length < 2) {
      if (histTrailRef.current) {
        map.removeLayer(histTrailRef.current);
        histTrailRef.current = null;
      }
      return;
    }

    if (!histTrailRef.current) {
      histTrailRef.current = L.polyline(coords, {
        color: '#A78BFA',
        weight: 4,
        dashArray: '8 6',
        opacity: 0.95,
      }).addTo(map);
    } else {
      histTrailRef.current.setLatLngs(coords);
    }

    if (!currentFix && !externalMarker && coords.length >= 2) {
      const bounds = L.latLngBounds(coords);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
    }
  }, [historicalTrail, currentFix, externalMarker]);

  // Update replay marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!replayPoint) {
      if (replayMarkerRef.current) {
        map.removeLayer(replayMarkerRef.current);
        replayMarkerRef.current = null;
      }
      return;
    }
    const ll: [number, number] = [replayPoint.lat, replayPoint.lng];
    if (!replayMarkerRef.current) {
      replayMarkerRef.current = L.marker(ll, { icon: createReplayIcon(), zIndexOffset: 700 }).addTo(map);
    } else {
      replayMarkerRef.current.setLatLng(ll);
    }
  }, [replayPoint]);

  // Render geofence zones
  useEffect(() => {
    const group = geofenceGroupRef.current;
    if (!group) return;
    group.clearLayers();

    geofences.forEach((z) => {
      const fill = !z.enabled ? '#999999' : z.isInside ? '#DFFF00' : '#FF5A36';
      L.circle([z.lat, z.lng], {
        radius: z.radiusMeters,
        color: '#111111',
        weight: 2.5,
        dashArray: z.enabled ? undefined : '6 6',
        fillColor: fill,
        fillOpacity: z.enabled ? 0.16 : 0.06,
      })
        .bindTooltip(`${z.name} (${z.radiusMeters}m)`, {
          direction: 'top',
          permanent: false,
        })
        .addTo(group);
    });
  }, [geofences]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (externalMarker) {
      map.setView([externalMarker.lat, externalMarker.lng], 16, { animate: true });
      onAutoFollowChange?.(true);
    } else if (currentFix) {
      map.setView([currentFix.lat, currentFix.lng], 16, { animate: true });
      onAutoFollowChange?.(true);
    } else {
      map.setView(DEFAULT_CENTER, 12, { animate: true });
    }
  };

  const handleZoom = (delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.setZoom(map.getZoom() + delta);
  };

  const hasTarget = Boolean(externalMarker || currentFix);

  return (
    <div
      data-testid="pantau-map"
      className={`relative w-full overflow-hidden border-[3px] border-[#111111] dark:border-white bg-[#e5e0d5] dark:bg-[#1a1a1a] ${
        compact ? 'h-[260px] md:h-[300px]' : 'h-[420px] md:h-[540px]'
      } ${pickZoneMode ? 'cursor-crosshair' : ''} ${className}`}
    >
      <div ref={containerRef} className="w-full h-full" />

      {/* Top-left floating transparent status tag */}
      {!hasTarget && historicalTrail.length === 0 && (
        <div className="pointer-events-none absolute top-3 left-3 z-[400] bg-white dark:bg-[#202020] text-[#111111] dark:text-white border-[3px] border-[#111111] dark:border-white px-3 py-1.5 shadow-[3px_3px_0px_#111111] flex items-center gap-2">
          <Radio className="w-4 h-4 text-[#FF5A36]" strokeWidth={2.5} />
          <span className="font-mono text-[11px] font-bold uppercase tracking-wide">
            Menunggu Sinyal GPS
          </span>
        </div>
      )}

      {pickZoneMode && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-[400] bg-[#DFFF00] text-[#111111] border-[3px] border-[#111111] px-3 py-1.5 shadow-[3px_3px_0px_#111111] font-mono text-xs font-bold uppercase">
          Klik peta untuk menentukan titik Geofence
        </div>
      )}

      {/* Right Neo-Brutalist map controls */}
      {showControls && (
        <div className="absolute right-3 top-3 z-[400] flex flex-col gap-2">
          <button
            type="button"
            aria-label="Perbesar peta"
            onClick={() => handleZoom(1)}
            className="nb-btn bg-white text-[#111111] w-10 h-10 flex items-center justify-center"
          >
            <Plus className="w-5 h-5" strokeWidth={3} />
          </button>
          <button
            type="button"
            aria-label="Perkecil peta"
            onClick={() => handleZoom(-1)}
            className="nb-btn bg-white text-[#111111] w-10 h-10 flex items-center justify-center"
          >
            <Minus className="w-5 h-5" strokeWidth={3} />
          </button>
          <button
            type="button"
            aria-label="Pusatkan ke lokasi saat ini"
            onClick={handleRecenter}
            className={`nb-btn w-10 h-10 flex items-center justify-center ${
              autoFollow ? 'bg-[#DFFF00] text-[#111111]' : 'bg-white text-[#111111]'
            }`}
          >
            <Crosshair className="w-5 h-5" strokeWidth={2.5} />
          </button>
          <button
            type="button"
            aria-label="Ganti lapisan peta"
            title={`Layer: ${TILE_LAYERS[tileKey].label}`}
            onClick={() => setTileKey((prev) => (prev === 'street' ? 'topo' : 'street'))}
            className="nb-btn bg-[#A78BFA] text-[#111111] w-10 h-10 flex items-center justify-center"
          >
            <Layers className="w-5 h-5" strokeWidth={2.5} />
          </button>
        </div>
      )}

      {/* Bottom-left coordinate readout */}
      {hasTarget && (
        <div className="absolute bottom-3 left-3 z-[400] bg-[#111111] text-white border-[2px] border-white px-2.5 py-1.5 font-mono text-[11px] tabular-nums flex items-center gap-2">
          <Navigation2 className="w-3.5 h-3.5 text-[#DFFF00]" strokeWidth={2.5} />
          <span>
            {formatCoord(externalMarker ? externalMarker.lat : currentFix?.lat, 5)},{' '}
            {formatCoord(externalMarker ? externalMarker.lng : currentFix?.lng, 5)}
          </span>
        </div>
      )}
    </div>
  );
}
