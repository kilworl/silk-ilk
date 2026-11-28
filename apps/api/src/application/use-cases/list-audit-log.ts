import { diffSnapshots, type AuditEntry } from '../../domain/audit/audit-entry.js';
import type {
  AuditFilter,
  AuditLogRepository,
  Page,
  UserRepository,
} from '../ports/repositories.js';
import type { Actor } from '../ports/services.js';
import { authorize } from './authorize.js';

export interface AuditEntryView extends AuditEntry {
  actorName: string;
  changedFields: string[];
}

/** Consulta de la bitácora (solo admin), con nombre del autor y campos modificados. */
export class ListAuditLogUseCase {
  constructor(
    private readonly log: AuditLogRepository,
    private readonly users: UserRepository,
  ) {}

  async execute(actor: Actor, filter: AuditFilter = {}): Promise<Page<AuditEntryView>> {
    authorize(actor, 'audit:read');
    const page = await this.log.list({ ...filter, limit: filter.limit ?? 50 });
    const names = new Map(
      (await this.users.list({ includeInactive: true })).map((u) => [u.id, u.name]),
    );
    return {
      total: page.total,
      items: page.items.map((entry) => ({
        ...entry,
        actorName: names.get(entry.actorId) ?? entry.actorId,
        changedFields: diffSnapshots(entry.before, entry.after),
      })),
    };
  }
}
