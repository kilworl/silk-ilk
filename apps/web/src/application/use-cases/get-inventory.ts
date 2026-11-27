import type { Asset } from '@/domain/asset';
import type { Project, User } from '@/domain/catalog';
import type { AssetGateway, AssetQuery, CatalogGateway } from '../ports/gateways';
import { buildLookup } from './lookup';

export interface InventoryRow extends Asset {
  projectName: string | null;
  responsibleName: string | null;
}

export interface Inventory {
  rows: InventoryRow[];
  total: number;
  projects: Project[];
  users: User[];
}

export const PAGE_SIZE = 25;

export const getInventory = async (
  deps: { assets: AssetGateway; catalog: CatalogGateway },
  query: AssetQuery,
): Promise<Inventory> => {
  const [page, projects, users] = await Promise.all([
    deps.assets.list({ limit: PAGE_SIZE, ...query }),
    deps.catalog.projects(),
    deps.catalog.users(),
  ]);
  const lookup = buildLookup(projects, users);
  return {
    total: page.total,
    projects,
    users,
    rows: page.items.map((asset) => ({
      ...asset,
      projectName: lookup.project(asset.currentProjectId)?.name ?? null,
      responsibleName: lookup.user(asset.currentResponsibleId)?.name ?? null,
    })),
  };
};
