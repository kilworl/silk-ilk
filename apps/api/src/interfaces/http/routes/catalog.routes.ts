import type { FastifyInstance } from 'fastify';
import type { UseCases } from '../../../container.js';
import { authenticate } from '../plugins/auth.js';
import { CreateProjectBody, UsersQuery } from '../schemas.js';

export const catalogRoutes = (useCases: UseCases) => async (app: FastifyInstance) => {
  app.addHook('preHandler', authenticate);

  app.get('/projects', async (request) => ({
    items: await useCases.listProjects.execute(request.actor),
  }));

  app.post('/projects', async (request, reply) => {
    const project = await useCases.createProject.execute(
      request.actor,
      CreateProjectBody.parse(request.body),
    );
    return reply.status(201).send(project);
  });

  app.get('/users', async (request) => {
    const { role } = UsersQuery.parse(request.query);
    return { items: await useCases.listUsers.execute(request.actor, role) };
  });

  app.get('/alerts', async (request) => useCases.getAlerts.execute(request.actor));
};
