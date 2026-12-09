import type { Asset } from '../../domain/asset/asset.js';
import type {
  AssetFilter,
  AssetRepository,
  Page,
  UserProjectsRepository,
} from '../ports/repositories.js';
import type { Actor } from '../ports/services.js';
import { authorize } from './authorize.js';

const MAX_LIMIT = 100;

export class ListAssetsUseCase {
  constructor(
    private readonly assets: AssetRepository,
    private readonly userProjects?: UserProjectsRepository,
  ) {}

  async execute(actor: Actor, filter: AssetFilter): Promise<Page<Asset>> {
    authorize(actor, 'asset:read');
    let projectIds = filter.projectIds;
    if (actor.role === 'cliente' && this.userProjects) {
      const assigned = await this.userProjects.listProjectIds(actor.id);
      if (assigned.length > 0) {
        if (filter.projectId && !assigned.includes(filter.projectId)) {
          return { items: [], total: 0 };
        }
        projectIds = filter.projectId ? [filter.projectId] : assigned;
      }
    }
    return this.assets.list({
      ...filter,
      projectIds,
      search: filter.search?.trim() || undefined,
      limit: Math.min(Math.max(filter.limit ?? 50, 1), MAX_LIMIT),
      offset: Math.max(filter.offset ?? 0, 0),
    });
  }
}
