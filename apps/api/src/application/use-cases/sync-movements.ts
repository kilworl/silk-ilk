import { DomainError } from '../../domain/shared/errors.js';
import type { Actor } from '../ports/services.js';
import type { RegisterMovementInput, RegisterMovementUseCase } from './register-movement.js';

export type SyncItemResult =
  | { clientId: string; status: 'applied' | 'duplicate'; movementId: string }
  | { clientId: string; status: 'rejected'; code: string; message: string };

/**
 * Procesa en orden la cola offline de un dispositivo. Cada elemento se resuelve
 * de forma independiente: un rechazo no bloquea el resto de la cola.
 */
export class SyncMovementsUseCase {
  constructor(private readonly register: RegisterMovementUseCase) {}

  async execute(actor: Actor, items: RegisterMovementInput[]): Promise<SyncItemResult[]> {
    const ordered = [...items].sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
    const results: SyncItemResult[] = [];
    for (const item of ordered) {
      try {
        const { movement, duplicate } = await this.register.execute(actor, item);
        results.push({
          clientId: item.clientId,
          status: duplicate ? 'duplicate' : 'applied',
          movementId: movement.id,
        });
      } catch (error) {
        if (!(error instanceof DomainError)) throw error;
        results.push({
          clientId: item.clientId,
          status: 'rejected',
          code: error.code,
          message: error.message,
        });
      }
    }
    return results;
  }
}
