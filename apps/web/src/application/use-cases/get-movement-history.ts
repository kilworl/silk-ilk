import { canViewAudit, type AuditEntry } from '@/domain/audit';
import type { Access, Project } from '@/domain/catalog';
import {
  movementCategory,
  movementTypeName,
  wasRegisteredOffline,
  type MovementCategory,
  type MovementTypeDefinition,
} from '@/domain/movement';
import type {
  AssetGateway,
  AuditGateway,
  CatalogGateway,
  MovementQuery,
  MovementTypeGateway,
} from '../ports/gateways';
import { buildLookup } from './lookup';

export const HISTORY_PAGE_SIZE = 20;
const AUDIT_PREVIEW = 8;

export interface HistoryEntry {
  id: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  type: string;
  label: string;
  category: MovementCategory;
  occurredAt: string;
  project: string | null;
  responsible: string | null;
  performedBy: string;
  location: string | null;
  notes: string | null;
  photos: number;
  offline: boolean;
}

export interface MovementHistory {
  entries: HistoryEntry[];
  total: number;
  page: number;
  pages: number;
  types: MovementTypeDefinition[];
  projects: Project[];
  /** Solo para el administrador; null para los demás roles. */
  audit: AuditEntry[] | null;
}

export const getMovementHistory = async (
  deps: {
    assets: AssetGateway;
    catalog: CatalogGateway;
    movementTypes: MovementTypeGateway;
    audit: AuditGateway;
  },
  who: Access,
  query: Omit<MovementQuery, 'limit' | 'offset'> & { page?: number },
): Promise<MovementHistory> => {
  const { page: requested, ...filter } = query;
  const page = Math.max(requested ?? 1, 1);
  const [list, types, projects, users, audit] = await Promise.all([
    deps.assets.movements({
      ...filter,
      limit: HISTORY_PAGE_SIZE,
      offset: (page - 1) * HISTORY_PAGE_SIZE,
    }),
    deps.movementTypes.list(),
    deps.catalog.projects(),
    deps.catalog.users(),
    canViewAudit(who)
      ? deps.audit.list({ limit: AUDIT_PREVIEW }).then((r) => r.items)
      : Promise.resolve(null),
  ]);
  const lookup = buildLookup(projects, users);
  return {
    total: list.total,
    page,
    pages: Math.max(Math.ceil(list.total / HISTORY_PAGE_SIZE), 1),
    types,
    projects,
    audit,
    entries: list.items.map((m) => ({
      id: m.id,
      assetId: m.assetId,
      assetCode: m.assetCode,
      assetName: m.assetName,
      type: m.type,
      label: movementTypeName(types, m.type),
      category: movementCategory(m.type),
      occurredAt: m.occurredAt,
      project: lookup.project(m.toProjectId ?? m.fromProjectId)?.name ?? null,
      responsible: lookup.user(m.responsibleId)?.name ?? null,
      performedBy: lookup.user(m.performedById)?.name ?? 'Usuario desconocido',
      location: m.location,
      notes: m.notes,
      photos: m.photos?.length ?? 0,
      offline: wasRegisteredOffline(m),
    })),
  };
};
