export const ROLES = ['admin', 'bodega', 'campo', 'cliente'] as const;
export type Role = (typeof ROLES)[number];

export interface Project {
  id: string;
  code: string;
  name: string;
  client: string | null;
  location: string | null;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface Session {
  token: string;
  user: User;
}

export const canManageAssets = (role: Role): boolean => role === 'admin' || role === 'bodega';
