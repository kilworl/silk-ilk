import { and, count, desc, eq, inArray } from 'drizzle-orm';
import type {
  HistoryQuery,
  MovementRepository,
  Page,
} from '../../application/ports/repositories.js';
import type { Asset } from '../../domain/asset/asset.js';
import type { Movement } from '../../domain/movement/movement.js';
import type { MovementPhoto, PhotoContentType } from '../../domain/movement/photo.js';
import { ConflictError } from '../../domain/shared/errors.js';
import type { Database } from '../db/client.js';
import { assets, movementPhotos, movements } from '../db/schema.js';

export class DrizzleMovementRepository implements MovementRepository {
  constructor(private readonly db: Database) {}

  async findByClientId(clientId: string): Promise<Movement | null> {
    const [row] = await this.db
      .select()
      .from(movements)
      .where(eq(movements.clientId, clientId))
      .limit(1);
    if (!row) return null;
    const [withPhotos] = await this.attachPhotos([row]);
    return withPhotos ?? null;
  }

  async listByAsset(assetId: string, query: HistoryQuery = {}): Promise<Page<Movement>> {
    const where = eq(movements.assetId, assetId);
    const [rows, [totalRow]] = await Promise.all([
      this.db
        .select()
        .from(movements)
        .where(where)
        .orderBy(desc(movements.occurredAt))
        .limit(query.limit ?? 50)
        .offset(query.offset ?? 0),
      this.db.select({ total: count() }).from(movements).where(where),
    ]);
    return { items: await this.attachPhotos(rows), total: totalRow?.total ?? 0 };
  }

  async record(
    movement: Movement,
    asset: Asset,
    expectedVersion: number,
    photos: MovementPhoto[] = [],
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      const { id: _id, createdAt: _createdAt, ...changes } = asset;
      const updated = await tx
        .update(assets)
        .set(changes)
        .where(and(eq(assets.id, asset.id), eq(assets.version, expectedVersion)))
        .returning({ id: assets.id });
      if (updated.length === 0) {
        throw new ConflictError('El activo fue modificado por otro usuario. Vuelve a consultarlo.');
      }
      const { photos: _photos, ...row } = movement;
      await tx.insert(movements).values(row);
      if (photos.length) {
        await tx.insert(movementPhotos).values(
          photos.map((p) => ({
            id: p.id,
            movementId: p.movementId,
            objectKey: p.objectKey,
            thumbKey: p.thumbKey,
            contentType: p.contentType,
            byteSize: p.byteSize,
          })),
        );
      }
    });
  }

  private async attachPhotos(rows: Omit<Movement, 'photos'>[]): Promise<Movement[]> {
    if (rows.length === 0) return [];
    const photos = await this.db
      .select()
      .from(movementPhotos)
      .where(
        inArray(
          movementPhotos.movementId,
          rows.map((r) => r.id),
        ),
      );
    const byMovement = new Map<string, MovementPhoto[]>();
    for (const p of photos) {
      const list = byMovement.get(p.movementId) ?? [];
      list.push({
        id: p.id,
        movementId: p.movementId,
        objectKey: p.objectKey,
        thumbKey: p.thumbKey,
        contentType: p.contentType as PhotoContentType,
        byteSize: p.byteSize,
      });
      byMovement.set(p.movementId, list);
    }
    return rows.map((row) => ({ ...row, photos: byMovement.get(row.id) ?? [] }));
  }
}
