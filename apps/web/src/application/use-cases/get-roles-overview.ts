import type { AuditEntry } from '@/domain/audit';
import { ROLES, type Project, type Role, type User } from '@/domain/catalog';
import type { AssetGateway, AuditGateway, CatalogGateway } from '../ports/gateways';

export interface ProjectAssignment {
  userId: string;
  userName: string;
  role: Role;
  projectId: string;
  projectCode: string;
  projectName: string;
  /** Activos que la persona tiene hoy a su cargo en ese proyecto. */
  assets: number;
}

export interface RolesOverview {
  users: User[];
  projects: Project[];
  countByRole: Record<Role, number>;
  assignments: ProjectAssignment[];
  audit: AuditEntry[];
}

const ASSIGNED_SCAN = 100;

/**
 * Asignación de proyectos derivada del inventario real: quién tiene activos a cargo en qué
 * proyecto (estados en uso / prestado). No existe una tabla de asignación aparte.
 */
export const buildAssignments = (
  assets: { currentProjectId: string | null; currentResponsibleId: string | null }[],
  users: User[],
  projects: Project[],
): ProjectAssignment[] => {
  const userById = new Map(users.map((u) => [u.id, u]));
  const projectById = new Map(projects.map((p) => [p.id, p]));
  const counts = new Map<string, number>();
  for (const a of assets) {
    if (!a.currentProjectId || !a.currentResponsibleId) continue;
    const key = `${a.currentResponsibleId}|${a.currentProjectId}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts].flatMap(([key, total]) => {
    const [userId = '', projectId = ''] = key.split('|');
    const user = userById.get(userId);
    const project = projectById.get(projectId);
    if (!user || !project) return [];
    return [
      {
        userId,
        userName: user.name,
        role: user.role,
        projectId,
        projectCode: project.code,
        projectName: project.name,
        assets: total,
      },
    ];
  });
};

export const getRolesOverview = async (deps: {
  assets: AssetGateway;
  catalog: CatalogGateway;
  audit: AuditGateway;
}): Promise<RolesOverview> => {
  const [users, projects, inUse, lent, audit] = await Promise.all([
    deps.catalog.users({ includeInactive: true }),
    deps.catalog.projects({ includeInactive: true }),
    deps.assets.list({ status: 'en_uso', limit: ASSIGNED_SCAN }),
    deps.assets.list({ status: 'prestado', limit: ASSIGNED_SCAN }),
    deps.audit.list({ limit: 8 }),
  ]);
  const countByRole = Object.fromEntries(ROLES.map((r) => [r, 0])) as Record<Role, number>;
  for (const u of users) if (u.active) countByRole[u.role] += 1;
  return {
    users,
    projects,
    countByRole,
    assignments: buildAssignments([...inUse.items, ...lent.items], users, projects).sort(
      (a, b) => b.assets - a.assets,
    ),
    audit: audit.items,
  };
};
