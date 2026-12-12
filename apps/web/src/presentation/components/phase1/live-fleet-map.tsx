'use client';

import 'leaflet/dist/leaflet.css';
import type * as LeafletTypes from 'leaflet';
import { Crosshair, Globe2, Loader2, Radio } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { scaffoldSvgMarkup } from '../ui/scaffold-icon';
import {
  CARGO_META,
  computeElapsedMinutes,
  formatDispatchStatus,
  formatRelativePing,
  isDeliveredStatus,
  MAMONAL_DEFAULT_COORDS,
  MAMONAL_SITES,
  PURPOSE_META,
  type LiveTrackingDispatch,
} from './live-tracking-types';

interface LiveFleetMapProps {
  dispatches: LiveTrackingDispatch[];
  selectedDispatchId: string | null;
  onSelectDispatch: (id: string) => void;
  nowMs: number;
  /** Bumps whenever the parent wants the map to zoom to the selected route. */
  fitRouteSignal?: number;
}

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const resolveDriverColor = (
  status: string,
): {
  bg: string;
  ring: string;
  pulse: boolean;
} => {
  const normalized = status.toLowerCase();
  if (normalized === 'entregado' || normalized === 'delivered') {
    return { bg: '#2563eb', ring: '#93c5fd', pulse: false };
  }
  if (normalized === 'llegando' || normalized === 'arriving' || normalized === 'cargando') {
    return { bg: '#d97706', ring: '#fcd34d', pulse: true };
  }
  if (normalized === 'retrasado' || normalized === 'delayed') {
    return { bg: '#e11d48', ring: '#fda4af', pulse: true };
  }
  return { bg: '#059669', ring: '#6ee7b7', pulse: true };
};

