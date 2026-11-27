import { ValidationError } from '../shared/errors.js';

export interface Project {
  id: string;
  code: string;
  name: string;
  client: string | null;
  location: string | null;
  active: boolean;
  createdAt: Date;
}

export interface NewProjectProps {
  code: string;
  name: string;
  client?: string | null;
  location?: string | null;
}

export const createProject = (id: string, props: NewProjectProps, now: Date): Project => {
  const code = props.code.trim().toUpperCase();
  const name = props.name.trim();
  if (!/^[A-Z0-9-]{2,20}$/.test(code)) {
    throw new ValidationError('El código del proyecto debe tener 2-20 caracteres (A-Z, 0-9, -).');
  }
  if (name.length < 3) throw new ValidationError('El nombre del proyecto es muy corto.');
  return {
    id,
    code,
    name,
    client: props.client?.trim() || null,
    location: props.location?.trim() || null,
    active: true,
    createdAt: now,
  };
};
