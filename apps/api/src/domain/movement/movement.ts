import type { Asset, AssetStatus } from '../asset/asset.js';
import type { MovementPhoto } from './photo.js';
import { ConflictError, InvalidTransitionError, ValidationError } from '../shared/errors.js';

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
  /** UUID generado en el dispositivo: hace idempotente la sincronización offline. */
  clientId: string;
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
  expectedReturnAt: Date | null;
  /** Momento real del movimiento en campo (puede ser anterior a la sincronización). */
  occurredAt: Date;
  /** Momento en que el servidor lo registró. */
  recordedAt: Date;
  photos: MovementPhoto[];
}

export interface MovementRequest {
  clientId: string;
  type: MovementType;
  projectId?: string | null;
  responsibleId?: string | null;
  location?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  notes?: string | null;
  expectedReturnAt?: Date | null;
  occurredAt: Date;
}

interface TransitionRule {
  from: readonly AssetStatus[];
  to: AssetStatus;
  /** Si el movimiento deja el activo asignado a un proyecto y responsable. */
  assigns: boolean;
}

/** Máquina de estados del activo. Única fuente de verdad de qué movimiento es válido. */
export const TRANSITIONS: Record<MovementType, TransitionRule> = {
  salida: { from: ['disponible'], to: 'en_uso', assigns: true },
  traslado: { from: ['en_uso'], to: 'en_uso', assigns: true },
  devolucion: { from: ['en_uso'], to: 'disponible', assigns: false },
  envio_mantenimiento: { from: ['disponible', 'en_uso'], to: 'mantenimiento', assigns: false },
  retorno_mantenimiento: { from: ['mantenimiento'], to: 'disponible', assigns: false },
};

export const allowedMovements = (status: AssetStatus): MovementType[] =>
  MOVEMENT_TYPES.filter((type) => TRANSITIONS[type].from.includes(status));

const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;

export interface PlannedMovement {
  movement: Movement;
  asset: Asset;
}

/**
 * Aplica un movimiento sobre un activo de forma pura: valida la transición y
 * devuelve el movimiento a persistir y el nuevo estado del activo.
 */
export const planMovement = (
  asset: Asset,
  request: MovementRequest,
  ids: { movementId: string; performedById: string },
  now: Date,
): PlannedMovement => {
  const rule = TRANSITIONS[request.type];
  if (!rule) throw new ValidationError('Tipo de movimiento inválido.');

  if (!rule.from.includes(asset.status)) {
    throw new InvalidTransitionError(
      `No se puede registrar "${request.type}" sobre un activo en estado "${asset.status}".`,
    );
  }

  if (request.occurredAt.getTime() - now.getTime() > MAX_CLOCK_SKEW_MS) {
    throw new ValidationError('La fecha del movimiento está en el futuro.');
  }

  // Conflicto offline: llega un movimiento más viejo que el último aplicado.
  if (asset.lastMovementAt && request.occurredAt < asset.lastMovementAt) {
    throw new ConflictError(
      'El activo tuvo un movimiento posterior a este registro. Revisa su historial antes de reintentar.',
    );
  }

  const projectId = request.projectId ?? null;
  const responsibleId = request.responsibleId ?? null;

  if (rule.assigns) {
    if (!projectId) throw new ValidationError('El movimiento requiere un proyecto destino.');
    if (!responsibleId) throw new ValidationError('El movimiento requiere un responsable.');
  }

  if (
    request.type === 'traslado' &&
    projectId === asset.currentProjectId &&
    responsibleId === asset.currentResponsibleId
  ) {
    throw new ValidationError('El traslado debe cambiar el proyecto o el responsable.');
  }

  const location =
    request.location?.trim() || (rule.to === 'disponible' ? 'Bodega' : asset.location);

  const movement: Movement = {
    id: ids.movementId,
    clientId: request.clientId,
    assetId: asset.id,
    type: request.type,
    fromStatus: asset.status,
    toStatus: rule.to,
    fromProjectId: asset.currentProjectId,
    toProjectId: rule.assigns ? projectId : null,
    responsibleId: rule.assigns ? responsibleId : (responsibleId ?? null),
    performedById: ids.performedById,
    location,
    latitude: request.latitude ?? null,
    longitude: request.longitude ?? null,
    notes: request.notes?.trim() || null,
    expectedReturnAt:
      request.type === 'salida' || request.type === 'traslado'
        ? (request.expectedReturnAt ?? null)
        : null,
    occurredAt: request.occurredAt,
    recordedAt: now,
    photos: [],
  };

  const updated: Asset = {
    ...asset,
    status: rule.to,
    currentProjectId: rule.assigns ? projectId : null,
    currentResponsibleId: rule.assigns ? responsibleId : null,
    location,
    expectedReturnAt: movement.expectedReturnAt,
    lastMovementAt: request.occurredAt,
    version: asset.version + 1,
    updatedAt: now,
  };

  return { movement, asset: updated };
};
