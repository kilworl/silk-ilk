import type { Movement } from '../../domain/movement/movement.js';
import { NotFoundError } from '../../domain/shared/errors.js';
import type {
  AssetRepository,
  HistoryQuery,
  MovementRepository,
  Page,
} from '../ports/repositories.js';
import type { Actor, ObjectStorage, PhotoView } from '../ports/services.js';
import { authorize } from './authorize.js';

const MAX_LIMIT = 100;

export interface MovementView extends Omit<Movement, 'photos'> {
  photos: PhotoView[];
}

/** Firma las URLs de las evidencias para entregarlas al cliente. */
export const presentMovement = async (
  movement: Movement,
  storage?: ObjectStorage,
): Promise<MovementView> => {
  const { photos, ...rest } = movement;
  return {
    ...rest,
    photos: await Promise.all(
      (photos ?? []).map(async (p) => ({
        id: p.id,
        contentType: p.contentType,
        byteSize: p.byteSize,
        url: storage ? await storage.signDownload(p.objectKey) : p.objectKey,
        thumbUrl: storage ? await storage.signDownload(p.thumbKey) : p.thumbKey,
      })),
    ),
  };
};

export class GetAssetHistoryUseCase {
  constructor(
    private readonly assets: AssetRepository,
    private readonly movements: MovementRepository,
    private readonly storage?: ObjectStorage,
  ) {}

  async execute(
    actor: Actor,
    assetId: string,
    query: HistoryQuery = {},
  ): Promise<Page<MovementView>> {
    authorize(actor, 'asset:read');
    if (!(await this.assets.findById(assetId))) throw new NotFoundError('Activo no encontrado.');
    const page = await this.movements.listByAsset(assetId, {
      limit: Math.min(Math.max(query.limit ?? 50, 1), MAX_LIMIT),
      offset: Math.max(query.offset ?? 0, 0),
    });
    return { total: page.total, items: await Promise.all(page.items.map((m) => this.present(m))) };
  }

  /** Para exportación: recorre todas las páginas. */
  async listAll(actor: Actor, assetId: string): Promise<MovementView[]> {
    authorize(actor, 'asset:read');
    if (!(await this.assets.findById(assetId))) throw new NotFoundError('Activo no encontrado.');
    const items: MovementView[] = [];
    let offset = 0;
    const limit = 100;
    for (;;) {
      const page = await this.movements.listByAsset(assetId, { limit, offset });
      items.push(...(await Promise.all(page.items.map((m) => this.present(m)))));
      offset += limit;
      if (offset >= page.total) break;
    }
    return items;
  }

  private present(movement: Movement): Promise<MovementView> {
    return presentMovement(movement, this.storage);
  }
}
