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

export interface LiveDispatch {
  id: string;
  tenantId: string;
  code: string;
  projectName: string;
  driverName: string;
  driverType: string;
  vehicle: string;
  purpose: DispatchPurpose;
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
  driverType?: string;
  vehicle?: string;
  purpose?: DispatchPurpose;
  itemsSummary: string;
  slaMinutes?: number;
  trackingToken?: string;
}

export interface RecordPingInput {
  lat?: number;
  lng?: number;
  accuracy?: number;
  speedKmh?: number;
  status?: string;
  note?: string;
  signatureDataUrl?: string;
}

interface LiveDispatchRow {
  id: string;
  tenant_id: string;
  code: string;
  project_name: string;
  driver_name: string;
  driver_type: string;
  vehicle: string;
  purpose: string | null;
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

const MAX_BREADCRUMBS = 50;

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
ADD COLUMN IF NOT EXISTS purpose TEXT NOT NULL DEFAULT 'entrega';
`;

const normalizePurpose = (value: string | null | undefined): DispatchPurpose => {
  if (value === 'traslado' || value === 'mantenimiento' || value === 'compra') {
    return value;
  }
  return 'entrega';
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
  driverType: row.driver_type,
  vehicle: row.vehicle,
  purpose: normalizePurpose(row.purpose),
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

  async listDispatches(): Promise<LiveDispatch[]> {
    if (!this.pool) {
      return [...this.memory.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    await this.ensureTable();
    const { rows } = await this.pool.query<LiveDispatchRow>(
      'SELECT * FROM live_dispatches ORDER BY created_at DESC',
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
    const nowIso = new Date().toISOString();

    if (!this.pool) {
      const dispatch: LiveDispatch = {
        id,
        tenantId,
        code,
        projectName: input.projectName,
        driverName: input.driverName,
        driverType,
        vehicle,
        purpose,
        itemsSummary: input.itemsSummary,
        status: 'en_camino',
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
        items_summary, status, sla_minutes, tracking_token
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'en_camino', $10, $11)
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
        input.itemsSummary,
        slaMinutes,
        trackingToken,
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

    if (!this.pool) {
      const updated: LiveDispatch = {
        ...existing,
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
           delivered_at = $10::timestamptz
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
      ],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  }
}
