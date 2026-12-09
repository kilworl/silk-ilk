import { eq, sql } from 'drizzle-orm';
import type { Inspection360Repository } from '../../application/ports/repositories.js';
import type { AssetInspection360 } from '../../domain/asset/inspection-360.js';
import type { Database } from '../db/client.js';
import { assetInspections360 } from '../db/schema.js';

export class DrizzleInspection360Repository implements Inspection360Repository {
  private ensured = false;

  constructor(private readonly db: Database) {}

  private async ensureTable(): Promise<void> {
    if (this.ensured) return;
    await this.db.execute(sql`
      CREATE TABLE IF NOT EXISTS asset_inspections_360 (
        asset_id uuid PRIMARY KEY REFERENCES assets(id) ON DELETE CASCADE,
        frames jsonb NOT NULL DEFAULT '[]'::jsonb,
        pins jsonb NOT NULL DEFAULT '[]'::jsonb,
        captured_by_id uuid NOT NULL,
        captured_by_name varchar(120) NOT NULL,
        captured_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    this.ensured = true;
  }

  async findByAssetId(assetId: string): Promise<AssetInspection360 | null> {
    await this.ensureTable();
    const rows = await this.db
      .select()
      .from(assetInspections360)
      .where(eq(assetInspections360.assetId, assetId))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    return {
      assetId: row.assetId,
      frames: row.frames,
      pins: row.pins,
      capturedById: row.capturedById,
      capturedByName: row.capturedByName,
      capturedAt: row.capturedAt,
      updatedAt: row.updatedAt,
    };
  }

  async save(inspection: AssetInspection360): Promise<void> {
    await this.ensureTable();
    await this.db
      .insert(assetInspections360)
      .values({
        assetId: inspection.assetId,
        frames: inspection.frames,
        pins: inspection.pins,
        capturedById: inspection.capturedById,
        capturedByName: inspection.capturedByName,
        capturedAt: inspection.capturedAt,
        updatedAt: inspection.updatedAt,
      })
      .onConflictDoUpdate({
        target: assetInspections360.assetId,
        set: {
          frames: inspection.frames,
          pins: inspection.pins,
          capturedById: inspection.capturedById,
          capturedByName: inspection.capturedByName,
          capturedAt: inspection.capturedAt,
          updatedAt: inspection.updatedAt,
        },
      });
  }
}
