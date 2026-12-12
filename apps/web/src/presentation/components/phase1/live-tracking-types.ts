export const MAMONAL_DEFAULT_COORDS = {
  lat: 10.3235,
  lng: -75.5008,
} as const;

export type DispatchPurpose = 'traslado' | 'mantenimiento' | 'compra' | 'entrega';

export const PURPOSE_META: Record<
  DispatchPurpose,
  {
    label: string;
    shortLabel: string;
    emoji: string;
    badgeClass: string;
    chipActiveClass: string;
    description: string;
  }
> = {
  traslado: {
    label: 'Traslado de equipo',
    shortLabel: 'Traslado',
    emoji: '🚚',
    badgeClass: 'bg-blue-50 text-blue-700 ring-1 ring-blue-600/20',
    chipActiveClass: 'border-blue-600 bg-blue-600 text-white shadow-sm',
    description: 'Mover herramientas o equipos entre bodega y frente',
  },
  mantenimiento: {
    label: 'Mantenimiento',
    shortLabel: 'Mantenimiento',
    emoji: '🔧',
    badgeClass: 'bg-amber-50 text-amber-800 ring-1 ring-amber-600/20',
    chipActiveClass: 'border-amber-600 bg-amber-600 text-white shadow-sm',
    description: 'Soporte técnico o taller en sitio',
  },
  compra: {
    label: 'Compra / Recogida',
    shortLabel: 'Compra',
    emoji: '🛒',
    badgeClass: 'bg-violet-50 text-violet-700 ring-1 ring-violet-600/20',
    chipActiveClass: 'border-violet-600 bg-violet-600 text-white shadow-sm',
    description: 'Recoger materiales en proveedor y llevar a obra',
  },
  entrega: {
    label: 'Entrega directa',
    shortLabel: 'Entrega',
    emoji: '📦',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20',
    chipActiveClass: 'border-emerald-600 bg-emerald-600 text-white shadow-sm',
    description: 'Entrega de pedido o remisión al supervisor',
  },
};

export interface MamonalSite {
  id: string;
  code: string;
  name: string;
  zone: string;
  lat: number;
  lng: number;
  kind: 'bodega' | 'frente';
  supervisor?: string;
}

export const MAMONAL_SITES: readonly MamonalSite[] = [
  {
    id: 'bodega-ilk',
    code: 'BOD',
    name: 'Bodega Central ILK',
    zone: 'Mamonal Km 4',
    lat: 10.3545,
    lng: -75.5092,
    kind: 'bodega',
    supervisor: 'Coordinación Bodega',
  },
  {
    id: 'f-contecar',
    code: 'MAM-09',
    name: 'Contecar Muelle 3',
    zone: 'Mamonal Km 2',
    lat: 10.3698,
    lng: -75.5174,
    kind: 'frente',
    supervisor: 'Ing. Mateo Vélez',
  },
  {
    id: 'f-ajover',
    code: 'MAM-08',
    name: 'Ajover Planta Tanques',
    zone: 'Mamonal Km 5',
    lat: 10.3482,
    lng: -75.5071,
    kind: 'frente',
    supervisor: 'Téc. Óscar Pérez',
  },
  {
    id: 'f-artel',
    code: 'MAM-04',
    name: 'Artelcol Bodega Sur',
    zone: 'Mamonal Km 6',
    lat: 10.3418,
    lng: -75.5055,
    kind: 'frente',
    supervisor: 'Téc. Jorge Salgado',
  },
  {
    id: 'f-lami',
    code: 'MAM-03',
    name: 'Lamitech Línea 2',
    zone: 'Mamonal Km 7',
    lat: 10.3352,
    lng: -75.5038,
    kind: 'frente',
    supervisor: 'Ing. Andrés Barrios',
  },
  {
    id: 'f-esen',
    code: 'MAM-05',
    name: 'Esenttia Polipropileno',
    zone: 'Mamonal Km 8',
    lat: 10.3296,
    lng: -75.5029,
    kind: 'frente',
    supervisor: 'Ing. Diana Correa',
  },
  {
    id: 'f-orbia',
    code: 'MAM-07',
    name: 'Mexichem / Orbia',
    zone: 'Mamonal Km 9',
    lat: 10.3238,
    lng: -75.5015,
    kind: 'frente',
    supervisor: 'Ing. Sofía Julio',
  },
  {
    id: 'f-eco',
    code: 'MAM-02',
    name: 'Ecopetrol Refinería',
    zone: 'Mamonal Km 10',
    lat: 10.3182,
    lng: -75.4998,
    kind: 'frente',
    supervisor: 'Ing. Laura Paternina',
  },
  {
    id: 'f-yara',
    code: 'MAM-01',
    name: 'Yara Planta Urea',
    zone: 'Mamonal Km 11',
    lat: 10.3112,
    lng: -75.4981,
    kind: 'frente',
    supervisor: 'Ing. Carlos Mendoza',
  },
  {
    id: 'f-abocol',
    code: 'MAM-10',
    name: 'Abocol / Monómeros',
    zone: 'Mamonal Km 11',
    lat: 10.3084,
    lng: -75.5019,
    kind: 'frente',
    supervisor: 'Ing. Valeria Gómez',
  },
  {
    id: 'f-argos',
    code: 'MAM-06',
    name: 'Argos Terminal',
    zone: 'Mamonal Km 12',
    lat: 10.3016,
    lng: -75.4968,
    kind: 'frente',
    supervisor: 'Ing. Felipe Morales',
  },
];

