export const ROLES = ['admin', 'bodega', 'campo', 'cliente'] as const;
export type Role = (typeof ROLES)[number];

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  passwordHash: string;
  active: boolean;
  createdAt: Date;
}

/** Datos públicos del usuario (sin hash de contraseña). */
export type PublicUser = Omit<User, 'passwordHash'>;

export const toPublicUser = ({ passwordHash: _hash, ...user }: User): PublicUser => user;
