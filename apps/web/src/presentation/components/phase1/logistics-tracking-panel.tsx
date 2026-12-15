'use client';

import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  ExternalLink,
  FileCheck2,
  Loader2,
  MapPin,
  MessageCircle,
  Plus,
  Radio,
  Route,
  RefreshCw,
  Truck,
  WifiOff,
  X,
  ZoomIn,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { CargoBadge, MediaThumb } from './cargo-badge';
import { DispatchStageBar } from './dispatch-stage-bar';
import { LiveFleetMap } from './live-fleet-map';
import {
  computeElapsedMinutes,
  formatDispatchStatus,
  formatRelativePing,
  isDeliveredStatus,
  MAMONAL_SITES,
  normalizeDispatchList,
  normalizeSingleDispatch,
  pathDistanceKm,
  PURPOSE_META,
  type DispatchPurpose,
  type LiveTrackingDispatch,
} from './live-tracking-types';

const POLL_INTERVAL_MS = 5_000;
const PURPOSE_LIST: DispatchPurpose[] = ['traslado', 'mantenimiento', 'compra', 'entrega'];

interface DeliveryProofData {
  signatureDataUrl: string | null;
  deliveryMediaUrl: string | null;
  lastNote: string | null;
}

function readProofText(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function extractProofById(payload: unknown): Record<string, DeliveryProofData> {
  const rawList = Array.isArray(payload)
    ? payload
    : payload && typeof payload === 'object'
      ? ((payload as Record<string, unknown>).dispatches ??
        (payload as Record<string, unknown>).items ??
        (payload as Record<string, unknown>).data)
      : null;

  if (!Array.isArray(rawList)) return {};
  const map: Record<string, DeliveryProofData> = {};
  for (const item of rawList) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const key = readProofText(rec.id) ?? readProofText(rec.trackingToken) ?? readProofText(rec.token);
    if (!key) continue;
    map[key] = {
      signatureDataUrl: readProofText(rec.signatureDataUrl ?? rec.signature_data_url),
      deliveryMediaUrl: readProofText(rec.deliveryMediaUrl ?? rec.delivery_media_url),
      lastNote: readProofText(rec.lastNote ?? rec.last_note),
    };
  }
  return map;
}

