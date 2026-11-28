import {
  createAsset,
  formatAssetCode,
  type Asset,
  type NewAssetProps,
} from '../../domain/asset/asset.js';
import type { AssetRepository } from '../ports/repositories.js';
import type { Actor, Clock, IdGenerator } from '../ports/services.js';
import type { AuditTrail } from '../services/audit-trail.js';
import { authorize } from './authorize.js';

export class CreateAssetUseCase {
  constructor(
    private readonly assets: AssetRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly audit: AuditTrail,
  ) {}

  async execute(actor: Actor, props: NewAssetProps): Promise<Asset> {
    authorize(actor, 'asset:create');
    const sequence = await this.assets.nextSequence(props.type);
    const asset = createAsset(
      this.ids.next(),
      formatAssetCode(props.type, sequence),
      props,
      this.clock.now(),
    );
    await this.assets.create(asset);
    await this.audit.record(actor, {
      action: 'asset.create',
      entityType: 'asset',
      entityId: asset.id,
      after: asset,
    });
    return asset;
  }
}
