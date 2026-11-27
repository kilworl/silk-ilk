import type { FastifyInstance } from 'fastify';
import type { UseCases } from '../../../container.js';
import { authenticate } from '../plugins/auth.js';
import { MovementBody, SyncBody } from '../schemas.js';

export const movementRoutes = (useCases: UseCases) => async (app: FastifyInstance) => {
  app.addHook('preHandler', authenticate);

  app.post('/movements', async (request, reply) => {
    const result = await useCases.registerMovement.execute(
      request.actor,
      MovementBody.parse(request.body),
    );
    return reply.status(result.duplicate ? 200 : 201).send(result);
  });

  /** Sincronización por lotes de la cola offline del celular. */
  app.post('/movements/sync', async (request) => {
    const { movements } = SyncBody.parse(request.body);
    return { results: await useCases.syncMovements.execute(request.actor, movements) };
  });
};