export interface GpsBreadcrumb {
  lat: number;
  lng: number;
  timestamp?: string | null;
  speedKmh?: number | null;
}

export type CargoType = 'andamio' | 'herramienta' | 'equipo' | 'material';

export const CARGO_META: Record<CargoType, { label: string; emoji: string }> = {
  andamio: { label: 'Andamios', emoji: '🏗️' },
  herramienta: { label: 'Herramientas', emoji: '🔧' },
  equipo: { label: 'Equipos', emoji: '⚙️' },
  material: { label: 'Materiales', emoji: '📦' },
};

export function normalizeCargoType(raw: unknown): CargoType {
  const value = (typeof raw === 'string' ? raw : '').trim().toLowerCase();
  if (value.startsWith('herramient') || value === 'tool' || value === 'tools') return 'herramienta';
  if (value.startsWith('equip')) return 'equipo';
  if (value.startsWith('material')) return 'material';
  return 'andamio';
}

/** Haversine distance in km between two points. */
export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function pathDistanceKm(points: ReadonlyArray<{ lat: number; lng: number }>): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const cur = points[i];
    if (prev && cur) total += haversineKm(prev, cur);
  }
  return total;
}

export function isDeliveredStatus(status: string): boolean {
  const s = status.toLowerCase();
  return s === 'entregado' || s === 'delivered';
}

export interface LiveTrackingDispatch {
  id: string;
  cargoType: CargoType;
  pickupLocation: string | null;
  pickupLat: number | null;
  pickupLng: number | null;
  checkedInAt: string | null;
  checkinMediaUrl: string | null;
  deliveryMediaUrl: string | null;
  distanceKm: number | null;
  durationMinutes: number | null;
  code: string;
  trackingToken: string;
  driverName: string;
  driverType: string;
  purpose: DispatchPurpose;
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
  breadcrumbs: GpsBreadcrumb[];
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

export function normalizePurpose(raw: unknown): DispatchPurpose {
  const value = (readString(raw) ?? '').toLowerCase();
  if (value === 'mantenimiento' || value === 'maintenance') return 'mantenimiento';
  if (value === 'compra' || value === 'purchase' || value === 'recogida') return 'compra';
  if (value === 'entrega' || value === 'delivery') return 'entrega';
  return 'traslado';
}

function normalizeBreadcrumbs(raw: unknown): GpsBreadcrumb[] {
  if (!Array.isArray(raw)) return [];
  const points: GpsBreadcrumb[] = [];
  for (const item of raw) {
    const rec = asRecord(item);
    if (!rec) continue;
    const lat = readNumber(rec.lat) ?? readNumber(rec.latitude);
    const lng = readNumber(rec.lng) ?? readNumber(rec.longitude);
    if (lat === null || lng === null) continue;
    points.push({
      lat,
      lng,
      timestamp: readString(rec.timestamp) ?? readString(rec.recordedAt) ?? readString(rec.at),
      speedKmh: readNumber(rec.speedKmh) ?? readNumber(rec.speed),
    });
  }
  return points;
}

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

  const breadcrumbs = normalizeBreadcrumbs(
    raw.breadcrumbs ?? raw.trail ?? raw.points ?? raw.locations ?? raw.history,
  );

  return {
    id,
    cargoType: normalizeCargoType(raw.cargoType ?? raw.cargo),
    pickupLocation: readString(raw.pickupLocation),
    pickupLat: readNumber(raw.pickupLat),
    pickupLng: readNumber(raw.pickupLng),
    checkedInAt: readString(raw.checkedInAt),
    checkinMediaUrl: readString(raw.checkinMediaUrl),
    deliveryMediaUrl: readString(raw.deliveryMediaUrl),
    distanceKm: readNumber(raw.distanceKm),
    durationMinutes: readNumber(raw.durationMinutes),
    code:
      readString(raw.code) ??
      (token ? `DSP-${token.slice(0, 6).toUpperCase()}` : `DSP-${id.slice(0, 6).toUpperCase()}`),
    trackingToken: token,
    driverName: readString(raw.driverName) ?? 'Conductor / Bodeguero',
    driverType,
    purpose: normalizePurpose(raw.purpose ?? raw.missionType ?? raw.tripType),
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
    breadcrumbs,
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
  if (normalized === 'pendiente_checkin') {
    return {
      label: 'Pendiente de check-in',
      badgeClass: 'bg-slate-100 text-slate-700 ring-1 ring-slate-300',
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
