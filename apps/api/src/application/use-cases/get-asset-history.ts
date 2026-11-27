import type { Movement } from '../../domain/movement/movement.js';
import { NotFoundError } from '../../domain/shared/errors.js';
import type { AssetRepository, MovementRepository } from '../ports/repositories.js';
import type { Actor } from '../ports/services.js';
import { authorize } from './authorize.js';

export class GetAssetHistoryUseCase {
  constructor(
    private readonly assets: AssetRepository,
    private readonly movements: MovementRepository,
  ) {}

  async execute(actor: Actor, assetId: string): Promise<Movement[]> {
    authorize(actor, 'asset:read');
    if (!(await this.assets.findById(assetId))) throw new NotFoundError('Activo no encontrado.');
    return this.movements.listByAsset(assetId);
  }
}
