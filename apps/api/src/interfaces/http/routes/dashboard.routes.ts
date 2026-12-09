import type { FastifyInstance } from 'fastify';
import type { UseCases } from '../../../container.js';
import { authenticate } from '../plugins/auth.js';

export const dashboardRoutes = (useCases: UseCases) => async (app: FastifyInstance) => {
  app.addHook('preHandler', authenticate);

  /** Indicadores del tablero general (total, movimientos de hoy, serie mensual, proyectos). */
  app.get('/dashboard', async (request) => useCases.getDashboard.execute(request.actor));
};
