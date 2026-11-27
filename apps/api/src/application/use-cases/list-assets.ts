import type { Asset } from '../../domain/asset/asset.js';
import type { AssetFilter, AssetRepository, Page } from '../ports/repositories.js';
import type { Actor } from '../ports/services.js';
import { authorize } from './authorize.js';

const MAX_LIMIT = 100;

export class ListAssetsUseCase {
  constructor(private readonly assets: AssetRepository) {}

  async execute(actor: Actor, filter: AssetFilter): Promise<Page<Asset>> {
    authorize(actor, 'asset:read');
    return this.assets.list({
      ...filter,
      search: filter.search?.trim() || undefined,
      limit: Math.min(Math.max(filter.limit ?? 50, 1), MAX_LIMIT),
      offset: Math.max(filter.offset ?? 0, 0),
    });
  }
}