export function LogisticsTrackingPanel({ canCreate = true }: { canCreate?: boolean } = {}) {
  const [liveDispatches, setLiveDispatches] = useState<LiveTrackingDispatch[]>([]);
  const [apiState, setApiState] = useState<'loading' | 'live' | 'offline'>('loading');
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [tab, setTab] = useState<'activos' | 'guardadas'>('activos');
  const [fitRouteSignal, setFitRouteSignal] = useState(0);
  const [proofById, setProofById] = useState<Record<string, DeliveryProofData>>({});
  const [previewMedia, setPreviewMedia] = useState<{
    url: string;
    title: string;
    isSignature?: boolean;
  } | null>(null);
  const mapSectionRef = useRef<HTMLDivElement | null>(null);

  // Collapsible modal/drawer for creating a new GPS dispatch
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [purpose, setPurpose] = useState<DispatchPurpose>('traslado');
  const [driverName, setDriverName] = useState('');
  const [driverUserId, setDriverUserId] = useState('');
  const [drivers, setDrivers] = useState<{ id: string; name: string; role: string }[]>([]);
  const [driverType, setDriverType] = useState<'bodeguero' | 'externo'>('bodeguero');
  const [plate, setPlate] = useState('');
  const [destination, setDestination] = useState('');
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
      setProofById(extractProofById(payload));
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
    if (!showCreateForm || drivers.length > 0) return;
    void fetch('/api/tracking/drivers', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { items?: { id: string; name: string; role: string }[] } | null) =>
        setDrivers(body?.items ?? []),
      )
      .catch(() => undefined);
  }, [showCreateForm, drivers.length]);

  useEffect(() => {
    const tickId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15_000);
    return () => window.clearInterval(tickId);
  }, []);

  const displayedDispatches = liveDispatches;

  const activeList = useMemo(
    () => displayedDispatches.filter((d) => !isDeliveredStatus(d.status)),
    [displayedDispatches],
  );
  const savedList = useMemo(
    () =>
      displayedDispatches
        .filter((d) => isDeliveredStatus(d.status))
        .sort((a, b) => Date.parse(b.deliveredAt ?? '') - Date.parse(a.deliveredAt ?? '') || 0),
    [displayedDispatches],
  );

  const handleViewRoute = (id: string) => {
    setSelectedId(id);
    setFitRouteSignal((n) => n + 1);
    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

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
    const purposeLabel = PURPOSE_META[dispatch.purpose].shortLabel;
    const text = `Hola ${dispatch.driverName}, aquí tienes el enlace de GPS en vivo SILK (${purposeLabel} · ${dispatch.code}) hacia ${dispatch.destination}: ${url}`;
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
      toast.error('Ingrese el nombre del conductor/bodeguero y el destino.');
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
          ...(driverUserId ? { driverUserId } : {}),
          driverType,
          purpose,
          vehicle: plate.trim().toUpperCase() || 'Camioneta ILK',
          itemsSummary:
            itemsSummary.trim() || `${PURPOSE_META[purpose].label} hacia ${cleanDestination}`,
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
        const enriched: LiveTrackingDispatch = { ...created, purpose };
        setLastCreated(enriched);
        setSelectedId(enriched.id);
        setLiveDispatches((prev) => [enriched, ...prev.filter((d) => d.id !== enriched.id)]);
        setApiState('live');
        setDriverName('');
        setDriverUserId('');
        setPlate('');
        setItemsSummary('');
        setShowCreateForm(false);
        toast.success(`Envío ${enriched.code} creado · enlace GPS listo para compartir`);
      } else {
        toast.success('Despacho creado correctamente');
        setShowCreateForm(false);
        void fetchDispatches(true);
      }
    } catch {
      toast.error('No se pudo conectar con la API para crear el despacho.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Compact Top Action Bar + 3-Step Beginner Guide */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">Flota y GPS en Vivo · Mamonal</h2>
            {apiState === 'live' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-600/20">
                <Radio className="h-3 w-3 animate-pulse" aria-hidden />
                En vivo {lastSyncAt ? `· ${lastSyncAt}` : ''}
              </span>
            ) : apiState === 'offline' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-600/20">
                <WifiOff className="h-3 w-3" aria-hidden />
                Modo respaldo
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                Sincronizando…
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">
            <span className="font-semibold text-slate-700">1.</span> Crea el envío ·{' '}
            <span className="font-semibold text-slate-700">2.</span> Comparte el enlace por WhatsApp
            · <span className="font-semibold text-slate-700">3.</span> Sigue la ruta en tiempo real
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchDispatches(false)}
            aria-label="Actualizar mapa y despachos"
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 transition hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={() => setShowCreateForm((prev) => !prev)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-blue-600/25 transition hover:bg-blue-500 sm:flex-initial"
            >
              {showCreateForm ? (
                <>
                  <X className="h-4 w-4" aria-hidden />
                  Cerrar formulario
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" aria-hidden />
                  Nuevo envío / traslado GPS
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Newly Created Shareable Link Banner (1-click WhatsApp & Copy) */}
      {lastCreated?.trackingToken && (
        <div className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50/90 to-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  Enlace GPS listo
                </span>
                <span className="font-mono text-xs font-bold text-slate-800">
                  {lastCreated.code}
                </span>
                <span className="text-xs text-slate-600">
                  {lastCreated.driverName} → {lastCreated.destination}
                </span>
              </div>
              <p className="mt-1 truncate font-mono text-[11px] text-slate-500">
                {buildShareUrl(lastCreated.trackingToken)}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyUrl(lastCreated.trackingToken)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                {copiedToken === lastCreated.trackingToken ? (
                  <Check className="h-3.5 w-3.5" aria-hidden />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden />
                )}
                {copiedToken === lastCreated.trackingToken ? 'Copiado' : 'Copiar enlace'}
              </button>
              <a
                href={buildWhatsAppUrl(lastCreated)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden />
                Enviar por WhatsApp
              </a>
              <button
                type="button"
                onClick={() => setLastCreated(null)}
                aria-label="Ocultar aviso"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Collapsible New Dispatch Form (clean & uncluttered) */}
      {showCreateForm && canCreate && (
        <div className="rounded-2xl border border-blue-200/90 bg-white p-5 shadow-lg shadow-blue-900/5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Crear nuevo envío o traslado con GPS en vivo
              </h3>
              <p className="text-xs text-slate-500">
                El conductor o bodeguero solo abre el enlace desde su celular, sin instalar app ni
                iniciar sesión.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              aria-label="Cerrar"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>

          <form onSubmit={(e) => void handleCreateDispatch(e)} className="space-y-4">
            {/* Step 1: Purpose 1-click chips */}
            <div>
              <span className="text-xs font-semibold text-slate-700">
                ¿Cuál es el motivo de la salida?
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PURPOSE_LIST.map((key) => {
                  const meta = PURPOSE_META[key];
                  const active = purpose === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPurpose(key)}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                        active
                          ? meta.chipActiveClass
                          : 'border-slate-200 bg-slate-50/80 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span aria-hidden>{meta.emoji}</span>
                      <span>{meta.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="text-xs font-semibold text-slate-700" htmlFor="live-driver-user">
                  Usuario de la app
                </label>
                <select
                  id="live-driver-user"
                  value={driverUserId}
                  onChange={(e) => {
                    const picked = drivers.find((u) => u.id === e.target.value);
                    setDriverUserId(e.target.value);
                    if (picked) setDriverName(picked.name);
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                >
                  <option value="">Sin asignar (solo enlace)</option>
                  {drivers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} · {u.role}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700" htmlFor="live-driver-name">
                  Conductor / Bodeguero
                </label>
                <input
                  id="live-driver-name"
                  type="text"
                  required
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  placeholder="Ej. Héctor Padilla"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700" htmlFor="live-plate">
                  Placa y tipo
                </label>
                <div className="mt-1 flex gap-1.5">
                  <input
                    id="live-plate"
                    type="text"
                    value={plate}
                    onChange={(e) => setPlate(e.target.value)}
                    placeholder="WML-319"
                    className="w-24 rounded-xl border border-slate-200 bg-white px-2.5 py-2 font-mono text-xs uppercase text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                  <select
                    aria-label="Tipo de conductor"
                    value={driverType}
                    onChange={(e) => setDriverType(e.target.value as 'bodeguero' | 'externo')}
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="bodeguero">Bodeguero ILK</option>
                    <option value="externo">Externo</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700" htmlFor="live-destination">
                  Frente / Destino
                </label>
                <input
                  id="live-destination"
                  type="text"
                  list="mamonal-destinations"
                  required
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="Ej. Yara Planta Urea"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
                <datalist id="mamonal-destinations">
                  {MAMONAL_SITES.map((s) => (
                    <option key={s.id} value={`${s.name} · ${s.zone}`} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700" htmlFor="live-sla">
                  Meta SLA
                </label>
                <select
                  id="live-sla"
                  value={slaMinutes}
                  onChange={(e) => setSlaMinutes(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
                >
                  <option value={45}>45 min</option>
                  <option value={60}>60 min (Estándar Mamonal)</option>
                  <option value={90}>90 min</option>
                  <option value={120}>120 min</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label className="text-xs font-semibold text-slate-700" htmlFor="live-items">
                  ¿Qué lleva o qué trabajo realiza? (Opcional)
                </label>
                <input
                  id="live-items"
                  type="text"
                  value={itemsSummary}
                  onChange={(e) => setItemsSummary(e.target.value)}
                  placeholder="Ej. 2x Taladro magnético, 1x Kit LOTO, 4x Arnés"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={creating}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-500 disabled:opacity-50"
              >
                {creating ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Plus className="h-4 w-4" aria-hidden />
                )}
                {creating ? 'Creando enlace…' : 'Crear y generar enlace GPS'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Main Split: Live Fleet Map (7 cols on desktop, top on mobile) + Active Dispatches List (5 cols) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div ref={mapSectionRef} className="min-w-0 lg:col-span-7">
          <LiveFleetMap
            dispatches={displayedDispatches}
            selectedDispatchId={activeDispatch?.id ?? null}
            onSelectDispatch={setSelectedId}
            nowMs={nowMs}
            fitRouteSignal={fitRouteSignal}
          />
        </div>

        <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm lg:col-span-5">
          <div
            role="tablist"
            aria-label="Recorridos"
            className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-bold"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'activos'}
              onClick={() => setTab('activos')}
              className={`inline-flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-2 transition ${
                tab === 'activos' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'
              }`}
            >
              <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="truncate">Activos ({activeList.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'guardadas'}
              onClick={() => setTab('guardadas')}
              className={`inline-flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-2 transition ${
                tab === 'guardadas' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'
              }`}
            >
              <Route className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="truncate">Rutas guardadas ({savedList.length})</span>
            </button>
          </div>

          {apiState === 'offline' && (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
              <span>
                Sin conexión con el servicio de rastreo: no se muestran despachos. Reintentando
                conexión cada 5 s.
              </span>
            </div>
          )}

          {tab === 'guardadas' ? (
            savedList.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 text-center">
                <Route className="h-8 w-8 text-slate-400" aria-hidden />
                <p className="mt-3 text-sm font-semibold text-slate-800">
                  Aún no hay rutas guardadas
                </p>
                <p className="mt-1 max-w-xs text-xs text-slate-500">
                  Cuando un despacho se entregue, su recorrido quedará aquí.
                </p>
              </div>
            ) : (
              <div className="max-h-[430px] space-y-2.5 overflow-y-auto pr-0.5">
                {savedList.map((d) => {
                  const minutes = d.durationMinutes ?? computeElapsedMinutes(d, nowMs);
                  const km =
                    d.distanceKm ??
                    (d.breadcrumbs.length > 1 ? pathDistanceKm(d.breadcrumbs) : null);
                  const photo = d.checkinMediaUrl ?? d.deliveryMediaUrl;
                  const proof = proofById[d.id] ?? proofById[d.trackingToken];
                  const dispatchExtra = d as LiveTrackingDispatch & Partial<DeliveryProofData>;
                  const signatureUrl = proof?.signatureDataUrl ?? dispatchExtra.signatureDataUrl ?? null;
                  const deliveryPhotoUrl =
                    proof?.deliveryMediaUrl ?? d.deliveryMediaUrl ?? null;
                  const deliveryNote =
                    proof?.lastNote ?? dispatchExtra.lastNote ?? (d.receiverName ? `Recibe: ${d.receiverName}` : null);
                  const hasProof = Boolean(signatureUrl || deliveryPhotoUrl || deliveryNote);
                  const isSelected = activeDispatch?.id === d.id;
                  return (
                    <div
                      key={d.id}
                      className={`rounded-2xl border p-3.5 ${
                        isSelected
                          ? 'border-blue-400 bg-blue-50/40 ring-1 ring-blue-500/20'
                          : 'border-slate-200/80 bg-slate-50/50'
                      }`}
                    >
                      <div className="flex gap-3">
                        {photo ? (
                          <MediaThumb
                            url={photo}
                            label={`Foto de check-in ${d.code}`}
                            className="h-16 w-16 shrink-0 rounded-xl border border-slate-200"
                          />
                        ) : null}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs font-bold text-blue-700">
                              {d.code}
                            </span>
                            <CargoBadge cargo={d.cargoType} />
                          </div>
                          <p className="mt-1 truncate text-xs font-semibold text-slate-900">
                            {d.driverName}{' '}
                            <span className="font-mono font-normal text-slate-500">
                              ({d.plate})
                            </span>
                          </p>
                          <p className="truncate text-xs text-slate-600">
                            {d.pickupLocation ?? d.origin} → {d.destination}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2.5 grid grid-cols-2 gap-2 text-center text-[11px]">
                        <div className="rounded-lg bg-white px-2 py-1.5 ring-1 ring-slate-200">
                          <p className="text-slate-400">Tiempo total</p>
                          <p className="font-bold text-slate-800">{minutes} min</p>
                        </div>
                        <div className="rounded-lg bg-white px-2 py-1.5 ring-1 ring-slate-200">
                          <p className="text-slate-400">Distancia</p>
                          <p className="font-bold text-slate-800">
                            {km !== null ? `${km.toFixed(1)} km` : '—'}
                          </p>
                        </div>
                      </div>
                      {hasProof && (
                        <div className="mt-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-2.5">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-800">
                            <FileCheck2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
                            <span>Comprobante de entrega</span>
                          </div>
                          {deliveryNote && (
                            <p className="mt-1 text-[11.5px] leading-snug text-slate-700">
                              {deliveryNote}
                            </p>
                          )}
                          {(signatureUrl || deliveryPhotoUrl) && (
                            <div
                              className={`mt-2 grid gap-2 ${
                                signatureUrl && deliveryPhotoUrl ? 'grid-cols-2' : 'grid-cols-1'
                              }`}
                            >
                              {signatureUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewMedia({
                                      url: signatureUrl,
                                      title: `Firma electrónica · ${d.code}`,
                                      isSignature: true,
                                    })
                                  }
                                  className="group flex flex-col gap-1 text-left"
                                >
                                  <span className="text-[10.5px] font-semibold text-slate-600">
                                    Firma electrónica
                                  </span>
                                  <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-white p-1.5 transition group-hover:border-blue-400">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={signatureUrl}
                                      alt={`Firma electrónica ${d.code}`}
                                      className="h-20 w-full object-contain"
                                    />
                                    <span className="pointer-events-none absolute bottom-1 right-1 rounded-full bg-slate-900/65 p-1 text-white opacity-80 transition group-hover:opacity-100">
                                      <ZoomIn className="h-3 w-3" aria-hidden />
                                    </span>
                                  </div>
                                </button>
                              )}
                              {deliveryPhotoUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewMedia({
                                      url: deliveryPhotoUrl,
                                      title: `Evidencia fotográfica · ${d.code}`,
                                    })
                                  }
                                  className="group flex flex-col gap-1 text-left"
                                >
                                  <span className="text-[10.5px] font-semibold text-slate-600">
                                    Evidencia fotográfica
                                  </span>
                                  <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-100 transition group-hover:border-blue-400">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={deliveryPhotoUrl}
                                      alt={`Evidencia fotográfica ${d.code}`}
                                      className="h-20 w-full object-cover"
                                    />
                                    <span className="pointer-events-none absolute bottom-1 right-1 rounded-full bg-slate-900/65 p-1 text-white opacity-80 transition group-hover:opacity-100">
                                      <ZoomIn className="h-3 w-3" aria-hidden />
                                    </span>
                                  </div>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => handleViewRoute(d.id)}
                        className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-500"
                      >
                        <Route className="h-3.5 w-3.5" aria-hidden />
                        Ver ruta en el mapa
                      </button>
                    </div>
                  );
                })}
              </div>
            )
          ) : apiState !== 'loading' && activeList.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 text-center">
              <MapPin className="h-8 w-8 text-slate-400" aria-hidden />
              <p className="mt-3 text-sm font-semibold text-slate-800">
                Sin envíos activos ahora mismo
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Presiona <strong>Nuevo envío / traslado GPS</strong> para crear un enlace móvil y
                ver la ubicación en el mapa.
              </p>
              {canCreate && (
                <button
                  type="button"
                  onClick={() => setShowCreateForm(true)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-500"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden />
                  Crear primer envío
                </button>
              )}
            </div>
          ) : (
            <div className="max-h-[430px] space-y-2.5 overflow-y-auto pr-0.5">
              {activeList.map((d) => {
                const elapsedMin = computeElapsedMinutes(d, nowMs);
                const remaining = d.slaTargetMin - elapsedMin;
                const pct = Math.min(100, Math.round((elapsedMin / d.slaTargetMin) * 100));
                const isDelivered = d.status.toLowerCase() === 'entregado';
                const barTone = isDelivered
                  ? 'bg-emerald-500'
                  : remaining <= 10
                    ? 'bg-rose-500'
                    : remaining <= 20
                      ? 'bg-amber-500'
                      : 'bg-emerald-500';
                const statusInfo = formatDispatchStatus(d.status);
                const purposeInfo = PURPOSE_META[d.purpose];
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
                    className={`cursor-pointer rounded-2xl border p-3.5 transition ${
                      isSelected
                        ? 'border-blue-400 bg-blue-50/40 ring-1 ring-blue-500/20'
                        : 'border-slate-200/80 bg-slate-50/50 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-blue-700">{d.code}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${purposeInfo.badgeClass}`}
                        >
                          {purposeInfo.emoji} {purposeInfo.shortLabel}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${statusInfo.badgeClass}`}
                        >
                          {statusInfo.label}
                        </span>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          isDelivered
                            ? 'bg-emerald-100 text-emerald-700'
                            : remaining <= 10
                              ? 'bg-rose-100 text-rose-700'
                              : remaining <= 20
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        <Clock className="h-3 w-3" aria-hidden />
                        {elapsedMin}/{d.slaTargetMin}m
                      </span>
                    </div>

                    <div className="mt-2.5 rounded-xl bg-white/70 px-1 py-2 ring-1 ring-slate-200/70">
                      <DispatchStageBar dispatch={d} compact />
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <CargoBadge cargo={d.cargoType} />
                    </div>

                    <p className="mt-2 text-xs font-semibold text-slate-900">
                      {d.driverName}{' '}
                      <span className="font-mono font-normal text-slate-500">({d.plate})</span>
                    </p>
                    <p className="mt-0.5 truncate text-xs text-slate-600">
                      Destino: <strong className="text-slate-800">{d.destination}</strong>
                    </p>

                    <div className="mt-2.5">
                      <div className="mb-1 flex justify-between gap-2 text-[10.5px] text-slate-500">
                        <span
                          className={
                            !isDelivered &&
                            d.lastPingAt &&
                            nowMs - Date.parse(d.lastPingAt) < 120_000
                              ? 'font-semibold text-emerald-600'
                              : 'text-slate-500'
                          }
                        >
                          {!isDelivered &&
                          d.lastPingAt &&
                          nowMs - Date.parse(d.lastPingAt) < 120_000
                            ? '● Transmitiendo'
                            : `Sin señal · ${formatRelativePing(d.lastPingAt, nowMs)}`}
                        </span>
                        <span className="font-semibold text-slate-700">
                          {isDelivered
                            ? 'Entregado'
                            : remaining > 0
                              ? `${remaining} min restantes`
                              : 'SLA vencido'}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full transition-all ${barTone}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {d.trackingToken && (
                      <div
                        className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-200/70 pt-2"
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
                          {copiedToken === d.trackingToken ? 'Copiado' : 'Copiar link'}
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
                          Abrir
                        </a>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {previewMedia && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewMedia.title}
          onClick={() => setPreviewMedia(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <h3 className="text-sm font-bold text-slate-900">{previewMedia.title}</h3>
              <button
                type="button"
                onClick={() => setPreviewMedia(null)}
                aria-label="Cerrar vista previa"
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <div
              className={`flex flex-1 items-center justify-center overflow-auto p-4 ${
                previewMedia.isSignature ? 'bg-white' : 'bg-slate-900'
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewMedia.url}
                alt={previewMedia.title}
                className="max-h-[75vh] w-auto max-w-full rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
