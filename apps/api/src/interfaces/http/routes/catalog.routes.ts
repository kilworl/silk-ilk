import type { FastifyInstance } from 'fastify';
import type { UseCases } from '../../../container.js';
import { authenticate } from '../plugins/auth.js';
import {
  AdminListQuery,
  CreateProjectBody,
  CreateUserBody,
  IdParams,
  UpdateProjectBody,
  UpdateUserBody,
  UsersQuery,
} from '../schemas.js';

export const catalogRoutes = (useCases: UseCases) => async (app: FastifyInstance) => {
  app.addHook('preHandler', authenticate);

  app.get('/projects', async (request) => {
    const { includeInactive } = AdminListQuery.parse(request.query);
    return { items: await useCases.listProjects.execute(request.actor, { includeInactive }) };
  });

  app.post('/projects', async (request, reply) => {
    const project = await useCases.createProject.execute(
      request.actor,
      CreateProjectBody.parse(request.body),
    );
    return reply.status(201).send(project);
  });

  app.patch('/projects/:id', async (request) => {
    const { id } = IdParams.parse(request.params);
    return useCases.updateProject.execute(request.actor, id, UpdateProjectBody.parse(request.body));
  });

  app.get('/users', async (request) => {
    const { role } = UsersQuery.parse(request.query);
    const { includeInactive } = AdminListQuery.parse(request.query);
    return {
      items: await useCases.listUsers.execute(request.actor, { roles: role, includeInactive }),
    };
  });

  app.post('/users', async (request, reply) => {
    const user = await useCases.createUser.execute(
      request.actor,
      CreateUserBody.parse(request.body),
    );
    return reply.status(201).send(user);
  });

  app.patch('/users/:id', async (request) => {
    const { id } = IdParams.parse(request.params);
    return useCases.updateUser.execute(request.actor, id, UpdateUserBody.parse(request.body));
  });

  app.get('/alerts', async (request) => useCases.getAlerts.execute(request.actor));
};
