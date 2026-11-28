import { ROLES, type Role } from '@/domain/catalog';
import type {
  CatalogGateway,
  NewProject,
  NewUser,
  ProjectPatch,
  UserPatch,
} from '../ports/gateways';

const clean = (value: unknown): string | undefined => {
  const text = typeof value === 'string' ? value.trim() : '';
  return text.length ? text : undefined;
};

export type FormResult<T extends string> =
  { ok: true } | { ok: false; errors: Partial<Record<T, string>>; message?: string };

export const validateNewProject = (
  raw: Record<string, unknown>,
): FormResult<keyof NewProject> | NewProject => {
  const errors: Partial<Record<keyof NewProject, string>> = {};
  const code = clean(raw.code);
  const name = clean(raw.name);
  if (!code || !/^[A-Za-z0-9-]{2,20}$/.test(code))
    errors.code = 'Código de 2-20 caracteres (A-Z, 0-9, -).';
  if (!name || name.length < 3) errors.name = 'El nombre es muy corto.';
  if (Object.keys(errors).length || !code || !name) return { ok: false, errors };
  return { code, name, client: clean(raw.client), location: clean(raw.location) };
};

export const validateNewUser = (
  raw: Record<string, unknown>,
): FormResult<keyof NewUser> | NewUser => {
  const errors: Partial<Record<keyof NewUser, string>> = {};
  const name = clean(raw.name);
  const email = clean(raw.email)?.toLowerCase();
  const password = typeof raw.password === 'string' ? raw.password : '';
  const role = raw.role;
  if (!name || name.length < 3) errors.name = 'El nombre es muy corto.';
  if (!email || !email.includes('@')) errors.email = 'Escribe un correo válido.';
  if (password.length < 8) errors.password = 'La contraseña debe tener al menos 8 caracteres.';
  if (typeof role !== 'string' || !(ROLES as readonly string[]).includes(role))
    errors.role = 'Selecciona un rol.';
  if (Object.keys(errors).length || !name || !email || typeof role !== 'string')
    return { ok: false, errors };
  return { name, email, role: role as Role, password };
};

export const createProject = async (
  deps: { catalog: CatalogGateway },
  raw: Record<string, unknown>,
) => {
  const validated = validateNewProject(raw);
  if ('ok' in validated) return validated;
  await deps.catalog.createProject(validated);
  return { ok: true } as const;
};

export const updateProject = async (
  deps: { catalog: CatalogGateway },
  id: string,
  patch: ProjectPatch,
) => {
  await deps.catalog.updateProject(id, patch);
};

export const createUser = async (
  deps: { catalog: CatalogGateway },
  raw: Record<string, unknown>,
) => {
  const validated = validateNewUser(raw);
  if ('ok' in validated) return validated;
  await deps.catalog.createUser(validated);
  return { ok: true } as const;
};

export const updateUser = async (
  deps: { catalog: CatalogGateway },
  id: string,
  patch: UserPatch,
) => {
  await deps.catalog.updateUser(id, patch);
};
