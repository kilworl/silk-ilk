import crypto from 'node:crypto';
import type pg from 'pg';

export interface TrackingBreadcrumb {
  lat: number;
  lng: number;
  accuracy: number | null;
  speedKmh: number | null;
  note: string | null;
  at: string;
}

export type DispatchPurpose = 'traslado' | 'mantenimiento' | 'compra' | 'entrega';
export type DispatchCargoType = 'andamio' | 'herramienta' | 'equipo' | 'material';
export type DispatchInitialStatus = 'pendiente_checkin' | 'en_camino';

export interface LiveDispatch {
  id: string;
  tenantId: string;
  code: string;
  projectName: string;
  driverName: string;
  driverUserId: string | null;
  driverType: string;
  vehicle: string;
  purpose: DispatchPurpose;
  cargoType: DispatchCargoType;
  pickupLocation: string;
  pickupLat: number | null;
  pickupLng: number | null;
  checkedInAt: string | null;
  checkinMediaUrl: string | null;
  deliveryMediaUrl: string | null;
  distanceKm: number;
  durationMinutes: number | null;
  itemsSummary: string;
  status: string;
  slaMinutes: number;
  trackingToken: string;
  lastLat: number | null;
  lastLng: number | null;
  lastAccuracy: number | null;
  lastSpeedKmh: number | null;
  lastPingAt: string | null;
  breadcrumbs: TrackingBreadcrumb[];
  signatureDataUrl: string | null;
  createdAt: string;
  deliveredAt: string | null;
}

export type LiveDispatchRecord = LiveDispatch;

export interface CreateLiveDispatchInput {
  tenantId?: string;
  projectName: string;
  driverName: string;
  driverUserId?: string;
  driverType?: string;
  vehicle?: string;
  purpose?: DispatchPurpose;
  cargoType?: DispatchCargoType;
  pickupLocation?: string;
  initialStatus?: DispatchInitialStatus;
  itemsSummary: string;
  slaMinutes?: number;
  trackingToken?: string;
}

export interface CheckInDispatchInput {
  lat?: number;
  lng?: number;
  pickupLocation?: string;
  cargoType?: string;
  checkinMediaUrl?: string;
  driverName?: string;
}

export interface RecordPingInput {
  lat?: number;
  lng?: number;
  accuracy?: number;
  speedKmh?: number;
  status?: string;
  note?: string;
  signatureDataUrl?: string;
  deliveryMediaUrl?: string;
}

interface LiveDispatchRow {
  id: string;
  tenant_id: string;
  code: string;
  project_name: string;
  driver_name: string;
  driver_user_id: string | null;
  driver_type: string;
  vehicle: string;
  purpose: string | null;
  cargo_type: string | null;
  pickup_location: string | null;
  pickup_lat: number | null;
  pickup_lng: number | null;
  checked_in_at: Date | string | null;
  checkin_media_url: string | null;
  delivery_media_url: string | null;
  distance_km: number | null;
  duration_minutes: number | null;
  items_summary: string;
  status: string;
  sla_minutes: number;
  tracking_token: string;
  last_lat: number | null;
  last_lng: number | null;
  last_accuracy: number | null;
  last_speed_kmh: number | null;
  last_ping_at: Date | string | null;
  breadcrumbs: unknown;
  signature_data_url: string | null;
  created_at: Date | string;
  delivered_at: Date | string | null;
}

const MAX_BREADCRUMBS = 200;
const DEFAULT_PICKUP_LOCATION = 'Bodega Central Mamonal';
const EARTH_RADIUS_KM = 6371;

