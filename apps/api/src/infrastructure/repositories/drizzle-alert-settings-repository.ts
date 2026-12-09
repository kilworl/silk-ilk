import { eq, sql } from 'drizzle-orm';
import type { AlertSettingsRepository } from '../../application/ports/repositories.js';
import type { AlertThresholds } from '../../domain/alert/alert.js';
import type { Database } from '../db/client.js';
import { alertSettings } from '../db/schema.js';

const SINGLETON_ID = 'default';

export class DrizzleAlertSettingsRepository implements AlertSettingsRepository {
  private ensured = false;

  constructor(private readonly db: Database) {}

  private async ensureTable(): Promise<void> {
    if (this.ensured) return;
    await this.db.execute(sql`
      CREATE TABLE IF NOT EXISTS alert_settings (
        id varchar(24) PRIMARY KEY,
        prolonged_use_days integer NOT NULL,
        maintenance_days integer NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    this.ensured = true;
  }

  async get(): Promise<AlertThresholds | null> {
    await this.ensureTable();
    const rows = await this.db
      .select()
      .from(alertSettings)
      .where(eq(alertSettings.id, SINGLETON_ID))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    return {
      prolongedUseDays: row.prolongedUseDays,
      maintenanceDays: row.maintenanceDays,
    };
  }

  async save(thresholds: AlertThresholds): Promise<void> {
    await this.ensureTable();
    await this.db
      .insert(alertSettings)
      .values({
        id: SINGLETON_ID,
        prolongedUseDays: thresholds.prolongedUseDays,
        maintenanceDays: thresholds.maintenanceDays,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: alertSettings.id,
        set: {
          prolongedUseDays: thresholds.prolongedUseDays,
          maintenanceDays: thresholds.maintenanceDays,
          updatedAt: new Date(),
        },
      });
  }
}
