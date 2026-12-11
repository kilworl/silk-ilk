'use client';

import {
  AlertTriangle,
  CalendarCheck2,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  PlusCircle,
  Radio,
  RefreshCw,
  Truck,
  WifiOff,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Card } from '../ui/card';
import {
  buildOsmEmbedUrl,
  buildOsmOpenUrl,
  computeElapsedMinutes,
  formatDispatchStatus,
  formatRelativePing,
  MAMONAL_DEFAULT_COORDS,
  normalizeDispatchList,
  normalizeSingleDispatch,
  type LiveTrackingDispatch,
} from './live-tracking-types';
import {
  TRANSPORT_LABELS,
  type DispatchOrder,
  type TransportType,
  type WeeklyPlanItem,
} from './types';

interface LogisticsTrackingPanelProps {
  dispatches: DispatchOrder[];
  weeklyPlan: WeeklyPlanItem[];
  onChangeWeeklyTransport: (id: string, transport: TransportType) => void;
  onConfirmWeeklyItem: (id: string) => void;
}

const POLL_INTERVAL_MS = 5_000;

function mapFallbackDispatches(items: DispatchOrder[]): LiveTrackingDispatch[] {
  const now = Date.now();
  return items.map((d) => ({
    id: d.id,
    code: d.code,
    trackingToken: '',
    driverName: d.driverName,
    driverType: d.driverType,
    plate: d.plate,
    vehicleType: d.transport,
    origin: d.origin,
    destination: d.destination,
    frontName: d.frontName,
    itemsSummary: d.itemsSummary,
    status: d.status,
    slaTargetMin: d.slaTargetMin,
    dispatchedAt: new Date(now - d.elapsedMin * 60_000).toISOString(),
    createdAt: new Date(now - d.elapsedMin * 60_000).toISOString(),
    deliveredAt: null,
    expiresAt: null,
    lastLat: d.lastLat,
    lastLng: d.lastLng,
    lastAccuracy: null,
    lastSpeedKmh: d.speedKmh,
    lastPingAt: null,
    receiverName: null,
    signatureHash: null,
  }));
}

