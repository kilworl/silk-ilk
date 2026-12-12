import type { FastifyInstance } from 'fastify';
import type { UseCases } from '../../../container.js';
import { authenticate } from '../plugins/auth.js';
import { LoginBody } from '../schemas.js';

export const authRoutes = (useCases: UseCases) => async (app: FastifyInstance) => {
  app.post('/auth/login', async (request) => useCases.login.execute(LoginBody.parse(request.body)));

  app.get('/auth/me', { preHandler: authenticate }, async (request) => ({
    user: request.user,
    permissions: request.actor.permissions ?? [],
  }));
};
