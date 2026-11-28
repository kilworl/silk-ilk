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

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Administrador',
  bodega: 'Bodega',
  campo: 'Campo',
  cliente: 'Cliente',
};
