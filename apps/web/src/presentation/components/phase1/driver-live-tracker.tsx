'use client';

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flag,
  Loader2,
  MapPin,
  Navigation,
  Radio,
  RefreshCw,
  ShieldCheck,
  Square,
  Truck,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  buildOsmEmbedUrl,
  buildOsmOpenUrl,
  formatDispatchStatus,
  MAMONAL_DEFAULT_COORDS,
  normalizeSingleDispatch,
  PURPOSE_META,
  type LiveTrackingDispatch,
} from './live-tracking-types';
import { SignaturePad } from './signature-pad';

interface DriverLiveTrackerProps {
  token: string;
}

interface LiveCoords {
  lat: number;
  lng: number;
  accuracy: number | null;
  speedKmh: number;
}

const PING_INTERVAL_MS = 5_000;

export function DriverLiveTracker({ token }: DriverLiveTrackerProps) {
  const [dispatch, setDispatch] = useState<LiveTrackingDispatch | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [watching, setWatching] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [coords, setCoords] = useState<LiveCoords | null>(null);
  const [pingCount, setPingCount] = useState(0);
  const [lastPingLabel, setLastPingLabel] = useState<string | null>(null);
  const [submittingStatus, setSubmittingStatus] = useState<string | null>(null);

  const [showDeliveryForm, setShowDeliveryForm] = useState(false);
  const [receiverName, setReceiverName] = useState('');
  const [confirmedSignature, setConfirmedSignature] = useState<{
    dataUrl: string;
    signedAt: string;
    hash: string;
  } | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const lastPingSentAtRef = useRef<number>(0);
  const latestCoordsRef = useRef<LiveCoords | null>(null);
  const currentStatusRef = useRef<string>('en_camino');

  const applyLoadedDispatch = useCallback((normalized: LiveTrackingDispatch) => {
    setDispatch(normalized);
    currentStatusRef.current = normalized.status;
    if (normalized.lastLat !== null && normalized.lastLng !== null) {
      const initialCoords: LiveCoords = {
        lat: normalized.lastLat,
        lng: normalized.lastLng,
        accuracy: normalized.lastAccuracy,
        speedKmh: normalized.lastSpeedKmh ?? 0,
      };
      setCoords(initialCoords);
      latestCoordsRef.current = initialCoords;
    }
    if (normalized.lastPingAt) {
      setLastPingLabel(
        new Date(normalized.lastPingAt).toLocaleTimeString('es-CO', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      );
    }
  }, []);

  const loadDispatch = useCallback(
    async (isCancelled: () => boolean = () => false) => {
      try {
        const response = await fetch(`/api/tracking/${encodeURIComponent(token)}`, {
          cache: 'no-store',
        });
        const payload = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;

        if (isCancelled()) return;

        if (!response.ok) {
          const message =
            payload?.error?.message ??
            (response.status === 404 || response.status === 410
              ? 'Este enlace de rastreo no existe o ya expiró.'
              : `No se pudo cargar el despacho (HTTP ${response.status}).`);
          setLoadError(message);
          setDispatch(null);
          return;
        }

        const normalized = normalizeSingleDispatch(payload);
        if (!normalized) {
          setLoadError('No se encontraron datos válidos para este enlace de rastreo.');
          setDispatch(null);
          return;
        }

        setLoadError(null);
        applyLoadedDispatch(normalized);
      } catch {
        if (isCancelled()) return;
        setLoadError('Sin conexión con el servidor SILK. Verifique su red e intente nuevamente.');
      } finally {
        if (!isCancelled()) {
          setLoading(false);
        }
      }
    },
    [applyLoadedDispatch, token],
  );

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      await loadDispatch(() => cancelled);
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [loadDispatch]);

  const handleRetryLoad = () => {
    setLoading(true);
    setLoadError(null);
    void loadDispatch();
  };

  const stopGpsWatch = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setWatching(false);
  }, []);

  useEffect(() => {
    return () => {
      if (
        watchIdRef.current !== null &&
        typeof navigator !== 'undefined' &&
        navigator.geolocation
      ) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const sendPing = useCallback(
    async (
      payload: {
        lat?: number;
        lng?: number;
        accuracy?: number;
        speedKmh?: number;
        status?: string;
        note?: string;
        signatureDataUrl?: string;
      },
      options?: { silent?: boolean },
    ): Promise<boolean> => {
      try {
        const response = await fetch(`/api/tracking/${encodeURIComponent(token)}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const body = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;

        if (!response.ok) {
          if (!options?.silent) {
            toast.error(body?.error?.message ?? 'No se pudo enviar el reporte al servidor.');
          }
          return false;
        }

        const updated = normalizeSingleDispatch(body);
        if (updated) {
          setDispatch(updated);
          currentStatusRef.current = updated.status;
        } else if (payload.status) {
          currentStatusRef.current = payload.status;
          setDispatch((prev) => (prev ? { ...prev, status: payload.status! } : prev));
        }

        setPingCount((prev) => prev + 1);
        setLastPingLabel(
          new Date().toLocaleTimeString('es-CO', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        );
        return true;
      } catch {
        if (!options?.silent) {
          toast.error('Error de red al enviar el reporte GPS.');
        }
        return false;
      }
    },
    [token],
  );

  const handleStartGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError('Este navegador no soporta geolocalización GPS.');
      toast.error('Geolocalización no disponible en este dispositivo.');
      return;
    }

    setGpsError(null);
    lastPingSentAtRef.current = 0;

    const id = navigator.geolocation.watchPosition(
      (position) => {
        const nextCoords: LiveCoords = {
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
          accuracy: position.coords.accuracy != null ? Math.round(position.coords.accuracy) : null,
          speedKmh:
            position.coords.speed != null && position.coords.speed >= 0
              ? Math.round(position.coords.speed * 3.6)
              : 0,
        };

        setCoords(nextCoords);
        latestCoordsRef.current = nextCoords;
        setGpsError(null);

        const now = Date.now();
        if (now - lastPingSentAtRef.current >= PING_INTERVAL_MS) {
          lastPingSentAtRef.current = now;
          void sendPing(
            {
              lat: nextCoords.lat,
              lng: nextCoords.lng,
              accuracy: nextCoords.accuracy ?? undefined,
              speedKmh: nextCoords.speedKmh,
              status:
                currentStatusRef.current === 'programado' ||
                currentStatusRef.current === 'pendiente'
                  ? 'en_camino'
                  : currentStatusRef.current,
            },
            { silent: true },
          );
        }
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setGpsError(
            'Permiso de ubicación denegado. Active el GPS en el navegador y vuelva a intentarlo.',
          );
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          setGpsError('No se pudo obtener señal GPS. Salga a un espacio abierto.');
        } else {
          setGpsError('Tiempo de espera agotado al obtener ubicación GPS.');
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 15000,
      },
    );

    watchIdRef.current = id;
    setWatching(true);
    toast.success('GPS en vivo iniciado · enviando posición cada 5 segundos');
  };

  const handleStatusUpdate = async (nextStatus: 'en_camino' | 'llegando', label: string) => {
    setSubmittingStatus(nextStatus);
    const current = latestCoordsRef.current;
    const ok = await sendPing({
      lat: current?.lat ?? dispatch?.lastLat ?? MAMONAL_DEFAULT_COORDS.lat,
      lng: current?.lng ?? dispatch?.lastLng ?? MAMONAL_DEFAULT_COORDS.lng,
      accuracy: current?.accuracy ?? undefined,
      speedKmh: current?.speedKmh ?? 0,
      status: nextStatus,
      note: label,
    });
    setSubmittingStatus(null);
    if (ok) {
      toast.success(`Estado actualizado: ${label}`);
    }
  };

  const handleConfirmDelivery = async (signature: {
    dataUrl: string;
    signedAt: string;
    hash: string;
  }) => {
    setSubmittingStatus('entregado');
    const current = latestCoordsRef.current;
    const signer = receiverName.trim() || 'Responsable de frente';
    const ok = await sendPing({
      lat: current?.lat ?? dispatch?.lastLat ?? MAMONAL_DEFAULT_COORDS.lat,
      lng: current?.lng ?? dispatch?.lastLng ?? MAMONAL_DEFAULT_COORDS.lng,
      accuracy: current?.accuracy ?? undefined,
      speedKmh: 0,
      status: 'entregado',
      note: `Recibido por ${signer} · Firma ${signature.hash}`,
      signatureDataUrl: signature.dataUrl,
    });
    setSubmittingStatus(null);
    if (ok) {
      setConfirmedSignature(signature);
      stopGpsWatch();
      toast.success('Entrega confirmada y sellada con firma electrónica');
    }
  };

  const mapLat = coords?.lat ?? dispatch?.lastLat ?? MAMONAL_DEFAULT_COORDS.lat;
  const mapLng = coords?.lng ?? dispatch?.lastLng ?? MAMONAL_DEFAULT_COORDS.lng;
  const hasRealFix = coords !== null || (dispatch?.lastLat !== null && dispatch?.lastLng !== null);
  const statusInfo = formatDispatchStatus(dispatch?.status ?? 'en_ruta');
  const isDelivered = (dispatch?.status ?? '').toLowerCase() === 'entregado';

  if (loading) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center justify-center rounded-3xl bg-white p-10 text-center shadow-xl shadow-slate-900/5">
        <Loader2 className="h-9 w-9 animate-spin text-blue-600" aria-hidden />
        <p className="mt-4 text-sm font-semibold text-slate-800">Cargando despacho en vivo…</p>
        <p className="mt-1 font-mono text-xs text-slate-400">Token: {token}</p>
      </div>
    );
  }

  if (loadError || !dispatch) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-rose-200 bg-white p-7 text-center shadow-xl shadow-slate-900/5">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
          <AlertTriangle className="h-6 w-6" aria-hidden />
        </div>
        <h1 className="mt-4 text-lg font-bold text-slate-900">Enlace de rastreo no disponible</h1>
        <p className="mt-2 text-sm text-slate-600">
          {loadError ?? 'No se encontró información para este despacho.'}
        </p>
        <button
          type="button"
          onClick={handleRetryLoad}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <RefreshCw className="h-4 w-4" aria-hidden />
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-4">
      {/* Header Brand + Dispatch Info */}
      <header className="overflow-hidden rounded-3xl bg-slate-900 p-5 text-white shadow-xl shadow-slate-900/15">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-lg font-bold text-white shadow-md shadow-blue-600/30">
              S
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-300">
                SILK · ILK Ingeniería
              </p>
              <h1 className="text-base font-bold leading-tight">Rastreo GPS en vivo</h1>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${statusInfo.badgeClass}`}
          >
            {statusInfo.label}
          </span>
        </div>

        <div className="mt-4 rounded-2xl bg-white/10 p-3.5 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-sky-300">{dispatch.code}</span>
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-white">
                {PURPOSE_META[dispatch.purpose].emoji} {PURPOSE_META[dispatch.purpose].shortLabel}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-xs text-slate-300">
              <Clock className="h-3.5 w-3.5" aria-hidden />
              SLA ≤ {dispatch.slaTargetMin} min
            </span>
          </div>
          <p className="mt-1.5 text-sm font-semibold text-white">{dispatch.destination}</p>
          <p className="mt-0.5 text-xs text-slate-300">
            {dispatch.origin} → {dispatch.destination}
          </p>
          <p className="mt-2 border-t border-white/10 pt-2 text-xs text-slate-200">
            <Truck className="mr-1 inline h-3.5 w-3.5 text-blue-300" aria-hidden />
            <strong>{dispatch.driverName}</strong> · Placa{' '}
            <span className="font-mono font-semibold">{dispatch.plate}</span>
          </p>
          {dispatch.itemsSummary && (
            <p className="mt-1 text-xs text-slate-300">{dispatch.itemsSummary}</p>
          )}
        </div>
      </header>

      {/* Simple 3-step visual guide for first-time drivers */}
      {!isDelivered && (
        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 text-center text-[11px] font-semibold shadow-sm">
          <div
            className={`rounded-xl px-2 py-1.5 ${
              watching ? 'bg-emerald-50 text-emerald-700' : 'bg-blue-50 text-blue-700'
            }`}
          >
            1. {watching ? 'GPS activo ✓' : 'Activa GPS'}
          </div>
          <div
            className={`rounded-xl px-2 py-1.5 ${
              dispatch.status.toLowerCase() === 'llegando'
                ? 'bg-amber-50 text-amber-800'
                : 'bg-slate-50 text-slate-500'
            }`}
          >
            2. Avisa llegada
          </div>
          <div
            className={`rounded-xl px-2 py-1.5 ${
              showDeliveryForm ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-500'
            }`}
          >
            3. Firma entrega
          </div>
        </div>
      )}

      {/* Primary GPS Toggle CTA */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-lg shadow-slate-900/5">
        {!isDelivered ? (
          <>
            {!watching ? (
              <button
                type="button"
                onClick={handleStartGps}
                className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-blue-600 px-5 py-4 text-base font-bold text-white shadow-lg shadow-blue-600/30 transition hover:bg-blue-500 active:scale-[0.99]"
              >
                <span>📡 Iniciar GPS en vivo</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  stopGpsWatch();
                  toast.info('Transmisión GPS pausada');
                }}
                className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-rose-600 px-5 py-4 text-base font-bold text-white shadow-lg shadow-rose-600/25 transition hover:bg-rose-500 active:scale-[0.99]"
              >
                <Square className="h-4 w-4 fill-current" aria-hidden />
                <span>Detener transmisión GPS</span>
              </button>
            )}

            <div className="mt-3 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <Radio
                  className={`h-4 w-4 ${
                    watching ? 'animate-pulse text-emerald-600' : 'text-slate-400'
                  }`}
                  aria-hidden
                />
                {watching ? 'Transmitiendo ubicación cada 5 s' : 'Toque el botón para iniciar GPS'}
              </span>
              <span className="text-slate-500">
                {lastPingLabel ? `Último ping: ${lastPingLabel}` : 'Sin pings aún'}
              </span>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
            <CheckCircle2 className="h-7 w-7 shrink-0 text-emerald-600" aria-hidden />
            <div>
              <p className="text-sm font-bold">Entrega confirmada en el frente</p>
              <p className="text-xs text-emerald-700">
                La transmisión GPS ha finalizado. Gracias por reportar con SILK.
              </p>
            </div>
          </div>
        )}

        {gpsError && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>{gpsError}</span>
          </div>
        )}

        {/* Live Telemetry Grid */}
        <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-slate-900 p-3.5 text-white">
          <div>
            <p className="text-[10px] uppercase tracking-wide text-slate-400">Coordenadas</p>
            <p className="mt-0.5 flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-400">
              <MapPin className="h-3 w-3 shrink-0" aria-hidden />
              {hasRealFix ? `${mapLat.toFixed(4)}, ${mapLng.toFixed(4)}` : 'Esperando…'}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wide text-slate-400">Velocidad</p>
            <p className="mt-0.5 flex items-center gap-1 font-mono text-xs font-semibold">
              <Navigation className="h-3 w-3 text-sky-400" aria-hidden />
              {coords?.speedKmh ?? dispatch.lastSpeedKmh ?? 0} km/h
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wide text-slate-400">Precisión / Pings</p>
            <p className="mt-0.5 font-mono text-xs font-semibold text-amber-300">
              {coords?.accuracy != null ? `±${coords.accuracy} m` : '—'} · #{pingCount}
            </p>
          </div>
        </div>

        {/* OpenStreetMap Preview */}
        <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
            <span className="font-semibold">
              {hasRealFix ? 'Mapa en vivo (OpenStreetMap)' : 'Zona Mamonal, Cartagena (referencia)'}
            </span>
            <a
              href={buildOsmOpenUrl(mapLat, mapLng)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
            >
              Abrir mapa
              <ExternalLink className="h-3 w-3" aria-hidden />
            </a>
          </div>
          <iframe
            title="Mapa GPS en vivo del despacho"
            src={buildOsmEmbedUrl(mapLat, mapLng)}
            className="h-56 w-full border-0"
            loading="lazy"
          />
        </div>
      </section>

      {/* Quick Status Action Buttons */}
      {!isDelivered && (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-lg shadow-slate-900/5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Reportar estado del recorrido
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <button
              type="button"
              disabled={submittingStatus !== null}
              onClick={() => void handleStatusUpdate('en_camino', 'En camino')}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-bold text-blue-800 transition hover:bg-blue-100 disabled:opacity-50"
            >
              <Truck className="h-4 w-4" aria-hidden />
              En camino
            </button>
            <button
              type="button"
              disabled={submittingStatus !== null}
              onClick={() => void handleStatusUpdate('llegando', 'Llegando al frente')}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800 transition hover:bg-amber-100 disabled:opacity-50"
            >
              <Flag className="h-4 w-4" aria-hidden />
              Llegando al frente
            </button>
            <button
              type="button"
              disabled={submittingStatus !== null}
              onClick={() => setShowDeliveryForm((prev) => !prev)}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-500 disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden />
              Confirmar entrega
            </button>
          </div>

          {showDeliveryForm && (
            <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
              <div>
                <label htmlFor="receiver-name" className="text-xs font-semibold text-slate-700">
                  Nombre de quien recibe en el frente
                </label>
                <input
                  id="receiver-name"
                  type="text"
                  value={receiverName}
                  onChange={(e) => setReceiverName(e.target.value)}
                  placeholder="Ej. Ing. Carlos Mendoza"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <SignaturePad
                signerName={receiverName.trim() || 'Responsable de recepción en frente'}
                confirmedSignature={confirmedSignature}
                onConfirm={(sig) => void handleConfirmDelivery(sig)}
              />
            </div>
          )}
        </section>
      )}

      <footer className="pb-4 text-center text-[11px] text-slate-400">
        Enlace temporal seguro sin cuenta · SILK Logística Mamonal
      </footer>
    </div>
  );
}