export function LogisticsTrackingPanel({
  dispatches: fallbackDispatches,
  weeklyPlan,
  onChangeWeeklyTransport,
  onConfirmWeeklyItem,
}: LogisticsTrackingPanelProps) {
  const [liveDispatches, setLiveDispatches] = useState<LiveTrackingDispatch[]>([]);
  const [apiState, setApiState] = useState<'loading' | 'live' | 'offline'>('loading');
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  // Create new live dispatch form state
  const [driverName, setDriverName] = useState('');
  const [driverType, setDriverType] = useState<'externo' | 'bodeguero'>('externo');
  const [plate, setPlate] = useState('');
  const [destination, setDestination] = useState(
    fallbackDispatches[0]?.frontName ?? 'Yara Planta Urea · Mamonal Km 11',
  );
  const [itemsSummary, setItemsSummary] = useState('');
  const [slaMinutes, setSlaMinutes] = useState<number>(60);
  const [creating, setCreating] = useState(false);
  const [lastCreated, setLastCreated] = useState<LiveTrackingDispatch | null>(null);

  const fetchDispatches = useCallback(async (silent = false) => {
    try {
      const response = await fetch('/api/tracking', { cache: 'no-store' });
      const payload = (await response.json().catch(() => null)) as unknown;

      if (!response.ok) {
        setApiState('offline');
        if (!silent) {
          toast.error('No se pudo sincronizar con el servicio de rastreo en vivo');
        }
        return;
      }

      const list = normalizeDispatchList(payload);
      setLiveDispatches(list);
      setApiState('live');
      setLastSyncAt(
        new Date().toLocaleTimeString('es-CO', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      );
      setNowMs(Date.now());
    } catch {
      setApiState('offline');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const syncOnce = async () => {
      if (cancelled) return;
      await fetchDispatches(true);
    };
    const initialTimer = window.setTimeout(() => {
      void syncOnce();
    }, 0);
    const pollId = window.setInterval(() => {
      void syncOnce();
    }, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(initialTimer);
      window.clearInterval(pollId);
    };
  }, [fetchDispatches]);

  useEffect(() => {
    const tickId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15_000);
    return () => window.clearInterval(tickId);
  }, []);

  const displayedDispatches = useMemo(() => {
    if (apiState === 'offline') {
      return mapFallbackDispatches(fallbackDispatches);
    }
    return liveDispatches;
  }, [apiState, fallbackDispatches, liveDispatches]);

  const activeDispatch = useMemo(() => {
    if (displayedDispatches.length === 0) return null;
    return displayedDispatches.find((d) => d.id === selectedId) ?? displayedDispatches[0] ?? null;
  }, [displayedDispatches, selectedId]);

  const buildShareUrl = (token: string): string => {
    if (!token) return '';
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/track/${token}`;
  };

  const buildWhatsAppUrl = (dispatch: LiveTrackingDispatch): string => {
    const url = buildShareUrl(dispatch.trackingToken);
    const text = `Hola ${dispatch.driverName}, aquí tienes el enlace de GPS en vivo SILK para el despacho ${dispatch.code} hacia ${dispatch.destination}: ${url}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  };

  const handleCopyUrl = async (token: string) => {
    const url = buildShareUrl(token);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedToken(token);
      toast.success('Enlace GPS copiado para compartir por WhatsApp');
      window.setTimeout(() => setCopiedToken((curr) => (curr === token ? null : curr)), 2000);
    } catch {
      toast.info(`Copie manualmente: ${url}`);
    }
  };

  const handleCreateDispatch = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanDriver = driverName.trim();
    const cleanDestination = destination.trim();
    if (!cleanDriver || !cleanDestination) {
      toast.error('Ingrese el nombre del conductor/bodeguero y el frente destino.');
      return;
    }

    setCreating(true);
    try {
      const response = await fetch('/api/tracking', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          projectName: cleanDestination,
          driverName: cleanDriver,
          driverType,
          vehicle: plate.trim().toUpperCase() || 'Camioneta ILK',
          itemsSummary: itemsSummary.trim() || 'Despacho operativo hacia frente Mamonal',
          slaMinutes,
        }),
      });

      const body = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;

      if (!response.ok) {
        toast.error(
          body?.error?.message ?? `No se pudo crear el despacho (HTTP ${response.status})`,
        );
        return;
      }

      const created = normalizeSingleDispatch(body);
      if (created) {
        setLastCreated(created);
        setSelectedId(created.id);
        setLiveDispatches((prev) => [created, ...prev.filter((d) => d.id !== created.id)]);
        setApiState('live');
        setDriverName('');
        setPlate('');
        setItemsSummary('');
        toast.success(`Despacho ${created.code} creado · enlace GPS listo para compartir`);
      } else {
        toast.success('Despacho creado correctamente');
        void fetchDispatches(true);
      }
    } catch {
      toast.error('No se pudo conectar con la API para crear el despacho.');
    } finally {
      setCreating(false);
    }
  };

  const mapLat = activeDispatch?.lastLat ?? MAMONAL_DEFAULT_COORDS.lat;
  const mapLng = activeDispatch?.lastLng ?? MAMONAL_DEFAULT_COORDS.lng;
  const mapHasRealFix =
    activeDispatch !== null && activeDispatch.lastLat !== null && activeDispatch.lastLng !== null;

  return (
    <div className="space-y-6">
      {/* Top row: Live Dispatches & OpenStreetMap + New Live Dispatch Form */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Live Dispatches + SLA Mamonal <= 60 min */}
        <Card
          title={
            <span className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-blue-600" aria-hidden />
              Despachos en Vivo · SLA Mamonal ≤ 60 min
            </span>
          }
          action={
            <div className="flex items-center gap-2">
              {apiState === 'live' ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-600/20">
                  <Radio className="h-3 w-3 animate-pulse" aria-hidden />
                  En vivo {lastSyncAt ? `· ${lastSyncAt}` : ''}
                </span>
              ) : apiState === 'offline' ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-600/20">
                  <WifiOff className="h-3 w-3" aria-hidden />
                  Modo respaldo
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                  Sincronizando…
                </span>
              )}
              <button
                type="button"
                onClick={() => void fetchDispatches(false)}
                aria-label="Actualizar despachos"
                className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-slate-100"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden />
              </button>
            </div>
          }
          className="xl:col-span-7"
        >
          {apiState === 'offline' && (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
              <span>
                El servicio de rastreo en vivo no respondió temporalmente. Mostrando vista de
                respaldo; reintentando automáticamente cada 5 segundos.
              </span>
            </div>
          )}

          {apiState === 'live' && displayedDispatches.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center">
              <Truck className="h-8 w-8 text-slate-400" aria-hidden />
              <p className="mt-3 text-sm font-semibold text-slate-800">
                Aún no hay despachos con GPS en vivo
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Cree el primer despacho en el formulario de la derecha para generar un enlace móvil
                y ver al conductor o bodeguero moviéndose en tiempo real en Mamonal.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {displayedDispatches.map((d) => {
                const elapsedMin = computeElapsedMinutes(d, nowMs);
                const remaining = d.slaTargetMin - elapsedMin;
                const pct = Math.min(100, Math.round((elapsedMin / d.slaTargetMin) * 100));
                const isDelivered = d.status.toLowerCase() === 'entregado';
                const tone = isDelivered
                  ? 'bg-emerald-500'
                  : remaining <= 10
                    ? 'bg-rose-500'
                    : remaining <= 20
                      ? 'bg-amber-500'
                      : 'bg-emerald-500';
                const statusInfo = formatDispatchStatus(d.status);
                const isSelected = activeDispatch?.id === d.id;
                const shareUrl = buildShareUrl(d.trackingToken);

                return (
                  <div
                    key={d.id}
                    onClick={() => setSelectedId(d.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(d.id);
                      }
                    }}
                    className={`cursor-pointer rounded-2xl border p-4 transition ${
                      isSelected
                        ? 'border-blue-400 bg-blue-50/40 ring-1 ring-blue-500/20'
                        : 'border-slate-200/80 bg-slate-50/60 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-blue-700">{d.code}</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusInfo.badgeClass}`}
                        >
                          {statusInfo.label}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                            d.driverType === 'externo'
                              ? 'bg-violet-100 text-violet-700'
                              : 'bg-blue-100 text-blue-700'
                          }`}
                        >
                          {d.driverType === 'externo'
                            ? 'Conductor externo'
                            : 'Bodeguero / Flota ILK'}
                        </span>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          isDelivered
                            ? 'bg-emerald-100 text-emerald-700'
                            : remaining <= 10
                              ? 'bg-rose-100 text-rose-700'
                              : remaining <= 20
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5" aria-hidden />
                        {elapsedMin} / {d.slaTargetMin} min
                      </span>
                    </div>

                    <p className="mt-2 text-sm font-semibold text-slate-900">
                      {d.destination} ·{' '}
                      <span className="font-normal text-slate-600">{d.itemsSummary}</span>
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Conductor: <strong>{d.driverName}</strong> ({d.plate}) · Último GPS:{' '}
                      <strong className="text-slate-700">
                        {formatRelativePing(d.lastPingAt, nowMs)}
                      </strong>
                      {d.lastSpeedKmh !== null ? ` · ${d.lastSpeedKmh} km/h` : ''}
                    </p>

                    <div className="mt-3">
                      <div className="mb-1 flex justify-between text-[11px] text-slate-500">
                        <span>
                          {d.lastLat !== null && d.lastLng !== null
                            ? `GPS: ${d.lastLat.toFixed(4)}, ${d.lastLng.toFixed(4)}`
                            : 'Esperando primera señal GPS del conductor'}
                        </span>
                        <span className="font-semibold text-slate-700">
                          {isDelivered
                            ? 'Entregado'
                            : remaining > 0
                              ? `${remaining} min de margen SLA`
                              : 'SLA vencido'}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full transition-all ${tone}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {d.trackingToken && (
                      <div
                        className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-2.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => void handleCopyUrl(d.trackingToken)}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                        >
                          {copiedToken === d.trackingToken ? (
                            <Check className="h-3 w-3" aria-hidden />
                          ) : (
                            <Copy className="h-3 w-3" aria-hidden />
                          )}
                          {copiedToken === d.trackingToken ? 'Copiado' : 'Copiar enlace'}
                        </button>
                        <a
                          href={buildWhatsAppUrl(d)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                        >
                          <MessageCircle className="h-3 w-3" aria-hidden />
                          WhatsApp
                        </a>
                        <a
                          href={shareUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <ExternalLink className="h-3 w-3" aria-hidden />
                          Abrir GPS
                        </a>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Live OpenStreetMap Iframe centered on selected dispatch */}
          <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-900 px-3.5 py-2.5 text-white">
              <div className="flex items-center gap-2 text-xs">
                <MapPin className="h-4 w-4 text-emerald-400" aria-hidden />
                <span className="font-semibold">
                  {activeDispatch
                    ? `${activeDispatch.code} · ${activeDispatch.driverName}`
                    : 'Mapa Operativo Mamonal, Cartagena'}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="font-mono text-emerald-300">
                  {mapHasRealFix
                    ? `${mapLat.toFixed(5)}, ${mapLng.toFixed(5)}`
                    : `${MAMONAL_DEFAULT_COORDS.lat}, ${MAMONAL_DEFAULT_COORDS.lng} (Mamonal)`}
                </span>
                <a
                  href={buildOsmOpenUrl(mapLat, mapLng)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-sky-300 hover:underline"
                >
                  OpenStreetMap
                  <ExternalLink className="h-3 w-3" aria-hidden />
                </a>
              </div>
            </div>
            <iframe
              title="Mapa en vivo de despacho Mamonal"
              src={buildOsmEmbedUrl(mapLat, mapLng)}
              className="h-72 w-full border-0"
              loading="lazy"
            />
          </div>
        </Card>

        {/* Right: Create New Live GPS Dispatch Form + Shareable Link */}
        <Card
          title={
            <span className="flex items-center gap-2">
              <Link2 className="h-5 w-5 text-violet-600" aria-hidden />
              Nuevo despacho con GPS en vivo
            </span>
          }
          className="xl:col-span-5"
        >
          <p className="text-xs text-slate-500">
            Genere un enlace temporal de rastreo GPS para bodegueros o conductores externos sin
            instalar app ni iniciar sesión.
          </p>

          <form onSubmit={(e) => void handleCreateDispatch(e)} className="mt-3 space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label
                  className="text-[11px] font-semibold text-slate-600"
                  htmlFor="live-driver-name"
                >
                  Conductor / Bodeguero
                </label>
                <input
                  id="live-driver-name"
                  type="text"
                  required
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  placeholder="Ej. Héctor Padilla"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-violet-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600" htmlFor="live-plate">
                  Placa / Tipo
                </label>
                <div className="mt-1 flex gap-1.5">
                  <input
                    id="live-plate"
                    type="text"
                    value={plate}
                    onChange={(e) => setPlate(e.target.value)}
                    placeholder="WML-319"
                    className="w-24 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs uppercase text-slate-800 focus:border-violet-500 focus:outline-none"
                  />
                  <select
                    aria-label="Tipo de conductor"
                    value={driverType}
                    onChange={(e) => setDriverType(e.target.value as 'externo' | 'bodeguero')}
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 focus:border-violet-500 focus:outline-none"
                  >
                    <option value="externo">Externo</option>
                    <option value="bodeguero">Bodeguero ILK</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  className="text-[11px] font-semibold text-slate-600"
                  htmlFor="live-destination"
                >
                  Frente destino (Mamonal)
                </label>
                <input
                  id="live-destination"
                  type="text"
                  required
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="Ej. Ecopetrol Refinería Km 10"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-violet-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600" htmlFor="live-sla">
                  Meta SLA
                </label>
                <select
                  id="live-sla"
                  value={slaMinutes}
                  onChange={(e) => setSlaMinutes(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-violet-500 focus:outline-none"
                >
                  <option value={45}>45 min</option>
                  <option value={60}>60 min (Mamonal)</option>
                  <option value={90}>90 min</option>
                  <option value={120}>120 min</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600" htmlFor="live-items">
                Detalle de herramientas / carga
              </label>
              <input
                id="live-items"
                type="text"
                value={itemsSummary}
                onChange={(e) => setItemsSummary(e.target.value)}
                placeholder="Ej. 2x Taladro magnético, 1x Kit LOTO, 4x Arnés"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={creating}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-violet-500 disabled:opacity-50"
            >
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <PlusCircle className="h-4 w-4" aria-hidden />
              )}
              {creating ? 'Creando despacho…' : 'Crear despacho y generar enlace GPS'}
            </button>
          </form>

          {/* Shareable Link Box for newly created or selected dispatch */}
          {(lastCreated ?? activeDispatch)?.trackingToken && (
            <div className="mt-4 rounded-2xl border border-violet-200/80 bg-gradient-to-br from-violet-50/70 to-white p-3.5">
              {(() => {
                const target = lastCreated ?? activeDispatch!;
                const url = buildShareUrl(target.trackingToken);
                const isCopied = copiedToken === target.trackingToken;
                return (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-900">
                        <Radio className="h-3.5 w-3.5 animate-pulse text-emerald-600" aria-hidden />
                        Enlace GPS activo · {target.code}
                      </span>
                      <span className="text-[11px] text-slate-500">{target.plate}</span>
                    </div>

                    <div className="mt-2 flex items-center gap-1.5 rounded-xl border border-violet-200 bg-white px-2.5 py-1.5">
                      <span className="flex-1 truncate font-mono text-[11px] text-slate-700">
                        {url}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyUrl(target.trackingToken)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                      >
                        {isCopied ? (
                          <Check className="h-3 w-3" aria-hidden />
                        ) : (
                          <Copy className="h-3 w-3" aria-hidden />
                        )}
                        {isCopied ? 'Copiado' : 'Copiar'}
                      </button>
                    </div>

                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      <a
                        href={buildWhatsAppUrl(target)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden />
                        Enviar por WhatsApp
                      </a>
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                        Vista conductor
                      </a>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-900 p-3 text-white">
                      <div>
                        <p className="text-[10px] uppercase text-slate-400">Coordenadas</p>
                        <p className="mt-0.5 flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-400">
                          <MapPin className="h-3 w-3 shrink-0" aria-hidden />
                          {target.lastLat !== null && target.lastLng !== null
                            ? `${target.lastLat.toFixed(4)}, ${target.lastLng.toFixed(4)}`
                            : 'Sin ping'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-slate-400">Velocidad</p>
                        <p className="mt-0.5 flex items-center gap-1 font-mono text-xs font-semibold">
                          <Navigation className="h-3 w-3 text-sky-400" aria-hidden />
                          {target.lastSpeedKmh ?? 0} km/h
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase text-slate-400">Destino</p>
                        <p className="mt-0.5 truncate text-xs font-semibold text-amber-300">
                          {target.destination}
                        </p>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          )}
        </Card>
      </div>

      {/* Bottom row: Thursday cutoff -> Monday dispatch planner */}
      <Card
        title={
          <span className="flex items-center gap-2">
            <CalendarCheck2 className="h-5 w-5 text-emerald-600" aria-hidden />
            Planeador Semanal · Corte Jueves 16:00 → Despacho Lunes 06:30
          </span>
        }
        action={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20">
            <Truck className="h-3.5 w-3.5" aria-hidden />
            Consolidación semanal Mamonal
          </span>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
                <th className="pb-2.5 font-semibold">Solicitud</th>
                <th className="pb-2.5 font-semibold">Frente</th>
                <th className="pb-2.5 font-semibold">Registro / Corte Jue 16:00</th>
                <th className="pb-2.5 font-semibold">Carga</th>
                <th className="pb-2.5 font-semibold">Transporte asignado</th>
                <th className="pb-2.5 text-right font-semibold">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {weeklyPlan.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="py-3 font-mono font-bold text-slate-700">{item.code}</td>
                  <td className="py-3 font-semibold text-slate-900">{item.frontName}</td>
                  <td className="py-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        item.withinThursdayCutoff
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {item.requestedAt}
                    </span>
                    <p className="mt-0.5 text-[11px] text-slate-400">{item.assignedDispatch}</p>
                  </td>
                  <td className="py-3 text-slate-600">
                    {item.itemsCount} ítems · {item.weightKg} kg
                  </td>
                  <td className="py-3">
                    <select
                      aria-label={`Transporte para ${item.code}`}
                      value={item.transport}
                      onChange={(e) => {
                        onChangeWeeklyTransport(item.id, e.target.value as TransportType);
                        toast.info(`Transporte actualizado para ${item.code}`);
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
                    >
                      {(Object.keys(TRANSPORT_LABELS) as TransportType[]).map((key) => (
                        <option key={key} value={key}>
                          {TRANSPORT_LABELS[key]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 text-right">
                    {item.confirmed ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                        <Check className="h-3 w-3" aria-hidden />
                        En ruta Lunes
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onConfirmWeeklyItem(item.id);
                          toast.success(
                            `Excepción aprobada: ${item.code} incluido en despacho Lunes`,
                          );
                        }}
                        className="rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-500"
                      >
                        Aprobar excepción
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
