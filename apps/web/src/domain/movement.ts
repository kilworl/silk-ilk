import type { AssetStatus } from './asset';

export const MOVEMENT_TYPES = [
  'salida',
  'traslado',
  'devolucion',
  'envio_mantenimiento',
  'retorno_mantenimiento',
] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export interface Movement {
  id: string;
  assetId: string;
  type: MovementType;
  fromStatus: AssetStatus;
  toStatus: AssetStatus;
  fromProjectId: string | null;
  toProjectId: string | null;
  responsibleId: string | null;
  performedById: string;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  notes: string | null;
  occurredAt: string;
  recordedAt: string;
  photos: MovementPhoto[];
}

export interface MovementPhoto {
  id: string;
  url: string;
  thumbUrl: string;
  contentType: string;
  byteSize: number;
}

export const MOVEMENT_LABEL: Record<MovementType, string> = {
  salida: 'Salida a obra',
  traslado: 'Traslado',
  devolucion: 'Devolución a bodega',
  envio_mantenimiento: 'Envío a mantenimiento',
  retorno_mantenimiento: 'Retorno de mantenimiento',
};

/** Diferencia entre la hora real en campo y la de registro que delata una sincronización offline. */
const OFFLINE_THRESHOLD_MS = 2 * 60 * 1000;

export const wasRegisteredOffline = (m: Pick<Movement, 'occurredAt' | 'recordedAt'>): boolean =>
  new Date(m.recordedAt).getTime() - new Date(m.occurredAt).getTime() > OFFLINE_THRESHOLD_MS;

export const isMovementType = (value: unknown): value is MovementType =>
  typeof value === 'string' && (MOVEMENT_TYPES as readonly string[]).includes(value);
