import { isAssignedStatus, type AssetStatus } from './asset';

/** Código del tipo: del sistema (`salida`) o creado por el administrador. */
export type MovementType = string;

/** Definición de un tipo de movimiento tal como la entrega la API. */
export interface MovementTypeDefinition {
  id: string;
  code: string;
  name: string;
  description: string | null;
  fromStatuses: AssetStatus[];
  /** null = "sin cambio de estado". */
  toStatus: AssetStatus | null;
  requiresProject: boolean;
  requiresResponsible: boolean;
  requiresPhotos: boolean;
  system: boolean;
  active: boolean;
}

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

/** Nombre para mostrar; si el tipo ya no está en el catálogo se humaniza el código. */
export const movementTypeName = (
  types: readonly Pick<MovementTypeDefinition, 'code' | 'name'>[],
  code: MovementType,
): string => {
  const found = types.find((t) => t.code === code)?.name;
  if (found) return found;
  const text = code.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export type FieldRule = 'required' | 'optional' | 'hidden';

export interface MovementFields {
  project: FieldRule;
  responsible: FieldRule;
  /** Si deja el activo en manos de alguien se puede pactar una devolución. */
  expectedReturn: boolean;
}

/** Qué campos muestra el formulario según la definición (misma regla que el servidor). */
export const fieldsFor = (type: MovementTypeDefinition): MovementFields => {
  const holds = isAssignedStatus(type.toStatus);
  const rule = (required: boolean, shown: boolean): FieldRule =>
    required ? 'required' : shown ? 'optional' : 'hidden';
  return {
    project: rule(type.requiresProject, holds),
    responsible: rule(type.requiresResponsible, holds),
    expectedReturn: holds,
  };
};

/** Diferencia entre la hora real en campo y la de registro que delata una sincronización offline. */
const OFFLINE_THRESHOLD_MS = 2 * 60 * 1000;

export const wasRegisteredOffline = (m: Pick<Movement, 'occurredAt' | 'recordedAt'>): boolean =>
  new Date(m.recordedAt).getTime() - new Date(m.occurredAt).getTime() > OFFLINE_THRESHOLD_MS;

export const MOVEMENT_CODE_PATTERN = /^[a-z][a-z0-9_]{2,39}$/;
