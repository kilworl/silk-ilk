export const ROLES = ['admin', 'bodega', 'campo', 'cliente'] as const;
export type Role = (typeof ROLES)[number];

export interface Project {
  id: string;
  code: string;
  name: string;
  client: string | null;
  location: string | null;
  active: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  /** Permisos efectivos que asigna el admin (o los de su rol). */
  permissions: string[];
  /** true si el admin le personalizó los permisos. */
  customPermissions?: boolean;
}

export interface PermissionDefinition {
  module: string;
  key: string;
  label: string;
}

/** Catálogo de permisos que entrega la API y la plantilla de cada rol. */
export interface PermissionCatalog {
  permissions: PermissionDefinition[];
  roles: Record<Role, string[]>;
}

/** Quien pide hacer algo: basta con sus permisos efectivos. */
export type Access = { permissions?: readonly string[] };

export const hasPermission = (who: Access, permission: string): boolean =>
  who.permissions?.includes(permission) ?? false;

export interface Session {
  token: string;
  user: User;
}

export const canManageAssets = (who: Access): boolean => hasPermission(who, 'asset:create');

export const canImportAssets = (who: Access): boolean => hasPermission(who, 'asset:import');

export const canRegisterMovements = (who: Access): boolean => hasPermission(who, 'movement:create');

export const canManageProjects = (who: Access): boolean =>
  hasPermission(who, 'project:create') || hasPermission(who, 'project:manage');

export const canManageMovementTypes = (who: Access): boolean =>
  hasPermission(who, 'movementType:manage');

export const canManageUsers = (who: Access): boolean => hasPermission(who, 'user:manage');

export const canExport = (who: Access): boolean => hasPermission(who, 'asset:export');

export const canViewAlerts = (who: Access): boolean => hasPermission(who, 'alert:read');

export const canConfigureAlerts = (who: Access): boolean => hasPermission(who, 'alert:configure');

/** Operaciones se muestra si la persona puede ver al menos uno de sus módulos. */
export const OPERATIONS_PERMISSIONS = [
  'rental:read',
  'purchase:read',
  'material:read',
  'document:read',
  'dispatch:create',
  'dispatch:monitor',
  'dispatch:drive',
] as const;

export const canViewOperations = (who: Access): boolean =>
  OPERATIONS_PERMISSIONS.some((p) => hasPermission(who, p));

export const ROLE_DESCRIPTION: Record<Role, string> = {
  admin: 'Control total: catálogo, usuarios, proyectos, tipos de movimiento y auditoría.',
  bodega: 'Gestiona el inventario, la carga masiva, las etiquetas QR y los movimientos.',
  campo: 'Consulta activos y registra movimientos desde la obra con GPS y fotos.',
  cliente: 'Consulta de solo lectura del inventario y exportación de reportes.',
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Administrador',
  bodega: 'Bodega',
  campo: 'Campo',
  cliente: 'Cliente',
};
