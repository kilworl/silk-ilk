import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { NotFoundError } from '../../../domain/shared/errors.js';
import type { NotificationsStore } from '../../../infrastructure/repositories/notifications-store.js';
import { authenticate } from '../plugins/auth.js';

const ListNotificationsQuery = z.object({
  tenantId: z.string().trim().min(1).max(60).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

const TenantQuery = z.object({
  tenantId: z.string().trim().min(1).max(60).optional(),
});

const IdParams = z.object({
  id: z.string().trim().min(1).max(128),
});

export const notificationsRoutes = (store: NotificationsStore) => async (app: FastifyInstance) => {
  app.get('/', { preHandler: authenticate }, async (request) => {
    const { tenantId = 'ilk', limit = 30 } = ListNotificationsQuery.parse(request.query);
    return store.listForUser({
      userId: request.user.sub,
      role: request.user.role,
      tenantId,
      limit,
    });
  });

  app.post('/read-all', { preHandler: authenticate }, async (request) => {
    const { tenantId = 'ilk' } = TenantQuery.parse(request.query);
    const updated = await store.markAllRead(request.user.sub, request.user.role, tenantId);
    return { ok: true, updated };
  });

  app.post('/:id/read', { preHandler: authenticate }, async (request) => {
    const { id } = IdParams.parse(request.params);
    const updated = await store.markRead(id, request.user.sub);
    if (!updated) {
      throw new NotFoundError('Notificación no encontrada.');
    }
    return { ok: true };
  });
};