export function LiveFleetMap({
  dispatches,
  selectedDispatchId,
  onSelectDispatch,
  nowMs,
  fitRouteSignal = 0,
}: LiveFleetMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<typeof LeafletTypes | null>(null);
  const mapRef = useRef<LeafletTypes.Map | null>(null);
  const sitesLayerRef = useRef<LeafletTypes.LayerGroup | null>(null);
  const driversLayerRef = useRef<LeafletTypes.LayerGroup | null>(null);
  const trailLayerRef = useRef<LeafletTypes.LayerGroup | null>(null);
  const driverMarkersRef = useRef<Map<string, LeafletTypes.Marker>>(new Map());

  const [mapReady, setMapReady] = useState(false);

  const selectedDispatch =
    dispatches.find((d) => d.id === selectedDispatchId) ?? dispatches[0] ?? null;

  // Initialize Leaflet map dynamically (SSR-safe for Next.js 16)
  useEffect(() => {
    let disposed = false;
    const markersMap = driverMarkersRef.current;

    const initMap = async () => {
      if (!containerRef.current || mapRef.current) return;
      const L = (await import('leaflet')).default;
      if (disposed || !containerRef.current) return;

      leafletRef.current = L;

      const map = L.map(containerRef.current, {
        center: [MAMONAL_DEFAULT_COORDS.lat, MAMONAL_DEFAULT_COORDS.lng],
        zoom: 13,
        zoomControl: false,
      });

      L.control.zoom({ position: 'bottomright' }).addTo(map);

      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);

      const sitesLayer = L.layerGroup().addTo(map);
      const trailLayer = L.layerGroup().addTo(map);
      const driversLayer = L.layerGroup().addTo(map);

      // Render static Mamonal job sites + Bodega Central
      MAMONAL_SITES.forEach((site) => {
        const isBodega = site.kind === 'bodega';
        const icon = L.divIcon({
          className: '',
          iconSize: [120, 26],
          iconAnchor: [12, 13],
          html: `
            <div style="display:inline-flex;align-items:center;gap:5px;white-space:nowrap;border-radius:9999px;padding:3px 8px 3px 6px;font-size:10.5px;font-weight:700;box-shadow:0 2px 8px rgba(15,23,42,0.16);border:1.5px solid ${
              isBodega ? '#1d4ed8' : '#cbd5e1'
            };background:${isBodega ? '#1e3a8a' : 'rgba(255,255,255,0.95)'};color:${
              isBodega ? '#ffffff' : '#1e293b'
            };">
              <span style="width:7px;height:7px;border-radius:9999px;background:${
                isBodega ? '#60a5fa' : '#3b82f6'
              };display:inline-block;flex-shrink:0;"></span>
              <span>${escapeHtml(site.name.split(' ')[0] ?? site.code)}</span>
            </div>
          `,
        });

        const popupHtml = `
          <div style="min-width:170px;font-size:12px;line-height:1.4;">
            <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#64748b;">
              ${escapeHtml(site.code)} · ${escapeHtml(site.zone)}
            </div>
            <div style="margin-top:2px;font-weight:700;color:#0f172a;">
              ${escapeHtml(site.name)}
            </div>
            ${
              site.supervisor
                ? `<div style="margin-top:4px;font-size:11px;color:#475569;">Responsable: <strong>${escapeHtml(site.supervisor)}</strong></div>`
                : ''
            }
          </div>
        `;

        L.marker([site.lat, site.lng], { icon }).bindPopup(popupHtml).addTo(sitesLayer);
      });

      mapRef.current = map;
      sitesLayerRef.current = sitesLayer;
      trailLayerRef.current = trailLayer;
      driversLayerRef.current = driversLayer;

      // Fit Mamonal corridor nicely on mount
      const bounds = L.latLngBounds(MAMONAL_SITES.map((s) => [s.lat, s.lng] as [number, number]));
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
      setMapReady(true);
    };

    void initMap();

    return () => {
      disposed = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      sitesLayerRef.current = null;
      driversLayerRef.current = null;
      trailLayerRef.current = null;
      markersMap.clear();
    };
  }, []);

  // Update live driver markers & selected driver's breadcrumb trail
  useEffect(() => {
    const L = leafletRef.current;
    const driversLayer = driversLayerRef.current;
    const trailLayer = trailLayerRef.current;
    if (!mapReady || !L || !driversLayer || !trailLayer) return;

    driversLayer.clearLayers();
    trailLayer.clearLayers();
    driverMarkersRef.current.clear();

    dispatches.forEach((dispatch) => {
      const lat = dispatch.lastLat ?? MAMONAL_DEFAULT_COORDS.lat;
      const lng = dispatch.lastLng ?? MAMONAL_DEFAULT_COORDS.lng;
      const isSelected = selectedDispatch?.id === dispatch.id;
      if (isDeliveredStatus(dispatch.status) && !isSelected) return;
      const color = resolveDriverColor(dispatch.status);
      const purposeInfo = PURPOSE_META[dispatch.purpose];
      const statusInfo = formatDispatchStatus(dispatch.status);
      const elapsedMin = computeElapsedMinutes(dispatch, nowMs);
      const pingText = formatRelativePing(dispatch.lastPingAt, nowMs);

      const icon = L.divIcon({
        className: '',
        iconSize: [38, 38],
        iconAnchor: [19, 19],
        html: `
          <div style="position:relative;width:38px;height:38px;display:flex;align-items:center;justify-content:center;">
            ${
              color.pulse
                ? `<span class="silk-driver-pulse" style="position:absolute;inset:3px;border-radius:9999px;background:${color.ring};"></span>`
                : ''
            }
            <div style="position:relative;width:${isSelected ? 34 : 28}px;height:${
              isSelected ? 34 : 28
            }px;border-radius:9999px;background:${color.bg};border:3px solid #ffffff;box-shadow:0 4px 12px rgba(15,23,42,0.32);display:flex;align-items:center;justify-content:center;font-size:${
              isSelected ? 15 : 13
            }px;transition:all 0.2s;">
              ${
                dispatch.cargoType === 'andamio'
                  ? scaffoldSvgMarkup(isSelected ? 22 : 18, '#ffffff', '#fde68a')
                  : `<span>${purposeInfo.emoji}</span>`
              }
            </div>
          </div>
        `,
      });

      const popupHtml = `
        <div style="min-width:210px;font-size:12px;line-height:1.45;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span style="font-family:monospace;font-size:11px;font-weight:800;color:#1d4ed8;">${escapeHtml(dispatch.code)}</span>
            <span style="font-size:10.5px;font-weight:700;padding:2px 7px;border-radius:9999px;background:#f1f5f9;color:#334155;">${escapeHtml(statusInfo.label)}</span>
          </div>
          <div style="margin-top:4px;font-weight:700;color:#0f172a;font-size:13px;">
            ${escapeHtml(dispatch.driverName)}
          </div>
          <div style="margin-top:2px;font-size:11px;color:#475569;">
            ${purposeInfo.emoji} <strong>${escapeHtml(purposeInfo.shortLabel)}</strong> · ${escapeHtml(dispatch.plate)}
          </div>
          <div style="margin-top:2px;font-size:11px;color:#92400e;font-weight:600;">
            ${CARGO_META[dispatch.cargoType].emoji} ${escapeHtml(CARGO_META[dispatch.cargoType].label)}
          </div>
          <div style="margin-top:6px;padding-top:6px;border-top:1px solid #e2e8f0;font-size:11px;color:#334155;">
            <div><strong>Destino:</strong> ${escapeHtml(dispatch.destination)}</div>
            <div><strong>SLA:</strong> ${elapsedMin} / ${dispatch.slaTargetMin} min${
              dispatch.lastSpeedKmh !== null ? ` · ${dispatch.lastSpeedKmh} km/h` : ''
            }</div>
            <div style="color:#64748b;margin-top:2px;">Último GPS: ${escapeHtml(pingText)}</div>
          </div>
        </div>
      `;

      const marker = L.marker([lat, lng], {
        icon,
        zIndexOffset: isSelected ? 1000 : 500,
      })
        .bindPopup(popupHtml)
        .on('click', () => {
          onSelectDispatch(dispatch.id);
        })
        .addTo(driversLayer);

      driverMarkersRef.current.set(dispatch.id, marker);

      // Full travelled route (breadcrumbs) for the selected dispatch
      if (isSelected) {
        const trailCoords: [number, number][] = dispatch.breadcrumbs.map((pt) => [pt.lat, pt.lng]);
        if (dispatch.pickupLat !== null && dispatch.pickupLng !== null) {
          const first = trailCoords[0];
          if (!first || first[0] !== dispatch.pickupLat || first[1] !== dispatch.pickupLng) {
            trailCoords.unshift([dispatch.pickupLat, dispatch.pickupLng]);
          }
        }
        const lastPt = trailCoords[trailCoords.length - 1];
        if (dispatch.lastLat !== null && dispatch.lastLng !== null) {
          if (!lastPt || lastPt[0] !== lat || lastPt[1] !== lng) trailCoords.push([lat, lng]);
        }

        if (trailCoords.length >= 2) {
          L.polyline(trailCoords, {
            color: '#ffffff',
            weight: 8,
            opacity: 0.9,
            lineCap: 'round',
            lineJoin: 'round',
          }).addTo(trailLayer);
          L.polyline(trailCoords, {
            color: color.bg,
            weight: 4.5,
            opacity: 0.95,
            lineCap: 'round',
            lineJoin: 'round',
          }).addTo(trailLayer);

          const startPt = trailCoords[0];
          if (startPt) {
            L.circleMarker(startPt, {
              radius: 6,
              color: '#ffffff',
              weight: 2,
              fillColor: color.bg,
              fillOpacity: 1,
            })
              .bindTooltip(dispatch.pickupLocation ?? 'Inicio de ruta GPS', { direction: 'top' })
              .addTo(trailLayer);
          }
        }
      }
    });
  }, [dispatches, selectedDispatch?.id, mapReady, nowMs, onSelectDispatch]);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!mapReady || !L || !map || fitRouteSignal === 0 || !selectedDispatch) return;
    const pts: [number, number][] = selectedDispatch.breadcrumbs.map((pt) => [pt.lat, pt.lng]);
    if (selectedDispatch.lastLat !== null && selectedDispatch.lastLng !== null) {
      pts.push([selectedDispatch.lastLat, selectedDispatch.lastLng]);
    }
    if (pts.length === 0) return;
    map.fitBounds(L.latLngBounds(pts), { padding: [48, 48], maxZoom: 16 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitRouteSignal, mapReady]);

  const handleFitMamonal = useCallback(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map) return;

    const coords: [number, number][] = MAMONAL_SITES.map((s) => [s.lat, s.lng]);
    dispatches.forEach((d) => {
      if (d.lastLat !== null && d.lastLng !== null) {
        coords.push([d.lastLat, d.lastLng]);
      }
    });

    if (coords.length > 0) {
      map.fitBounds(L.latLngBounds(coords), { padding: [36, 36], maxZoom: 14 });
    }
  }, [dispatches]);

  const handleCenterSelected = useCallback(() => {
    const map = mapRef.current;
    if (!map || !selectedDispatch) return;
    const lat = selectedDispatch.lastLat ?? MAMONAL_DEFAULT_COORDS.lat;
    const lng = selectedDispatch.lastLng ?? MAMONAL_DEFAULT_COORDS.lng;
    map.flyTo([lat, lng], 15, { duration: 0.7 });
    const marker = driverMarkersRef.current.get(selectedDispatch.id);
    if (marker) {
      marker.openPopup();
    }
  }, [selectedDispatch]);

  const activeDriversCount = dispatches.filter((d) => !isDeliveredStatus(d.status)).length;

  return (
    <div className="silk-leaflet-container relative isolate z-0 max-w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-100 shadow-sm">
      {/* Map canvas */}
      <div ref={containerRef} className="h-[340px] w-full sm:h-[420px] lg:h-[480px]" />

      {/* Loading overlay */}
      {!mapReady && (
        <div className="absolute inset-0 z-[500] flex flex-col items-center justify-center bg-slate-50/90 backdrop-blur-sm">
          <Loader2 className="h-7 w-7 animate-spin text-blue-600" aria-hidden />
          <p className="mt-2 text-xs font-semibold text-slate-600">
            Cargando mapa interactivo de Mamonal…
          </p>
        </div>
      )}

      {/* Top overlay: fleet badge + map controls (single wrapping row, never overlapping) */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-[400] flex flex-wrap items-start justify-between gap-1.5">
        <span className="inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full bg-slate-900/90 px-3 py-1.5 text-[11px] font-semibold text-white shadow-md backdrop-blur">
          <Radio className="h-3.5 w-3.5 shrink-0 animate-pulse text-emerald-400" aria-hidden />
          <span className="truncate">
            {activeDriversCount} en ruta · {MAMONAL_SITES.length - 1} frentes
          </span>
        </span>
        <div className="pointer-events-auto flex flex-wrap justify-end gap-1.5">
          <button
            type="button"
            onClick={handleFitMamonal}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200/90 bg-white/95 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 shadow-md backdrop-blur transition hover:bg-slate-50"
          >
            <Globe2 className="h-3.5 w-3.5 shrink-0 text-blue-600" aria-hidden />
            Ver todo Mamonal
          </button>
          {selectedDispatch && (
            <button
              type="button"
              onClick={handleCenterSelected}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-md transition hover:bg-blue-500"
            >
              <Crosshair className="h-3.5 w-3.5 shrink-0" aria-hidden />
              Centrar
            </button>
          )}
        </div>
      </div>

      {/* Bottom-left compact legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] hidden flex-wrap items-center gap-3 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-1.5 text-[10.5px] font-semibold text-slate-700 shadow-sm backdrop-blur sm:inline-flex">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" aria-hidden />
          En camino
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" aria-hidden />
          Llegando
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-600" aria-hidden />
          Entregado
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1 w-4 rounded-full bg-slate-500" aria-hidden />
          Ruta recorrida
        </span>
      </div>
    </div>
  );
}
