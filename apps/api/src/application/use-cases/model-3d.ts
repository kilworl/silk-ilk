import type { AssetModel3d, AssetModel3dView } from '../../domain/asset/model-3d.js';
import { assertModel3dKey } from '../../domain/asset/model-3d.js';
import { NotFoundError } from '../../domain/shared/errors.js';
import type {
  AssetRepository,
  Model3dRepository,
  UserRepository,
} from '../ports/repositories.js';
import type { Actor, Clock, ObjectStorage } from '../ports/services.js';
import { authorize } from './authorize.js';

const hydrate = async (
  model: AssetModel3d,
  storage: ObjectStorage,
): Promise<AssetModel3dView> => ({
  assetId: model.assetId,
  objectKey: model.objectKey,
  url: await storage.signDownload(model.objectKey),
  uploadedByName: model.uploadedByName,
  updatedAt: model.updatedAt.toISOString(),
});

export class GetModel3dUseCase {
  constructor(
    private readonly models: Model3dRepository,
    private readonly storage: ObjectStorage,
  ) {}

  async execute(actor: Actor, assetId: string): Promise<AssetModel3dView | null> {
    authorize(actor, 'asset:read');
    const found = await this.models.findByAssetId(assetId);
    if (!found) return null;
    return hydrate(found, this.storage);
  }
}

export class SaveModel3dUseCase {
  constructor(
    private readonly assets: AssetRepository,
    private readonly users: UserRepository,
    private readonly models: Model3dRepository,
    private readonly storage: ObjectStorage,
    private readonly clock: Clock,
  ) {}

  async execute(
    actor: Actor,
    assetId: string,
    input: { objectKey: string },
  ): Promise<AssetModel3dView> {
    authorize(actor, 'movement:create');
    assertModel3dKey(input.objectKey);
    const asset = await this.assets.findById(assetId);
    if (!asset) throw new NotFoundError('Activo no encontrado.');
    const user = await this.users.findById(actor.id);
    const record: AssetModel3d = {
      assetId,
      objectKey: input.objectKey,
      uploadedById: actor.id,
      uploadedByName: user?.name ?? 'Usuario',
      updatedAt: this.clock.now(),
    };
    await this.models.save(record);
    return hydrate(record, this.storage);
  }
}