const CREATE_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS live_dispatches (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ilk',
  code TEXT NOT NULL,
  project_name TEXT NOT NULL,
  driver_name TEXT NOT NULL,
  driver_type TEXT NOT NULL DEFAULT 'bodeguero',
  vehicle TEXT NOT NULL DEFAULT 'camioneta',
  purpose TEXT NOT NULL DEFAULT 'entrega',
  cargo_type TEXT NOT NULL DEFAULT 'andamio',
  pickup_location TEXT NOT NULL DEFAULT 'Bodega Central Mamonal',
  pickup_lat DOUBLE PRECISION,
  pickup_lng DOUBLE PRECISION,
  checked_in_at TIMESTAMPTZ,
  checkin_media_url TEXT,
  delivery_media_url TEXT,
  distance_km DOUBLE PRECISION NOT NULL DEFAULT 0,
  duration_minutes INTEGER,
  items_summary TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'en_camino',
  sla_minutes INTEGER NOT NULL DEFAULT 60,
  tracking_token TEXT NOT NULL UNIQUE,
  last_lat DOUBLE PRECISION,
  last_lng DOUBLE PRECISION,
  last_accuracy DOUBLE PRECISION,
  last_speed_kmh DOUBLE PRECISION,
  last_ping_at TIMESTAMPTZ,
  breadcrumbs JSONB NOT NULL DEFAULT '[]'::jsonb,
  signature_data_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  delivered_at TIMESTAMPTZ
);
`;

const ALTER_TABLE_SQL = `
ALTER TABLE live_dispatches
  ADD COLUMN IF NOT EXISTS driver_user_id TEXT,
  ADD COLUMN IF NOT EXISTS purpose TEXT NOT NULL DEFAULT 'entrega',
  ADD COLUMN IF NOT EXISTS cargo_type TEXT NOT NULL DEFAULT 'andamio',
  ADD COLUMN IF NOT EXISTS pickup_location TEXT NOT NULL DEFAULT 'Bodega Central Mamonal',
  ADD COLUMN IF NOT EXISTS pickup_lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS pickup_lng DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS checked_in_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS checkin_media_url TEXT,
  ADD COLUMN IF NOT EXISTS delivery_media_url TEXT,
  ADD COLUMN IF NOT EXISTS distance_km DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS duration_minutes INTEGER;
