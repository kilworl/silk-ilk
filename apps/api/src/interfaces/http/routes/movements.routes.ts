import type { FastifyInstance } from 'fastify';
import type { UseCases } from '../../../container.js';
import { authenticate } from '../plugins/auth.js';
import {
  CreateMovementTypeBody,
  MovementBody,
  MovementsExportQuery,
  MovementsQuery,
  SyncBody,
  TypeIdParams,
  UpdateMovementTypeBody,
} from '../schemas.js';

export const movementRoutes = (useCases: UseCases) => async (app: FastifyInstance) => {
  app.addHook('preHandler', authenticate);

  /** Catálogo completo (sistema + personalizados, activos e inactivos). */
  app.get('/movement-types', async (request) => ({
    items: await useCases.listMovementTypes.execute(request.actor),
  }));

  app.post('/movement-types', async (request, reply) => {
    const type = await useCases.createMovementType.execute(
      request.actor,
      CreateMovementTypeBody.parse(request.body),
    );
    return reply.status(201).send(type);
  });

  app.patch('/movement-types/:id', async (request) => {
    const { id } = TypeIdParams.parse(request.params);
    return useCases.updateMovementType.execute(
      request.actor,
      id,
      UpdateMovementTypeBody.parse(request.body),
    );
  });

  /** Historial global con filtros (tipo, activo, proyecto y rango de fechas). */
  app.get('/movements', async (request) =>
    useCases.listMovements.execute(request.actor, MovementsQuery.parse(request.query)),
  );

  app.get('/movements/export', async (request, reply) => {
    const { format, ...filter } = MovementsExportQuery.parse(request.query);
    const file = await useCases.exportMovements.execute(request.actor, format, filter);
    reply.header('content-disposition', `attachment; filename="${file.filename}"`);
    return reply.type(file.contentType).send(file.body);
  });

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
