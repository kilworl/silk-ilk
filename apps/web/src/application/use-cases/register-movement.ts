import { isMovementType, type MovementType } from '@/domain/movement';
import type { AssetGateway, NewMovement } from '../ports/gateways';

export type RegisterMovementResult =
  | { ok: true }
  | { ok: false; errors: Partial<Record<keyof NewMovement, string>>; message?: string };

export const validateMovement = (
  raw: Record<string, unknown>,
  allowed: MovementType[],
): RegisterMovementResult | NewMovement => {
  const errors: Partial<Record<keyof NewMovement, string>> = {};
  if (!isMovementType(raw.type) || !allowed.includes(raw.type)) {
    errors.type = 'Selecciona un movimiento válido para el estado actual.';
  }
  const assigns = raw.type === 'salida' || raw.type === 'traslado';
  if (assigns && !raw.projectId) errors.projectId = 'Selecciona el proyecto destino.';
  if (assigns && !raw.responsibleId) errors.responsibleId = 'Selecciona el responsable.';
  if (!raw.assetId || typeof raw.assetId !== 'string') errors.assetId = 'Falta el activo.';
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    clientId: typeof raw.clientId === 'string' ? raw.clientId : crypto.randomUUID(),
    assetId: String(raw.assetId),
    type: raw.type as MovementType,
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
  allowed: MovementType[],
): Promise<RegisterMovementResult> => {
  const validated = validateMovement(raw, allowed);
  if ('ok' in validated) return validated;
  await deps.assets.registerMovement(validated);
  return { ok: true };
};
