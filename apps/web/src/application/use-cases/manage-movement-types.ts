import { ASSET_STATUSES, isAssignedStatus, type AssetStatus } from '@/domain/asset';
import { MOVEMENT_CODE_PATTERN } from '@/domain/movement';
import type { MovementTypeGateway, MovementTypePatch, NewMovementType } from '../ports/gateways';

export type MovementTypeForm = NewMovementType;

export type MovementTypeResult =
  { ok: true } | { ok: false; errors: Partial<Record<keyof NewMovementType, string>> };

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const flag = (value: unknown): boolean => value === 'on' || value === 'true' || value === true;

const isStatus = (value: unknown): value is AssetStatus =>
  typeof value === 'string' && (ASSET_STATUSES as readonly string[]).includes(value);

/**
 * Lee el formulario del administrador y valida lo evidente antes de llamar a la API
 * (la API aplica de nuevo todas las reglas de coherencia).
 */
export const parseMovementTypeForm = (
  raw: Record<string, unknown>,
  options: { requireCode: boolean },
): { ok: true; value: NewMovementType } | Extract<MovementTypeResult, { ok: false }> => {
  const errors: Partial<Record<keyof NewMovementType, string>> = {};
  const code = text(raw.code).toLowerCase();
  const name = text(raw.name);
  const fromStatuses = (Array.isArray(raw.fromStatuses) ? raw.fromStatuses : []).filter(isStatus);
  const toStatus = raw.toStatus === '' || raw.toStatus == null ? null : raw.toStatus;
  const requiresProject = flag(raw.requiresProject);
  const requiresResponsible = flag(raw.requiresResponsible);

  if (options.requireCode && !MOVEMENT_CODE_PATTERN.test(code))
    errors.code = 'Usa 3-40 caracteres: minúsculas, números y guion bajo, empezando por letra.';
  if (name.length < 3 || name.length > 60)
    errors.name = 'El nombre debe tener entre 3 y 60 caracteres.';
  if (fromStatuses.length === 0) errors.fromStatuses = 'Marca al menos un estado de origen.';
  if (toStatus !== null && !isStatus(toStatus)) errors.toStatus = 'Estado resultante inválido.';
  if (isStatus(toStatus)) {
    if (toStatus === 'en_uso' && !(requiresProject && requiresResponsible))
      errors.toStatus = 'Dejar el activo "En uso" exige proyecto y responsable.';
    if (toStatus === 'prestado' && !requiresResponsible)
      errors.toStatus = 'Dejar el activo "Prestado" exige responsable.';
    if (!isAssignedStatus(toStatus) && requiresProject)
      errors.requiresProject = 'Pedir proyecto solo aplica si queda En uso o Prestado.';
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      code,
      name,
      description: text(raw.description) || undefined,
      fromStatuses,
      toStatus: toStatus as AssetStatus | null,
      requiresProject,
      requiresResponsible,
      requiresPhotos: flag(raw.requiresPhotos),
    },
  };
};

export const createMovementType = async (
  deps: { movementTypes: MovementTypeGateway },
  raw: Record<string, unknown>,
): Promise<MovementTypeResult> => {
  const parsed = parseMovementTypeForm(raw, { requireCode: true });
  if (!parsed.ok) return parsed;
  await deps.movementTypes.create(parsed.value);
  return { ok: true };
};

export const updateMovementType = async (
  deps: { movementTypes: MovementTypeGateway },
  id: string,
  raw: Record<string, unknown>,
): Promise<MovementTypeResult> => {
  const parsed = parseMovementTypeForm(raw, { requireCode: false });
  if (!parsed.ok) return parsed;
  const { name, description, fromStatuses, toStatus } = parsed.value;
  const { requiresProject, requiresResponsible, requiresPhotos } = parsed.value;
  await deps.movementTypes.update(id, {
    name,
    description: description ?? null,
    fromStatuses,
    toStatus,
    requiresProject,
    requiresResponsible,
    requiresPhotos,
  });
  return { ok: true };
};

export const setMovementTypeActive = async (
  deps: { movementTypes: MovementTypeGateway },
  id: string,
  active: boolean,
): Promise<void> => {
  const patch: MovementTypePatch = { active };
  await deps.movementTypes.update(id, patch);
};
