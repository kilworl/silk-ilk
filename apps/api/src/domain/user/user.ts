import { ValidationError } from '../shared/errors.js';
import { effectivePermissions, type Permission } from './permissions.js';
export const ROLES = ['admin', 'bodega', 'campo', 'cliente'] as const;
export type Role = (typeof ROLES)[number];

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  passwordHash: string;
  active: boolean;
  /** Permisos personalizados por el admin; null = los de su rol. */
  permissions: string[] | null;
  createdAt: Date;
}

/** Datos públicos del usuario (sin hash de contraseña) con sus permisos efectivos. */
export type PublicUser = Omit<User, 'passwordHash' | 'permissions'> & {
  permissions: Permission[];
  /** true si el admin le personalizó los permisos; false si usa los de su rol. */
  customPermissions: boolean;
};

export const toPublicUser = ({ passwordHash: _hash, permissions, ...user }: User): PublicUser => ({
  ...user,
  permissions: effectivePermissions(user.role, permissions),
  customPermissions: permissions !== null && permissions !== undefined,
});

export interface NewUserProps {
  name: string;
  email: string;
  role: Role;
  password: string;
}

export interface UserPatch {
  name?: string;
  role?: Role;
  active?: boolean;
  password?: string;
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normalizeEmail = (email: string): string => email.trim().toLowerCase();

export const assertPassword = (password: string): void => {
  if (password.length < 8)
    throw new ValidationError('La contraseña debe tener al menos 8 caracteres.');
};

export const createUser = (
  id: string,
  props: NewUserProps,
  passwordHash: string,
  now: Date,
): User => {
  const name = props.name.trim();
  const email = normalizeEmail(props.email);
  if (name.length < 3) throw new ValidationError('El nombre es muy corto.');
  if (!emailPattern.test(email)) throw new ValidationError('El correo no es válido.');
  if (!ROLES.includes(props.role)) throw new ValidationError('Rol inválido.');
  assertPassword(props.password);
  return {
    id,
    name,
    email,
    role: props.role,
    passwordHash,
    active: true,
    permissions: null,
    createdAt: now,
  };
};

export const applyUserPatch = (user: User, patch: UserPatch, passwordHash?: string): User => {
  const name = patch.name?.trim();
  if (name !== undefined && name.length < 3) throw new ValidationError('El nombre es muy corto.');
  if (patch.role && !ROLES.includes(patch.role)) throw new ValidationError('Rol inválido.');
  if (patch.password) assertPassword(patch.password);
  return {
    ...user,
    name: name ?? user.name,
    role: patch.role ?? user.role,
    active: patch.active ?? user.active,
    passwordHash: passwordHash ?? user.passwordHash,
  };
};
