import { sql } from 'drizzle-orm';
import type { UserProjectsRepository } from '../../application/ports/repositories.js';
import type { Database } from '../db/client.js';

export class DrizzleUserProjectsRepository implements UserProjectsRepository {
  private ensured = false;

  constructor(private readonly db: Database) {}

  private async ensureTable(): Promise<void> {
    if (this.ensured) return;
    await this.db.execute(sql`
      CREATE TABLE IF NOT EXISTS user_projects (
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        PRIMARY KEY (user_id, project_id)
      )
    `);
    this.ensured = true;
  }

  async listProjectIds(userId: string): Promise<string[]> {
    await this.ensureTable();
    const res = await this.db.execute<{ project_id: string }>(
      sql`SELECT project_id FROM user_projects WHERE user_id = ${userId}::uuid`,
    );
    return res.rows.map((r) => r.project_id);
  }

  async setProjectIds(userId: string, projectIds: string[]): Promise<void> {
    await this.ensureTable();
    const unique = [...new Set(projectIds)];
    await this.db.transaction(async (tx) => {
      await tx.execute(sql`DELETE FROM user_projects WHERE user_id = ${userId}::uuid`);
      for (const projectId of unique) {
        await tx.execute(
          sql`INSERT INTO user_projects (user_id, project_id) VALUES (${userId}::uuid, ${projectId}::uuid) ON CONFLICT DO NOTHING`,
        );
      }
    });
  }
}
