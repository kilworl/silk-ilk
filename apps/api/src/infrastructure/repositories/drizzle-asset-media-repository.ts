import { sql } from 'drizzle-orm';
import type { AssetMediaRepository } from '../../application/ports/repositories.js';
import type { AssetMedia, AssetMediaKind } from '../../domain/asset/media.js';
import type { Database } from '../db/client.js';

interface Row {
  id: string;
  asset_id: string;
  kind: AssetMediaKind;
  object_key: string;
  content_type: string;
  caption: string | null;
  uploaded_by_id: string;
  uploaded_by_name: string;
  created_at: Date | string;
}

/**
 * Persiste fotos y videos de cada activo en PostgreSQL.
 * Crea la tabla automáticamente si aún no existe para funcionar sin migración manual.
 */
export class DrizzleAssetMediaRepository implements AssetMediaRepository {
  private ready = false;

  constructor(private readonly db: Database) {}

  private async ensureTable(): Promise<void> {
    if (this.ready) return;
    await this.db.execute(sql`
      CREATE TABLE IF NOT EXISTS asset_media (
        id uuid PRIMARY KEY,
        asset_id uuid NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
        kind text NOT NULL,
        object_key text NOT NULL,
        content_type text NOT NULL,
        caption text,
        uploaded_by_id uuid NOT NULL,
        uploaded_by_name text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await this.db.execute(sql`
      CREATE INDEX IF NOT EXISTS asset_media_asset_idx ON asset_media (asset_id, created_at DESC)
    `);
    this.ready = true;
  }

  async listByAssetId(assetId: string): Promise<AssetMedia[]> {
    await this.ensureTable();
    const res = await this.db.execute(sql`
      SELECT id, asset_id, kind, object_key, content_type, caption, uploaded_by_id, uploaded_by_name, created_at
      FROM asset_media
      WHERE asset_id = ${assetId}::uuid
      ORDER BY created_at DESC
    `);
    return (res.rows as unknown as Row[]).map((row) => ({
      id: row.id,
      assetId: row.asset_id,
      kind: row.kind,
      objectKey: row.object_key,
      contentType: row.content_type,
      caption: row.caption,
      uploadedById: row.uploaded_by_id,
      uploadedByName: row.uploaded_by_name,
      createdAt: row.created_at instanceof Date ? row.created_at : new Date(row.created_at),
    }));
  }

  async add(item: AssetMedia): Promise<void> {
    await this.ensureTable();
    await this.db.execute(sql`
      INSERT INTO asset_media (
        id, asset_id, kind, object_key, content_type, caption, uploaded_by_id, uploaded_by_name, created_at
      )
      VALUES (
        ${item.id}::uuid,
        ${item.assetId}::uuid,
        ${item.kind},
        ${item.objectKey},
        ${item.contentType},
        ${item.caption},
        ${item.uploadedById}::uuid,
        ${item.uploadedByName},
        ${item.createdAt.toISOString()}::timestamptz
      )
    `);
  }

  async remove(assetId: string, mediaId: string): Promise<void> {
    await this.ensureTable();
    await this.db.execute(sql`
      DELETE FROM asset_media
      WHERE id = ${mediaId}::uuid AND asset_id = ${assetId}::uuid
    `);
  }
}