`;

const normalizePurpose = (value: string | null | undefined): DispatchPurpose => {
  if (value === 'traslado' || value === 'mantenimiento' || value === 'compra') {
    return value;
  }
  return 'entrega';
};

const normalizeCargoType = (value: string | null | undefined): DispatchCargoType => {
  if (value === 'herramienta' || value === 'equipo' || value === 'material') {
    return value;
  }
  return 'andamio';
};

const normalizeInitialStatus = (value: string | null | undefined): DispatchInitialStatus => {
  if (value === 'pendiente_checkin') {
    return 'pendiente_checkin';
  }
  return 'en_camino';
};

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

export const haversineDistanceKm = (
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number => {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
};

export const calculateBreadcrumbsDistanceKm = (breadcrumbs: TrackingBreadcrumb[]): number => {
  if (breadcrumbs.length < 2) return 0;
  let totalKm = 0;
  for (let i = 1; i < breadcrumbs.length; i += 1) {
    const prev = breadcrumbs[i - 1]!;
    const curr = breadcrumbs[i]!;
    totalKm += haversineDistanceKm(prev.lat, prev.lng, curr.lat, curr.lng);
  }
  return Math.round(totalKm * 100) / 100;
};

const toIso = (value: Date | string | null | undefined): string | null => {
  if (value == null) return null;
  return value instanceof Date ? value.toISOString() : String(value);
};

const parseBreadcrumbs = (raw: unknown): TrackingBreadcrumb[] => {
  if (Array.isArray(raw)) {
    return raw as TrackingBreadcrumb[];
  }
  if (typeof raw === 'string') {
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as TrackingBreadcrumb[]) : [];
    } catch {
      return [];
    }
  }
  return [];
};

const mapRow = (row: LiveDispatchRow): LiveDispatch => ({
  id: row.id,
  tenantId: row.tenant_id,
  code: row.code,
  projectName: row.project_name,
  driverName: row.driver_name,
  driverUserId: row.driver_user_id ?? null,
  driverType: row.driver_type,
  vehicle: row.vehicle,
  purpose: normalizePurpose(row.purpose),
  cargoType: normalizeCargoType(row.cargo_type),
  pickupLocation: row.pickup_location ?? DEFAULT_PICKUP_LOCATION,
  pickupLat: row.pickup_lat == null ? null : Number(row.pickup_lat),
  pickupLng: row.pickup_lng == null ? null : Number(row.pickup_lng),
  checkedInAt: toIso(row.checked_in_at),
  checkinMediaUrl: row.checkin_media_url ?? null,
  deliveryMediaUrl: row.delivery_media_url ?? null,
  distanceKm: row.distance_km == null ? 0 : Number(row.distance_km),
  durationMinutes: row.duration_minutes == null ? null : Number(row.duration_minutes),
  itemsSummary: row.items_summary,
  status: row.status,
  slaMinutes: Number(row.sla_minutes),
  trackingToken: row.tracking_token,
  lastLat: row.last_lat == null ? null : Number(row.last_lat),
  lastLng: row.last_lng == null ? null : Number(row.last_lng),
  lastAccuracy: row.last_accuracy == null ? null : Number(row.last_accuracy),
  lastSpeedKmh: row.last_speed_kmh == null ? null : Number(row.last_speed_kmh),
  lastPingAt: toIso(row.last_ping_at),
  breadcrumbs: parseBreadcrumbs(row.breadcrumbs),
  signatureDataUrl: row.signature_data_url ?? null,
  createdAt: toIso(row.created_at) ?? new Date().toISOString(),
  deliveredAt: toIso(row.delivered_at),
});

export class LiveTrackingStore {
  private readonly memory = new Map<string, LiveDispatch>();
  private tableReady: Promise<void> | null = null;

  constructor(private readonly pool?: pg.Pool) {}

  private async ensureTable(): Promise<void> {
    if (!this.pool) return;
    if (!this.tableReady) {
      this.tableReady = this.pool
        .query(CREATE_TABLE_SQL)
        .then(() => this.pool!.query(ALTER_TABLE_SQL))
        .then(() => undefined)
        .catch((err) => {
          this.tableReady = null;
          throw err;
        });
    }
    await this.tableReady;
  }

  async listDispatches(filter: { driverUserId?: string } = {}): Promise<LiveDispatch[]> {
    if (!this.pool) {
      return [...this.memory.values()]
        .filter((d) => !filter.driverUserId || d.driverUserId === filter.driverUserId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    await this.ensureTable();
    const { rows } = await this.pool.query<LiveDispatchRow>(
      'SELECT * FROM live_dispatches WHERE ($1::text IS NULL OR driver_user_id = $1) ORDER BY created_at DESC',
      [filter.driverUserId ?? null],
    );
    return rows.map(mapRow);
  }

  async createDispatch(input: CreateLiveDispatchInput): Promise<LiveDispatch> {
    const id = crypto.randomUUID();
    const code = `DSP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const trackingToken = input.trackingToken ?? crypto.randomBytes(16).toString('hex');
    const tenantId = input.tenantId ?? 'ilk';
    const driverType = input.driverType ?? 'bodeguero';
    const vehicle = input.vehicle ?? 'camioneta';
    const purpose = normalizePurpose(input.purpose);
    const slaMinutes = input.slaMinutes ?? 60;
    const cargoType = normalizeCargoType(input.cargoType);
    const pickupLocation = input.pickupLocation?.trim() || DEFAULT_PICKUP_LOCATION;
    const initialStatus = normalizeInitialStatus(input.initialStatus);
    const nowIso = new Date().toISOString();

    if (!this.pool) {
      const dispatch: LiveDispatch = {
        id,
        tenantId,
        code,
        projectName: input.projectName,
        driverName: input.driverName,
        driverUserId: input.driverUserId ?? null,
        driverType,
        vehicle,
        purpose,
        cargoType,
        pickupLocation,
        pickupLat: null,
        pickupLng: null,
        checkedInAt: null,
        checkinMediaUrl: null,
        deliveryMediaUrl: null,
        distanceKm: 0,
        durationMinutes: null,
        itemsSummary: input.itemsSummary,
        status: initialStatus,
        slaMinutes,
        trackingToken,
        lastLat: null,
        lastLng: null,
        lastAccuracy: null,
        lastSpeedKmh: null,
        lastPingAt: null,
        breadcrumbs: [],
        signatureDataUrl: null,
        createdAt: nowIso,
        deliveredAt: null,
      };
      this.memory.set(dispatch.trackingToken, dispatch);
      return dispatch;
    }

    await this.ensureTable();
    const { rows } = await this.pool.query<LiveDispatchRow>(
      `INSERT INTO live_dispatches (
        id, tenant_id, code, project_name, driver_name, driver_type, vehicle, purpose,
        cargo_type, pickup_location, items_summary, status, sla_minutes, tracking_token, driver_user_id
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING *`,
      [
        id,
        tenantId,
        code,
        input.projectName,
        input.driverName,
        driverType,
        vehicle,
        purpose,
        cargoType,
        pickupLocation,
        input.itemsSummary,
        initialStatus,
        slaMinutes,
        trackingToken,
        input.driverUserId ?? null,
      ],
    );
    return mapRow(rows[0]!);
  }

  async getByToken(token: string): Promise<LiveDispatch | null> {
    if (!this.pool) {
      return this.memory.get(token) ?? null;
    }

    await this.ensureTable();
    const { rows } = await this.pool.query<LiveDispatchRow>(
      'SELECT * FROM live_dispatches WHERE tracking_token = $1 LIMIT 1',
      [token],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  }

  async recordPing(token: string, ping: RecordPingInput): Promise<LiveDispatch | null> {
    const existing = await this.getByToken(token);
    if (!existing) return null;

    const nowIso = new Date().toISOString();
    const nextLat = ping.lat ?? existing.lastLat;
    const nextLng = ping.lng ?? existing.lastLng;
    const nextAccuracy = ping.accuracy ?? existing.lastAccuracy;
    const nextSpeedKmh = ping.speedKmh ?? existing.lastSpeedKmh;
    const nextStatus = ping.status ?? existing.status;
    const nextSignature = ping.signatureDataUrl ?? existing.signatureDataUrl;
    const nextDeliveredAt =
      nextStatus === 'entregado' ? (existing.deliveredAt ?? nowIso) : existing.deliveredAt;
    const nextDeliveryMedia = ping.deliveryMediaUrl ?? existing.deliveryMediaUrl;

    let nextBreadcrumbs = existing.breadcrumbs;
    if (ping.lat !== undefined && ping.lng !== undefined) {
      const point: TrackingBreadcrumb = {
        lat: ping.lat,
        lng: ping.lng,
        accuracy: ping.accuracy ?? null,
        speedKmh: ping.speedKmh ?? null,
        note: ping.note ?? null,
        at: nowIso,
      };
      nextBreadcrumbs = [...existing.breadcrumbs, point].slice(-MAX_BREADCRUMBS);
    }
    const nextDistanceKm = calculateBreadcrumbsDistanceKm(nextBreadcrumbs);
    let nextDuration = existing.durationMinutes;
    if (nextStatus === 'entregado' && nextDeliveredAt && nextDuration == null) {
      const startMs = new Date(existing.checkedInAt ?? existing.createdAt).getTime();
      nextDuration = Math.max(
        1,
        Math.round((new Date(nextDeliveredAt).getTime() - startMs) / 60000),
      );
    }

    if (!this.pool) {
      const updated: LiveDispatch = {
        ...existing,
        distanceKm: nextDistanceKm,
        durationMinutes: nextDuration,
        deliveryMediaUrl: nextDeliveryMedia,
        lastLat: nextLat,
        lastLng: nextLng,
        lastAccuracy: nextAccuracy,
        lastSpeedKmh: nextSpeedKmh,
        lastPingAt: nowIso,
        breadcrumbs: nextBreadcrumbs,
        status: nextStatus,
        signatureDataUrl: nextSignature,
        deliveredAt: nextDeliveredAt,
      };
      this.memory.set(token, updated);
      return updated;
    }

    await this.ensureTable();
    const { rows } = await this.pool.query<LiveDispatchRow>(
      `UPDATE live_dispatches
       SET last_lat = $2,
           last_lng = $3,
           last_accuracy = $4,
           last_speed_kmh = $5,
           last_ping_at = $6::timestamptz,
           breadcrumbs = $7::jsonb,
           status = $8,
           signature_data_url = $9,
           delivered_at = $10::timestamptz,
            distance_km = $11,
            duration_minutes = $12,
            delivery_media_url = $13
       WHERE tracking_token = $1
       RETURNING *`,
      [
        token,
        nextLat,
        nextLng,
        nextAccuracy,
        nextSpeedKmh,
        nowIso,
        JSON.stringify(nextBreadcrumbs),
        nextStatus,
        nextSignature,
        nextDeliveredAt,
        nextDistanceKm,
        nextDuration,
        nextDeliveryMedia,
      ],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  }

  async checkInDispatch(token: string, input: CheckInDispatchInput): Promise<LiveDispatch | null> {
    const existing = await this.getByToken(token);
    if (!existing) return null;

    const nowIso = new Date().toISOString();
    const hasPoint = input.lat !== undefined && input.lng !== undefined;
    const pickupLat = hasPoint ? input.lat! : existing.pickupLat;
    const pickupLng = hasPoint ? input.lng! : existing.pickupLng;
    const pickupLocation = input.pickupLocation?.trim() || existing.pickupLocation;
    const cargoType = input.cargoType ? normalizeCargoType(input.cargoType) : existing.cargoType;
    const checkinMediaUrl = input.checkinMediaUrl ?? existing.checkinMediaUrl;
    const driverName = input.driverName?.trim() || existing.driverName;
    const checkedInAt = nowIso;

    let breadcrumbs = existing.breadcrumbs;
    if (hasPoint) {
      breadcrumbs = [
        ...existing.breadcrumbs,
        {
          lat: input.lat!,
          lng: input.lng!,
          accuracy: null,
          speedKmh: null,
          note: 'check-in',
          at: nowIso,
        },
      ].slice(-MAX_BREADCRUMBS);
    }
    const lastLat = hasPoint ? input.lat! : existing.lastLat;
    const lastLng = hasPoint ? input.lng! : existing.lastLng;
    const distanceKm = calculateBreadcrumbsDistanceKm(breadcrumbs);

    if (!this.pool) {
      const updated: LiveDispatch = {
        ...existing,
        driverName,
        status: 'en_camino',
        checkedInAt,
        pickupLat,
        pickupLng,
        pickupLocation,
        cargoType,
        checkinMediaUrl,
        lastLat,
        lastLng,
        lastPingAt: nowIso,
        breadcrumbs,
        distanceKm,
      };
      this.memory.set(token, updated);
      return updated;
    }

    await this.ensureTable();
    const { rows } = await this.pool.query<LiveDispatchRow>(
      `UPDATE live_dispatches
       SET driver_name = $2,
           status = 'en_camino',
           checked_in_at = $3::timestamptz,
           pickup_lat = $4,
           pickup_lng = $5,
           pickup_location = $6,
           cargo_type = $7,
           checkin_media_url = $8,
           last_lat = $9,
           last_lng = $10,
           last_ping_at = $3::timestamptz,
           breadcrumbs = $11::jsonb,
           distance_km = $12
       WHERE tracking_token = $1
       RETURNING *`,
      [
        token,
        driverName,
        checkedInAt,
        pickupLat,
        pickupLng,
        pickupLocation,
        cargoType,
        checkinMediaUrl,
        lastLat,
        lastLng,
        JSON.stringify(breadcrumbs),
        distanceKm,
      ],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  }
}
