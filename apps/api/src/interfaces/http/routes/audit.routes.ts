import type { FastifyInstance } from 'fastify';
import type { UseCases } from '../../../container.js';
import { authenticate } from '../plugins/auth.js';
import { AuditQuery } from '../schemas.js';

export const auditRoutes = (useCases: UseCases) => async (app: FastifyInstance) => {
  app.addHook('preHandler', authenticate);

  app.get('/audit-log', async (request) =>
    useCases.listAuditLog.execute(request.actor, AuditQuery.parse(request.query)),
  );
};
