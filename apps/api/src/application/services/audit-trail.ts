import {
  snapshot,
  type AuditAction,
  type AuditEntityType,
  type AuditEntry,
} from '../../domain/audit/audit-entry.js';
import type { AuditLogRepository } from '../ports/repositories.js';
import type { Actor, Clock, IdGenerator } from '../ports/services.js';

export interface AuditEvent {
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: string;
  before?: object | null;
  after?: object | null;
}

/**
 * Servicio de aplicación que los casos de uso de escritura invocan después de
 * persistir un cambio. Quita secretos y serializa el antes/después.
 */
export class AuditTrail {
  constructor(
    private readonly log: AuditLogRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  record(actor: Actor, event: AuditEvent): Promise<void> {
    return this.recordMany(actor, [event]);
  }

  async recordMany(actor: Actor, events: AuditEvent[]): Promise<void> {
    if (!events.length) return;
    const occurredAt = this.clock.now();
    const entries: AuditEntry[] = events.map((e) => ({
      id: this.ids.next(),
      actorId: actor.id,
      actorRole: actor.role,
      action: e.action,
      entityType: e.entityType,
      entityId: e.entityId,
      before: snapshot(e.before),
      after: snapshot(e.after),
      occurredAt,
    }));
    await this.log.append(entries);
  }
}
