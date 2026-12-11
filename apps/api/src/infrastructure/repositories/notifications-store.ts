import crypto from 'node:crypto';
import type pg from 'pg';

export type NotificationSeverity = 'info' | 'success' | 'warning' | 'danger';

export interface NotificationRecord {
  id: string;
  tenantId: string;
  category: string;
  severity: NotificationSeverity;
  title: string;
  message: string;
  targetRoles: string[];
  actorName: string | null;
  entityId: string | null;
  readBy: string[];
  createdAt: string;
}

export interface UserNotification extends NotificationRecord {
  read: boolean;
}

export interface CreateNotificationInput {
  tenantId?: string;
  category: string;
  severity?: NotificationSeverity;
  title: string;
  message: string;
  targetRoles?: string[];
  actorName?: string | null;
  entityId?: string | null;
}

export interface ListNotificationsInput {
  userId: string;
  role: string;
  tenantId?: string;
  limit?: number;
}

export interface ListNotificationsResult {
  notifications: UserNotification[];
  unreadCount: number;
}

interface NotificationRow {
  id: string;
  tenant_id: string;
  category: string;
  severity: string;
  title: string;
  message: string;
  target_roles: unknown;
  actor_name: string | null;
  entity_id: string | null;
  read_by: unknown;
  created_at: Date | string;
}

const DEFAULT_TARGET_ROLES = ['admin', 'bodega', 'campo'];

const CREATE_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS p1_notifications (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ilk',
  category TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  target_roles JSONB NOT NULL DEFAULT '["admin","bodega","campo"]'::jsonb,
  actor_name TEXT,
  entity_id TEXT,
  read_by JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

const toIso = (value: Date | string | null | undefined): string => {
  if (value == null) return new Date().toISOString();
  return value instanceof Date ? value.toISOString() : String(value);
};

const parseStringArray = (raw: unknown, fallback: string[]): string[] => {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item));
  }
  if (typeof raw === 'string') {
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map((item) => String(item)) : fallback;
    } catch {
      return fallback;
    }
  }
  return fallback;
};

const normalizeSeverity = (value: string | undefined): NotificationSeverity => {
  if (value === 'success' || value === 'warning' || value === 'danger') {
    return value;
  }
  return 'info';
};

const mapRow = (row: NotificationRow): NotificationRecord => ({
  id: row.id,
  tenantId: row.tenant_id,
  category: row.category,
  severity: normalizeSeverity(row.severity),
  title: row.title,
  message: row.message,
  targetRoles: parseStringArray(row.target_roles, DEFAULT_TARGET_ROLES),
  actorName: row.actor_name ?? null,
  entityId: row.entity_id ?? null,
  readBy: parseStringArray(row.read_by, []),
  createdAt: toIso(row.created_at),
});

export class NotificationsStore {
  private readonly memory = new Map<string, NotificationRecord>();
  private tableReady: Promise<void> | null = null;

  constructor(private readonly pool?: pg.Pool) {}

  private async ensureTable(): Promise<void> {
    if (!this.pool) return;
    if (!this.tableReady) {
      this.tableReady = this.pool
        .query(CREATE_TABLE_SQL)
        .then(() => undefined)
        .catch((err) => {
          this.tableReady = null;
          throw err;
        });
    }
    await this.tableReady;
  }

  async createNotification(input: CreateNotificationInput): Promise<NotificationRecord> {
    const id = crypto.randomUUID();
    const tenantId = input.tenantId ?? 'ilk';
    const severity = normalizeSeverity(input.severity);
    const targetRoles =
      input.targetRoles && input.targetRoles.length > 0
        ? [...new Set(input.targetRoles)]
        : [...DEFAULT_TARGET_ROLES];
    const actorName = input.actorName ?? null;
    const entityId = input.entityId ?? null;
    const nowIso = new Date().toISOString();

    if (!this.pool) {
      const record: NotificationRecord = {
        id,
        tenantId,
        category: input.category,
        severity,
        title: input.title,
        message: input.message,
        targetRoles,
        actorName,
        entityId,
        readBy: [],
        createdAt: nowIso,
      };
      this.memory.set(id, record);
      return record;
    }

    await this.ensureTable();
    const { rows } = await this.pool.query<NotificationRow>(
      `INSERT INTO p1_notifications (
        id, tenant_id, category, severity, title, message,
        target_roles, actor_name, entity_id, read_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, '[]'::jsonb)
      RETURNING *`,
      [
        id,
        tenantId,
        input.category,
        severity,
        input.title,
        input.message,
        JSON.stringify(targetRoles),
        actorName,
        entityId,
      ],
    );
    return mapRow(rows[0]!);
  }

  async listForUser(input: ListNotificationsInput): Promise<ListNotificationsResult> {
    const tenantId = input.tenantId ?? 'ilk';
    const limit = Math.max(1, Math.min(200, input.limit ?? 30));

    if (!this.pool) {
      const matching = [...this.memory.values()]
        .reverse()
        .filter((n) => n.tenantId === tenantId && n.targetRoles.includes(input.role))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const unreadCount = matching.filter((n) => !n.readBy.includes(input.userId)).length;
      const notifications: UserNotification[] = matching.slice(0, limit).map((n) => ({
        ...n,
        read: n.readBy.includes(input.userId),
      }));
      return { notifications, unreadCount };
    }

    await this.ensureTable();
    const [{ rows }, { rows: countRows }] = await Promise.all([
      this.pool.query<NotificationRow>(
        `SELECT * FROM p1_notifications
         WHERE tenant_id = $1 AND target_roles ? $2
         ORDER BY created_at DESC
         LIMIT $3`,
        [tenantId, input.role, limit],
      ),
      this.pool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM p1_notifications
         WHERE tenant_id = $1
           AND target_roles ? $2
           AND NOT (read_by ? $3)`,
        [tenantId, input.role, input.userId],
      ),
    ]);

    const notifications: UserNotification[] = rows.map((row) => {
      const record = mapRow(row);
      return {
        ...record,
        read: record.readBy.includes(input.userId),
      };
    });
    const unreadCount = Number(countRows[0]?.count ?? 0);
    return { notifications, unreadCount };
  }

  async markRead(id: string, userId: string): Promise<boolean> {
    if (!this.pool) {
      const existing = this.memory.get(id);
      if (!existing) return false;
      if (!existing.readBy.includes(userId)) {
        this.memory.set(id, { ...existing, readBy: [...existing.readBy, userId] });
      }
      return true;
    }

    await this.ensureTable();
    const result = await this.pool.query(
      `UPDATE p1_notifications
       SET read_by = CASE
         WHEN read_by ? $2 THEN read_by
         ELSE read_by || to_jsonb($2::text)
       END
       WHERE id = $1
       RETURNING id`,
      [id, userId],
    );
    return (result.rowCount ?? 0) > 0;
  }

  async markAllRead(userId: string, role: string, tenantId = 'ilk'): Promise<number> {
    if (!this.pool) {
      let updated = 0;
      for (const [id, record] of this.memory.entries()) {
        if (
          record.tenantId === tenantId &&
          record.targetRoles.includes(role) &&
          !record.readBy.includes(userId)
        ) {
          this.memory.set(id, { ...record, readBy: [...record.readBy, userId] });
          updated += 1;
        }
      }
      return updated;
    }

    await this.ensureTable();
    const result = await this.pool.query(
      `UPDATE p1_notifications
       SET read_by = read_by || to_jsonb($1::text)
       WHERE tenant_id = $2
         AND target_roles ? $3
         AND NOT (read_by ? $1)`,
      [userId, tenantId, role],
    );
    return result.rowCount ?? 0;
  }
}
