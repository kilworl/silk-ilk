import { isAssignedStatus, type Asset, type AssetStatus } from '../asset/asset.js';
import type { MovementPhoto } from './photo.js';
import {
  allowedMovementTypes,
  BUILT_IN_MOVEMENT_TYPES,
  findMovementType,
  type MovementType,
  type MovementTypeDefinition,
} from './movement-type.js';
import { ConflictError, InvalidTransitionError, ValidationError } from '../shared/errors.js';

export type { MovementType } from './movement-type.js';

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

/** Códigos de los movimientos que se pueden registrar sobre un activo en `status`. */
export const allowedMovements = (
  status: AssetStatus,
  catalog: readonly MovementTypeDefinition[] = BUILT_IN_MOVEMENT_TYPES,
): MovementType[] => allowedMovementTypes(catalog, status).map((t) => t.code);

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
  catalog: readonly MovementTypeDefinition[] = BUILT_IN_MOVEMENT_TYPES,
): PlannedMovement => {
  const type = findMovementType(catalog, request.type);
  if (!type) throw new ValidationError('Tipo de movimiento inválido.');
  if (!type.active) throw new ValidationError(`El tipo "${type.name}" está desactivado.`);

  if (!type.fromStatuses.includes(asset.status)) {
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

  if (type.requiresProject && !projectId) {
    throw new ValidationError('El movimiento requiere un proyecto destino.');
  }
  if (type.requiresResponsible && !responsibleId) {
    throw new ValidationError('El movimiento requiere un responsable.');
  }

  if (
    request.type === 'traslado' &&
    projectId === asset.currentProjectId &&
    responsibleId === asset.currentResponsibleId
  ) {
    throw new ValidationError('El traslado debe cambiar el proyecto o el responsable.');
  }

  const toStatus: AssetStatus = type.toStatus ?? asset.status;
  const unchanged = type.toStatus === null;
  const holds = !unchanged && isAssignedStatus(toStatus);

  const location =
    request.location?.trim() || (type.toStatus === 'disponible' ? 'Bodega' : asset.location);

  // "Sin cambio" deja intacta la asignación; un estado "en manos de alguien" la fija;
  // cualquier otro (bodega, mantenimiento, daño, pérdida, baja) la libera.
  const nextProjectId = unchanged ? asset.currentProjectId : holds ? projectId : null;
  const nextResponsibleId = unchanged ? asset.currentResponsibleId : holds ? responsibleId : null;
  const expectedReturnAt = holds ? (request.expectedReturnAt ?? null) : null;

  const movement: Movement = {
    id: ids.movementId,
    clientId: request.clientId,
    assetId: asset.id,
    type: request.type,
    fromStatus: asset.status,
    toStatus,
    fromProjectId: asset.currentProjectId,
    toProjectId: nextProjectId,
    responsibleId: holds ? responsibleId : (responsibleId ?? null),
    performedById: ids.performedById,
    location,
    latitude: request.latitude ?? null,
    longitude: request.longitude ?? null,
    notes: request.notes?.trim() || null,
    expectedReturnAt,
    occurredAt: request.occurredAt,
    recordedAt: now,
    photos: [],
  };

  const updated: Asset = {
    ...asset,
    status: toStatus,
    currentProjectId: nextProjectId,
    currentResponsibleId: nextResponsibleId,
    location,
    expectedReturnAt: unchanged ? asset.expectedReturnAt : expectedReturnAt,
    lastMovementAt: request.occurredAt,
    version: asset.version + 1,
    updatedAt: now,
  };

  return { movement, asset: updated };
};
