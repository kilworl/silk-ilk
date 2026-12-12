import type { Role } from '../user/user.js';

/** Acciones de escritura que dejan rastro en la bitácora. */
export const AUDIT_ACTIONS = [
  'asset.create',
  'asset.import',
  'movement.create',
  'movement_type.create',
  'movement_type.update',
  'project.create',
  'project.update',
  'user.create',
  'user.update',
  'user.permissions',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const AUDIT_ENTITY_TYPES = [
  'asset',
  'movement',
  'movement_type',
  'project',
  'user',
] as const;
export type AuditEntityType = (typeof AUDIT_ENTITY_TYPES)[number];

/** Fotografía serializable del estado de una entidad (antes o después del cambio). */
export type AuditSnapshot = Record<string, unknown>;

export interface AuditEntry {
  id: string;
  actorId: string;
  actorRole: Role;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: string;
  before: AuditSnapshot | null;
  after: AuditSnapshot | null;
  occurredAt: Date;
}

/** Campos que nunca deben quedar en la bitácora. */
const SENSITIVE_KEYS = new Set(['password', 'passwordHash', 'token']);

const toSerializable = (value: unknown): unknown => {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(toSerializable);
  if (value && typeof value === 'object') return snapshot(value as Record<string, unknown>);
  return value;
};

/** Copia profunda sin secretos y con fechas en ISO-8601, lista para guardarse como JSON. */
export const snapshot = (entity: object | null | undefined): AuditSnapshot | null => {
  if (!entity) return null;
  const out: AuditSnapshot = {};
  for (const [key, value] of Object.entries(entity)) {
    if (SENSITIVE_KEYS.has(key) || value === undefined) continue;
    out[key] = toSerializable(value);
  }
  return out;
};

/** Devuelve solo los campos que cambiaron entre dos fotografías (útil para la vista). */
export const diffSnapshots = (
  before: AuditSnapshot | null,
  after: AuditSnapshot | null,
): string[] => {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  return [...keys].filter(
    (k) => JSON.stringify(before?.[k] ?? null) !== JSON.stringify(after?.[k] ?? null),
  );
};
