export const MAMONAL_DEFAULT_COORDS = {
  lat: 10.3235,
  lng: -75.5008,
} as const;

export interface LiveTrackingDispatch {
  id: string;
  code: string;
  trackingToken: string;
  driverName: string;
  driverType: string;
  plate: string;
  vehicleType: string;
  origin: string;
  destination: string;
  frontName: string;
  itemsSummary: string;
  status: string;
  slaTargetMin: number;
  dispatchedAt: string | null;
  createdAt: string | null;
  deliveredAt: string | null;
  expiresAt: string | null;
  lastLat: number | null;
  lastLng: number | null;
  lastAccuracy: number | null;
  lastSpeedKmh: number | null;
  lastPingAt: string | null;
  receiverName: string | null;
  signatureHash: string | null;
}

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const readString = (value: unknown): string | null =>
  typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;

const readNumber = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
};

export function normalizeDispatch(raw: Record<string, unknown>): LiveTrackingDispatch {
  const token = readString(raw.trackingToken) ?? readString(raw.token) ?? '';
  const id = readString(raw.id) ?? token ?? `dsp-${Math.random().toString(36).slice(2, 8)}`;
  const destination =
    readString(raw.projectName) ??
    readString(raw.destination) ??
    readString(raw.destinationName) ??
    readString(raw.frontName) ??
    'Frente Mamonal';
  const frontName = readString(raw.frontName) ?? destination;
  const driverType = readString(raw.driverType) ?? 'externo';
  const vehicleLabel =
    readString(raw.vehicle) ?? readString(raw.plate) ?? readString(raw.vehiclePlate) ?? 'Camioneta';

  return {
    id,
    code:
      readString(raw.code) ??
      (token ? `DSP-${token.slice(0, 6).toUpperCase()}` : `DSP-${id.slice(0, 6).toUpperCase()}`),
    trackingToken: token,
    driverName: readString(raw.driverName) ?? 'Conductor / Bodeguero',
    driverType,
    plate: vehicleLabel,
    vehicleType: readString(raw.vehicleType) ?? readString(raw.transport) ?? vehicleLabel,
    origin: readString(raw.origin) ?? readString(raw.originZone) ?? 'Bodega Central ILK · Mamonal',
    destination,
    frontName,
    itemsSummary:
      readString(raw.itemsSummary) ??
      readString(raw.notes) ??
      'Despacho logístico con seguimiento GPS',
    status: readString(raw.status) ?? 'en_ruta',
    slaTargetMin: readNumber(raw.slaTargetMin) ?? readNumber(raw.slaMinutes) ?? 60,
    dispatchedAt: readString(raw.dispatchedAt),
    createdAt: readString(raw.createdAt),
    deliveredAt: readString(raw.deliveredAt),
    expiresAt: readString(raw.expiresAt),
    lastLat: readNumber(raw.lastLat) ?? readNumber(raw.latitude) ?? readNumber(raw.lat),
    lastLng: readNumber(raw.lastLng) ?? readNumber(raw.longitude) ?? readNumber(raw.lng),
    lastAccuracy: readNumber(raw.lastAccuracy) ?? readNumber(raw.accuracy),
    lastSpeedKmh: readNumber(raw.lastSpeedKmh) ?? readNumber(raw.speedKmh) ?? readNumber(raw.speed),
    lastPingAt: readString(raw.lastPingAt) ?? readString(raw.lastLocationAt),
    receiverName: readString(raw.receiverName),
    signatureHash: readString(raw.signatureHash),
  };
}

export function normalizeDispatchList(payload: unknown): LiveTrackingDispatch[] {
  if (Array.isArray(payload)) {
    return payload
      .map((item) => asRecord(item))
      .filter((item): item is Record<string, unknown> => item !== null)
      .map(normalizeDispatch);
  }
  const obj = asRecord(payload);
  if (!obj) return [];

  const listCandidate = obj.dispatches ?? obj.items ?? obj.data;
  if (Array.isArray(listCandidate)) {
    return listCandidate
      .map((item) => asRecord(item))
      .filter((item): item is Record<string, unknown> => item !== null)
      .map(normalizeDispatch);
  }
  return [];
}

export function normalizeSingleDispatch(payload: unknown): LiveTrackingDispatch | null {
  const obj = asRecord(payload);
  if (!obj) return null;

  const nested = asRecord(obj.dispatch) ?? asRecord(obj.data);
  if (nested) return normalizeDispatch(nested);

  if (obj.id || obj.trackingToken || obj.token || obj.destination || obj.driverName) {
    return normalizeDispatch(obj);
  }
  return null;
}

export function buildOsmEmbedUrl(lat: number, lng: number, delta = 0.012): string {
  const minLng = (lng - delta).toFixed(6);
  const minLat = (lat - delta).toFixed(6);
  const maxLng = (lng + delta).toFixed(6);
  const maxLat = (lat + delta).toFixed(6);
  return `https://www.openstreetmap.org/export/embed.html?bbox=${minLng}%2C${minLat}%2C${maxLng}%2C${maxLat}&layer=mapnik&marker=${lat.toFixed(6)}%2C${lng.toFixed(6)}`;
}

export function buildOsmOpenUrl(lat: number, lng: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=16/${lat.toFixed(6)}/${lng.toFixed(6)}`;
}

export function formatDispatchStatus(status: string): {
  label: string;
  badgeClass: string;
} {
  const normalized = status.toLowerCase();
  if (normalized === 'entregado' || normalized === 'delivered') {
    return {
      label: 'Entregado',
      badgeClass: 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-600/20',
    };
  }
  if (normalized === 'llegando' || normalized === 'arriving') {
    return {
      label: 'Llegando al frente',
      badgeClass: 'bg-amber-100 text-amber-800 ring-1 ring-amber-600/20',
    };
  }
  if (normalized === 'en_ruta' || normalized === 'en_camino' || normalized === 'in_transit') {
    return {
      label: 'En camino',
      badgeClass: 'bg-blue-100 text-blue-800 ring-1 ring-blue-600/20',
    };
  }
  if (normalized === 'retrasado' || normalized === 'delayed') {
    return {
      label: 'Retrasado',
      badgeClass: 'bg-rose-100 text-rose-800 ring-1 ring-rose-600/20',
    };
  }
  if (normalized === 'cancelado' || normalized === 'cancelled') {
    return {
      label: 'Cancelado',
      badgeClass: 'bg-slate-200 text-slate-700 ring-1 ring-slate-400/20',
    };
  }
  return {
    label: 'Programado / Cargando',
    badgeClass: 'bg-slate-100 text-slate-700 ring-1 ring-slate-300',
  };
}

export function computeElapsedMinutes(
  dispatch: Pick<LiveTrackingDispatch, 'dispatchedAt' | 'createdAt' | 'deliveredAt'>,
  nowMs: number,
): number {
  const startIso = dispatch.dispatchedAt ?? dispatch.createdAt;
  if (!startIso) return 0;
  const startMs = Date.parse(startIso);
  if (Number.isNaN(startMs)) return 0;
  const endMs = dispatch.deliveredAt ? Date.parse(dispatch.deliveredAt) : nowMs;
  if (Number.isNaN(endMs)) return 0;
  return Math.max(0, Math.floor((endMs - startMs) / 60_000));
}

export function formatRelativePing(iso: string | null, nowMs: number): string {
  if (!iso) return 'Sin señal GPS aún';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 10) return 'Hace unos segundos';
  if (diffSec < 60) return `Hace ${diffSec} s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Hace ${diffMin} min`;
  return new Date(ts).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
}
