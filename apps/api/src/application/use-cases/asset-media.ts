import {
  assertMediaKey,
  kindFromContentType,
  type AssetMedia,
  type AssetMediaView,
} from '../../domain/asset/media.js';
import { NotFoundError } from '../../domain/shared/errors.js';
import type {
  AssetMediaRepository,
  AssetRepository,
  UserRepository,
} from '../ports/repositories.js';
import type { Actor, Clock, IdGenerator, ObjectStorage } from '../ports/services.js';
import { authorize } from './authorize.js';

const hydrate = async (
  item: AssetMedia,
  storage: ObjectStorage,
): Promise<AssetMediaView> => ({
  id: item.id,
  assetId: item.assetId,
  kind: item.kind,
  objectKey: item.objectKey,
  url: await storage.signDownload(item.objectKey),
  contentType: item.contentType,
  caption: item.caption,
  uploadedByName: item.uploadedByName,
  createdAt: item.createdAt.toISOString(),
});

export class ListAssetMediaUseCase {
  constructor(
    private readonly media: AssetMediaRepository,
    private readonly storage: ObjectStorage,
  ) {}

  async execute(actor: Actor, assetId: string): Promise<AssetMediaView[]> {
    authorize(actor, 'asset:read');
    const items = await this.media.listByAssetId(assetId);
    return Promise.all(items.map((item) => hydrate(item, this.storage)));
  }
}

export class AddAssetMediaUseCase {
  constructor(
    private readonly assets: AssetRepository,
    private readonly users: UserRepository,
    private readonly media: AssetMediaRepository,
    private readonly storage: ObjectStorage,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(
    actor: Actor,
    assetId: string,
    input: { objectKey: string; contentType: string; caption?: string | null },
  ): Promise<AssetMediaView> {
    authorize(actor, 'movement:create');
    assertMediaKey(input.objectKey);
    const kind = kindFromContentType(input.contentType);
    const asset = await this.assets.findById(assetId);
    if (!asset) throw new NotFoundError('Activo no encontrado.');
    const user = await this.users.findById(actor.id);
    const record: AssetMedia = {
      id: this.ids.next(),
      assetId,
      kind,
      objectKey: input.objectKey,
      contentType: input.contentType,
      caption: input.caption?.trim() || null,
      uploadedById: actor.id,
      uploadedByName: user?.name ?? 'Usuario',
      createdAt: this.clock.now(),
    };
    await this.media.add(record);
    return hydrate(record, this.storage);
  }
}

export class DeleteAssetMediaUseCase {
  constructor(private readonly media: AssetMediaRepository) {}

  async execute(actor: Actor, assetId: string, mediaId: string): Promise<void> {
    authorize(actor, 'movement:create');
    await this.media.remove(assetId, mediaId);
  }
}
