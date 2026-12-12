import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Actor, AuthTokenPayload } from '../../../application/ports/services.js';
import type { ActorDirectory } from '../../../application/services/actor-directory.js';
import { authorize } from '../../../application/use-cases/authorize.js';
import { UnauthorizedError } from '../../../domain/shared/errors.js';
import type { Permission } from '../../../domain/user/permissions.js';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AuthTokenPayload;
    user: AuthTokenPayload;
  }
}

declare module 'fastify' {
  interface FastifyRequest {
    actor: Actor;
  }
  interface FastifyInstance {
    actors: ActorDirectory | null;
  }
}

/**
 * Hook que exige un JWT válido y expone `request.actor` con sus permisos actuales.
 * Los permisos se leen de la base (con caché corta), no del token, para que un cambio
 * del admin o una desactivación se apliquen sin volver a iniciar sesión.
 */
export const authenticate = async (request: FastifyRequest): Promise<void> => {
  let payload: AuthTokenPayload;
  try {
    payload = await request.jwtVerify<AuthTokenPayload>();
  } catch {
    throw new UnauthorizedError('Sesión inválida o expirada.');
  }
  const directory = request.server.actors;
  if (!directory) {
    request.actor = { id: payload.sub, role: payload.role };
    return;
  }
  const actor = await directory.resolve(payload.sub);
  if (!actor) throw new UnauthorizedError('Tu cuenta está desactivada o ya no existe.');
  request.actor = actor;
};

/** preHandler que exige un permiso concreto (después de `authenticate`). */
export const requirePermission =
  (permission: Permission) =>
  async (request: FastifyRequest): Promise<void> => {
    authorize(request.actor, permission);
  };

export const registerAuth = (app: FastifyInstance, actors: ActorDirectory | null = null): void => {
  app.decorateRequest('actor', null as unknown as Actor);
  app.decorate('actors', actors);
};
