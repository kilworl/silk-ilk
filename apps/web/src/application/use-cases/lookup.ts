import type { Project, User } from '@/domain/catalog';

/** Índices para mostrar nombres en lugar de IDs. */
export interface Lookup {
  project(id: string | null): Project | undefined;
  user(id: string | null): User | undefined;
}

export const buildLookup = (projects: Project[], users: User[]): Lookup => {
  const p = new Map(projects.map((x) => [x.id, x]));
  const u = new Map(users.map((x) => [x.id, x]));
  return {
    project: (id) => (id ? p.get(id) : undefined),
    user: (id) => (id ? u.get(id) : undefined),
  };
};
