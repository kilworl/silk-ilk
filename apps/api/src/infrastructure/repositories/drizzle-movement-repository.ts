import { and, desc, eq } from 'drizzle-orm';
import type { MovementRepository } from '../../application/ports/repositories.js';
import type { Asset } from '../../domain/asset/asset.js';
import type { Movement } from '../../domain/movement/movement.js';
import { ConflictError } from '../../domain/shared/errors.js';
import type { Database } from '../db/client.js';
import { assets, movements } from '../db/schema.js';

export class DrizzleMovementRepository implements MovementRepository {
  constructor(private readonly db: Database) {}

  async findByClientId(clientId: string): Promise<Movement | null> {
    const [row] = await this.db
      .select()
      .from(movements)
      .where(eq(movements.clientId, clientId))
      .limit(1);
    return row ?? null;
  }

  listByAsset(assetId: string): Promise<Movement[]> {
    return this.db
      .select()
      .from(movements)
      .where(eq(movements.assetId, assetId))
      .orderBy(desc(movements.occurredAt));
  }

  async record(movement: Movement, asset: Asset, expectedVersion: number): Promise<void> {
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
      await tx.insert(movements).values(movement);
    });
  }
}
