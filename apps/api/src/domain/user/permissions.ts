import type { Role } from './user.js';

export type Permission =
  | 'asset:read'
  | 'asset:create'
  | 'asset:import'
  | 'asset:export'
  | 'movement:create'
  | 'movementType:manage'
  | 'project:read'
  | 'project:create'
  | 'project:manage'
  | 'user:read'
  | 'user:manage'
  | 'alert:read'
  | 'alert:configure'
  | 'audit:read';

/**
 * Matriz de permisos por rol (MVP).
 * - admin: todo, incluida la bitácora de auditoría.
 * - bodega: inventario (también carga masiva), etiquetas y movimientos.
 * - campo: consulta y registra movimientos desde obra.
 * - cliente: solo lectura de lo que ocurre en sus proyectos.
 */
const PERMISSIONS: Record<Role, readonly Permission[]> = {
  admin: [
    'asset:read',
    'asset:create',
    'asset:import',
    'asset:export',
    'movement:create',
    'movementType:manage',
    'project:read',
    'project:create',
    'project:manage',
    'user:read',
    'user:manage',
    'alert:read',
    'alert:configure',
    'audit:read',
  ],
  bodega: [
    'asset:read',
    'asset:create',
    'asset:import',
    'asset:export',
    'movement:create',
    'project:read',
    'user:read',
    'alert:read',
    'alert:configure',
  ],
  campo: ['asset:read', 'movement:create', 'project:read', 'user:read'],
  cliente: ['asset:read', 'project:read', 'asset:export'],
};

export const can = (role: Role, permission: Permission): boolean =>
  PERMISSIONS[role].includes(permission);
