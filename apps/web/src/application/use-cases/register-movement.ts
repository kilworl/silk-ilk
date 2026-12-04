import { fieldsFor, type MovementTypeDefinition } from '@/domain/movement';
import type { AssetGateway, NewMovement } from '../ports/gateways';

export type RegisterMovementResult =
  | { ok: true }
  | { ok: false; errors: Partial<Record<keyof NewMovement, string>>; message?: string };

/**
 * Validación previa al envío (la API vuelve a validar todo). `allowed` son las
 * definiciones que el servidor declaró válidas para el estado actual del activo.
 */
export const validateMovement = (
  raw: Record<string, unknown>,
  allowed: MovementTypeDefinition[],
): RegisterMovementResult | NewMovement => {
  const errors: Partial<Record<keyof NewMovement, string>> = {};
  const type = allowed.find((t) => t.code === raw.type);
  if (!type) {
    errors.type = 'Selecciona un movimiento válido para el estado actual.';
  } else {
    const fields = fieldsFor(type);
    if (fields.project === 'required' && !raw.projectId)
      errors.projectId = 'Selecciona el proyecto destino.';
    if (fields.responsible === 'required' && !raw.responsibleId)
      errors.responsibleId = 'Selecciona el responsable.';
    if (type.requiresPhotos && !(Array.isArray(raw.photoKeys) && raw.photoKeys.length > 0))
      errors.photoKeys = 'Este movimiento exige al menos una foto de evidencia.';
  }
  if (!raw.assetId || typeof raw.assetId !== 'string') errors.assetId = 'Falta el activo.';
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    clientId: typeof raw.clientId === 'string' ? raw.clientId : crypto.randomUUID(),
    assetId: String(raw.assetId),
    type: String(raw.type),
    occurredAt: typeof raw.occurredAt === 'string' ? raw.occurredAt : new Date().toISOString(),
    projectId: typeof raw.projectId === 'string' ? raw.projectId : undefined,
    responsibleId: typeof raw.responsibleId === 'string' ? raw.responsibleId : undefined,
    location: typeof raw.location === 'string' ? raw.location : undefined,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    expectedReturnAt: typeof raw.expectedReturnAt === 'string' ? raw.expectedReturnAt : undefined,
    photoKeys: Array.isArray(raw.photoKeys) ? raw.photoKeys.map(String) : undefined,
  };
};

export const registerMovement = async (
  deps: { assets: AssetGateway },
  raw: Record<string, unknown>,
  allowed: MovementTypeDefinition[],
): Promise<RegisterMovementResult> => {
  const validated = validateMovement(raw, allowed);
  if ('ok' in validated) return validated;
  await deps.assets.registerMovement(validated);
  return { ok: true };
};
