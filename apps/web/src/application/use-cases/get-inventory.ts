import { assetQrPayload, type Asset } from '@/domain/asset';
import type { Project, User } from '@/domain/catalog';
import type { AssetGateway, AssetQuery, CatalogGateway, QrEncoder } from '../ports/gateways';
import { buildLookup } from './lookup';

export interface InventoryRow extends Asset {
  projectName: string | null;
  responsibleName: string | null;
  /** Miniatura del QR (SVG) cuando se pide con un codificador. */
  qrSvg: string | null;
}

export interface Inventory {
  rows: InventoryRow[];
  total: number;
  projects: Project[];
  users: User[];
}

export const PAGE_SIZE = 25;

export const getInventory = async (
  deps: { assets: AssetGateway; catalog: CatalogGateway; qr?: QrEncoder },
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
    rows: await Promise.all(
      page.items.map(async (asset) => ({
        ...asset,
        projectName: lookup.project(asset.currentProjectId)?.name ?? null,
        responsibleName: lookup.user(asset.currentResponsibleId)?.name ?? null,
        qrSvg: deps.qr ? await deps.qr.toSvg(assetQrPayload(asset.code)) : null,
      })),
    ),
  };
};
