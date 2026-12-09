import type { Asset } from '../../domain/asset/asset.js';
import type { Movement } from '../../domain/movement/movement.js';
import type {
  AssetRepository,
  MovementFilter,
  MovementRepository,
  Page,
} from '../ports/repositories.js';
import type { Actor, ObjectStorage } from '../ports/services.js';
import { authorize } from './authorize.js';
import { presentMovement, type MovementView } from './get-asset-history.js';

const MAX_LIMIT = 100;

export interface MovementListItem extends MovementView {
  assetCode: string;
  assetName: string;
}

/** Historial global de movimientos (todos los activos) con filtros. */
export class ListMovementsUseCase {
  constructor(
    private readonly movements: MovementRepository,
    private readonly assets: AssetRepository,
    private readonly storage?: ObjectStorage,
  ) {}

  async execute(actor: Actor, filter: MovementFilter = {}): Promise<Page<MovementListItem>> {
    authorize(actor, 'asset:read');
    const page = await this.movements.list({
      ...filter,
      limit: Math.min(Math.max(filter.limit ?? 50, 1), MAX_LIMIT),
      offset: Math.max(filter.offset ?? 0, 0),
    });
    return { total: page.total, items: await this.present(page.items) };
  }

  /** Para exportación: recorre todas las páginas (con un tope de seguridad). */
  async listAll(
    actor: Actor,
    filter: MovementFilter = {},
    max = 5000,
  ): Promise<MovementListItem[]> {
    authorize(actor, 'asset:read');
    const items: MovementListItem[] = [];
    let offset = 0;
    for (;;) {
      const page = await this.movements.list({ ...filter, limit: MAX_LIMIT, offset });
      items.push(...(await this.present(page.items)));
      offset += MAX_LIMIT;
      if (offset >= page.total || items.length >= max) break;
    }
    return items;
  }

  private async present(movements: Movement[]): Promise<MovementListItem[]> {
    const ids = [...new Set(movements.map((m) => m.assetId))];
    const assets = new Map<string, Asset>();
    await Promise.all(
      ids.map(async (id) => {
        const asset = await this.assets.findById(id);
        if (asset) assets.set(id, asset);
      }),
    );
    return Promise.all(
      movements.map(async (m) => ({
        ...(await presentMovement(m, this.storage)),
        assetCode: assets.get(m.assetId)?.code ?? '—',
        assetName: assets.get(m.assetId)?.name ?? 'Activo eliminado',
      })),
    );
  }
}
