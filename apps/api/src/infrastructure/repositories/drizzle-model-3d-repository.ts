import { sql } from 'drizzle-orm';
import type { Model3dRepository } from '../../application/ports/repositories.js';
import type { AssetModel3d } from '../../domain/asset/model-3d.js';
import type { Database } from '../db/client.js';

interface Row {
  asset_id: string;
  object_key: string;
  uploaded_by_id: string;
  uploaded_by_name: string;
  updated_at: Date | string;
}

/**
 * Persiste el modelo 3D (.glb) personalizado de cada activo en PostgreSQL.
 * Crea la tabla automáticamente si aún no existe para que funcione sin migración manual.
 */
export class DrizzleModel3dRepository implements Model3dRepository {
  private ready = false;

  constructor(private readonly db: Database) {}

  private async ensureTable(): Promise<void> {
    if (this.ready) return;
    await this.db.execute(sql`
      CREATE TABLE IF NOT EXISTS asset_models_3d (
        asset_id uuid PRIMARY KEY REFERENCES assets(id) ON DELETE CASCADE,
        object_key text NOT NULL,
        uploaded_by_id uuid NOT NULL,
        uploaded_by_name text NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    this.ready = true;
  }

  async findByAssetId(assetId: string): Promise<AssetModel3d | null> {
    await this.ensureTable();
    const res = await this.db.execute(sql`
      SELECT asset_id, object_key, uploaded_by_id, uploaded_by_name, updated_at
      FROM asset_models_3d
      WHERE asset_id = ${assetId}::uuid
      LIMIT 1
    `);
    const row = (res.rows as unknown as Row[])[0];
    if (!row) return null;
    return {
      assetId: row.asset_id,
      objectKey: row.object_key,
      uploadedById: row.uploaded_by_id,
      uploadedByName: row.uploaded_by_name,
      updatedAt: row.updated_at instanceof Date ? row.updated_at : new Date(row.updated_at),
    };
  }

  async save(model: AssetModel3d): Promise<void> {
    await this.ensureTable();
    await this.db.execute(sql`
      INSERT INTO asset_models_3d (
        asset_id, object_key, uploaded_by_id, uploaded_by_name, updated_at
      )
      VALUES (
        ${model.assetId}::uuid,
        ${model.objectKey},
        ${model.uploadedById}::uuid,
        ${model.uploadedByName},
        ${model.updatedAt.toISOString()}::timestamptz
      )
      ON CONFLICT (asset_id) DO UPDATE SET
        object_key = EXCLUDED.object_key,
        uploaded_by_id = EXCLUDED.uploaded_by_id,
        uploaded_by_name = EXCLUDED.uploaded_by_name,
        updated_at = EXCLUDED.updated_at
    `);
  }
}
