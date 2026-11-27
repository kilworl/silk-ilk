import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Actor, AuthTokenPayload } from '../../../application/ports/services.js';
import { UnauthorizedError } from '../../../domain/shared/errors.js';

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
}

/** Hook que exige un JWT válido y expone `request.actor` a las rutas protegidas. */
export const authenticate = async (request: FastifyRequest): Promise<void> => {
  try {
    const payload = await request.jwtVerify<AuthTokenPayload>();
    request.actor = { id: payload.sub, role: payload.role };
  } catch {
    throw new UnauthorizedError('Sesión inválida o expirada.');
  }
};

export const registerAuth = (app: FastifyInstance): void => {
  app.decorateRequest('actor', null as unknown as Actor);
};
