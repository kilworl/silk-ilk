import { type Access, hasPermission } from './catalog';
import type { Role } from './catalog';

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

export const AUDIT_ENTITIES = ['asset', 'movement', 'movement_type', 'project', 'user'] as const;
export type AuditEntity = (typeof AUDIT_ENTITIES)[number];

export interface AuditEntry {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: Role;
  action: AuditAction;
  entityType: AuditEntity;
  entityId: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  changedFields: string[];
  occurredAt: string;
}

export const AUDIT_ACTION_LABEL: Record<AuditAction, string> = {
  'asset.create': 'Creó activo',
  'asset.import': 'Importó activo (Excel)',
  'movement.create': 'Registró movimiento',
  'movement_type.create': 'Creó tipo de movimiento',
  'movement_type.update': 'Editó tipo de movimiento',
  'project.create': 'Creó proyecto',
  'project.update': 'Editó proyecto',
  'user.create': 'Creó usuario',
  'user.update': 'Editó usuario',
  'user.permissions': 'Cambió permisos',
};

export const AUDIT_ENTITY_LABEL: Record<AuditEntity, string> = {
  asset: 'Activo',
  movement: 'Movimiento',
  movement_type: 'Tipo de movimiento',
  project: 'Proyecto',
  user: 'Usuario',
};

export const isAuditAction = (v: unknown): v is AuditAction =>
  typeof v === 'string' && (AUDIT_ACTIONS as readonly string[]).includes(v);
export const isAuditEntity = (v: unknown): v is AuditEntity =>
  typeof v === 'string' && (AUDIT_ENTITIES as readonly string[]).includes(v);

export const canViewAudit = (who: Access): boolean => hasPermission(who, 'audit:read');

/** Texto corto de la entidad afectada: código del activo, nombre del proyecto, etc. */
export const describeEntity = (entry: AuditEntry): string => {
  const snap = entry.after ?? entry.before ?? {};
  const pick = (k: string) => (typeof snap[k] === 'string' ? (snap[k] as string) : undefined);
  return pick('code') ?? pick('name') ?? pick('email') ?? entry.entityId.slice(0, 8);
};

/** Pares campo → [antes, después] solo de lo que cambió. */
export const changesOf = (entry: AuditEntry): { field: string; before: string; after: string }[] =>
  entry.changedFields
    // En una edición, updatedAt/version siempre cambian: son ruido para quien revisa.
    .filter((f) => !entry.before || !['updatedAt', 'version'].includes(f))
    .map((field) => ({
      field,
      before: show(entry.before?.[field]),
      after: show(entry.after?.[field]),
    }));

const show = (v: unknown): string =>
  v === null || v === undefined ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v);
