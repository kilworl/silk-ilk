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
}

export interface Session {
  token: string;
  user: User;
}

export const canManageAssets = (role: Role): boolean => role === 'admin' || role === 'bodega';

export const canRegisterMovements = (role: Role): boolean => role !== 'cliente';

export const canManageCatalog = (role: Role): boolean => role === 'admin';

export const canExport = (role: Role): boolean =>
  role === 'admin' || role === 'bodega' || role === 'cliente';

/** Mismo criterio que la API (permiso alert:read). */
export const canViewAlerts = (role: Role): boolean => role === 'admin' || role === 'bodega';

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
