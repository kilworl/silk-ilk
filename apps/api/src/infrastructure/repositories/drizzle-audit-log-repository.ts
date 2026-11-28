import { and, count, desc, eq, gte, lte, type SQL } from 'drizzle-orm';
import type {
  AuditFilter,
  AuditLogRepository,
  Page,
} from '../../application/ports/repositories.js';
import type { AuditEntry } from '../../domain/audit/audit-entry.js';
import type { Database } from '../db/client.js';
import { auditLog } from '../db/schema.js';

export class DrizzleAuditLogRepository implements AuditLogRepository {
  constructor(private readonly db: Database) {}

  async append(entries: AuditEntry[]): Promise<void> {
    if (!entries.length) return;
    for (let i = 0; i < entries.length; i += 200) {
      await this.db.insert(auditLog).values(entries.slice(i, i + 200));
    }
  }

  async list(filter: AuditFilter): Promise<Page<AuditEntry>> {
    const conditions: (SQL | undefined)[] = [
      filter.actorId ? eq(auditLog.actorId, filter.actorId) : undefined,
      filter.action ? eq(auditLog.action, filter.action) : undefined,
      filter.entityType ? eq(auditLog.entityType, filter.entityType) : undefined,
      filter.entityId ? eq(auditLog.entityId, filter.entityId) : undefined,
      filter.from ? gte(auditLog.occurredAt, filter.from) : undefined,
      filter.to ? lte(auditLog.occurredAt, filter.to) : undefined,
    ];
    const where = and(...conditions);
    const [items, [totalRow]] = await Promise.all([
      this.db
        .select()
        .from(auditLog)
        .where(where)
        .orderBy(desc(auditLog.occurredAt), desc(auditLog.id))
        .limit(filter.limit ?? 50)
        .offset(filter.offset ?? 0),
      this.db.select({ total: count() }).from(auditLog).where(where),
    ]);
    return { items, total: totalRow?.total ?? 0 };
  }
}
