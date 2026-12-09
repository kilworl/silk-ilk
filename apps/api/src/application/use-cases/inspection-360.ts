import type {
  AssetInspection360,
  AssetInspection360View,
  DefectPin,
  Inspection360Frame,
} from '../../domain/asset/inspection-360.js';
import { NotFoundError, ValidationError } from '../../domain/shared/errors.js';
import type {
  AssetRepository,
  Inspection360Repository,
  UserRepository,
} from '../ports/repositories.js';
import type { Actor, Clock, ObjectStorage } from '../ports/services.js';
import { authorize } from './authorize.js';

const MIN_FRAMES = 4;
const MAX_FRAMES = 36;

const hydrate = async (
  inspection: AssetInspection360,
  storage: ObjectStorage,
): Promise<AssetInspection360View> => ({
  assetId: inspection.assetId,
  frames: await Promise.all(
    inspection.frames.map(async (f) => ({
      key: f.objectKey,
      url: await storage.signDownload(f.objectKey),
      angleDeg: f.angleDeg,
    })),
  ),
  pins: inspection.pins,
  capturedByName: inspection.capturedByName,
  capturedAt: inspection.capturedAt.toISOString(),
  updatedAt: inspection.updatedAt.toISOString(),
});

export class GetInspection360UseCase {
  constructor(
    private readonly inspections: Inspection360Repository,
    private readonly storage: ObjectStorage,
  ) {}

  async execute(actor: Actor, assetId: string): Promise<AssetInspection360View | null> {
    authorize(actor, 'asset:read');
    const found = await this.inspections.findByAssetId(assetId);
    if (!found) return null;
    return hydrate(found, this.storage);
  }
}

export class SaveInspection360UseCase {
  constructor(
    private readonly assets: AssetRepository,
    private readonly users: UserRepository,
    private readonly inspections: Inspection360Repository,
    private readonly storage: ObjectStorage,
    private readonly clock: Clock,
  ) {}

  async execute(
    actor: Actor,
    assetId: string,
    input: { frames: Inspection360Frame[]; pins?: DefectPin[] },
  ): Promise<AssetInspection360View> {
    authorize(actor, 'movement:create');
    const asset = await this.assets.findById(assetId);
    if (!asset) throw new NotFoundError('Activo no encontrado.');
    if (input.frames.length < MIN_FRAMES || input.frames.length > MAX_FRAMES) {
      throw new ValidationError(
        `Una captura 360° debe tener entre ${MIN_FRAMES} y ${MAX_FRAMES} fotos.`,
      );
    }
    const user = await this.users.findById(actor.id);
    const now = this.clock.now();
    const record: AssetInspection360 = {
      assetId,
      frames: input.frames,
      pins: input.pins ?? [],
      capturedById: actor.id,
      capturedByName: user?.name ?? 'Usuario',
      capturedAt: now,
      updatedAt: now,
    };
    await this.inspections.save(record);
    return hydrate(record, this.storage);
  }
}

export class UpdateInspection360PinsUseCase {
  constructor(
    private readonly inspections: Inspection360Repository,
    private readonly storage: ObjectStorage,
    private readonly clock: Clock,
  ) {}

  async execute(actor: Actor, assetId: string, pins: DefectPin[]): Promise<AssetInspection360View> {
    authorize(actor, 'movement:create');
    const current = await this.inspections.findByAssetId(assetId);
    if (!current) throw new NotFoundError('Este activo aún no tiene captura 360°.');
    const updated: AssetInspection360 = {
      ...current,
      pins: pins.filter((p) => p.frameIndex >= 0 && p.frameIndex < current.frames.length),
      updatedAt: this.clock.now(),
    };
    await this.inspections.save(updated);
    return hydrate(updated, this.storage);
  }
}
