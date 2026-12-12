import { effectivePermissions } from '../../domain/user/permissions.js';
import type { UserRepository } from '../ports/repositories.js';
import type { Actor } from '../ports/services.js';

/**
 * Resuelve el usuario de cada petición con sus permisos efectivos.
 * La caché es corta para que un cambio de permisos o una desactivación
 * se apliquen en segundos sin obligar a cerrar sesión.
 */
export class ActorDirectory {
  private readonly cache = new Map<string, { actor: Actor | null; expiresAt: number }>();

  constructor(
    private readonly users: UserRepository,
    private readonly ttlMs = 10_000,
  ) {}

  async resolve(id: string): Promise<Actor | null> {
    const hit = this.cache.get(id);
    if (hit && hit.expiresAt > Date.now()) return hit.actor;
    const user = await this.users.findById(id);
    const actor =
      user && user.active
        ? {
            id: user.id,
            role: user.role,
            permissions: effectivePermissions(user.role, user.permissions),
          }
        : null;
    this.cache.set(id, { actor, expiresAt: Date.now() + this.ttlMs });
    return actor;
  }

  invalidate(id: string): void {
    this.cache.delete(id);
  }
}
