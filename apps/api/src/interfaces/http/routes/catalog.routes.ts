import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { UseCases } from '../../../container.js';
import { PERMISSION_CATALOG, ROLE_PERMISSIONS } from '../../../domain/user/permissions.js';
import type {
  NotificationsStore,
  NotificationSeverity,
} from '../../../infrastructure/repositories/notifications-store.js';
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

export const catalogRoutes =
  (useCases: UseCases, notificationsStore?: NotificationsStore) => async (app: FastifyInstance) => {
    app.addHook('preHandler', authenticate);

    const safeNotify = async (payload: {
      category: string;
      severity?: NotificationSeverity;
      title: string;
      message: string;
      targetRoles?: string[];
      actorName?: string | null;
      entityId?: string | null;
    }) => {
      if (!notificationsStore) return;
      try {
        await notificationsStore.createNotification({
          category: payload.category,
          severity: payload.severity ?? 'info',
          title: payload.title,
          message: payload.message,
          targetRoles: payload.targetRoles ?? ['admin', 'bodega', 'campo'],
          actorName: payload.actorName ?? null,
          entityId: payload.entityId ?? null,
        });
      } catch (err) {
        app.log.warn({ err }, 'No se pudo emitir la notificación de catálogo');
      }
    };

    app.get('/projects', async (request) => {
      const { includeInactive } = AdminListQuery.parse(request.query);
      return { items: await useCases.listProjects.execute(request.actor, { includeInactive }) };
    });

    app.post('/projects', async (request, reply) => {
      const project = await useCases.createProject.execute(
        request.actor,
        CreateProjectBody.parse(request.body),
      );
      await safeNotify({
        category: 'projects',
        severity: 'success',
        title: '🏗️ Nuevo proyecto creado',
        message: `${project.name} creado por ${request.user.name}.`,
        actorName: request.user.name,
        entityId: project.id,
      });
      return reply.status(201).send(project);
    });

    app.patch('/projects/:id', async (request) => {
      const { id } = IdParams.parse(request.params);
      const project = await useCases.updateProject.execute(
        request.actor,
        id,
        UpdateProjectBody.parse(request.body),
      );
      await safeNotify({
        category: 'projects',
        severity: 'info',
        title: '🏗️ Proyecto actualizado',
        message: `${project.name} actualizado por ${request.user.name}.`,
        actorName: request.user.name,
        entityId: project.id,
      });
      return project;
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
      await safeNotify({
        category: 'users',
        severity: 'info',
        title: '👤 Nuevo usuario creado',
        message: `${user.name} (${user.role}) creado por ${request.user.name}.`,
        targetRoles: ['admin'],
        actorName: request.user.name,
        entityId: user.id,
      });
      return reply.status(201).send(user);
    });

    app.patch('/users/:id', async (request) => {
      const { id } = IdParams.parse(request.params);
      const user = await useCases.updateUser.execute(
        request.actor,
        id,
        UpdateUserBody.parse(request.body),
      );
      await safeNotify({
        category: 'users',
        severity: 'info',
        title: '👤 Usuario actualizado',
        message: `${user.name} (${user.role}) actualizado por ${request.user.name}.`,
        targetRoles: ['admin'],
        actorName: request.user.name,
        entityId: user.id,
      });
      return user;
    });

    /** Catálogo de permisos agrupado por módulo y la plantilla de cada rol. */
    app.get('/permissions', async () => ({
      permissions: PERMISSION_CATALOG,
      roles: ROLE_PERMISSIONS,
    }));

    app.put('/users/:id/permissions', async (request) => {
      const { id } = IdParams.parse(request.params);
      const { permissions } = z
        .object({ permissions: z.array(z.string().min(1).max(60)).max(100).nullable() })
        .parse(request.body);
      return useCases.setUserPermissions.execute(request.actor, id, permissions);
    });

    app.get('/users/:id/projects', async (request) => {
      const { id } = IdParams.parse(request.params);
      return { projectIds: await useCases.manageUserProjects.get(request.actor, id) };
    });

    const SetUserProjectsBody = z.object({
      projectIds: z.array(z.string().uuid()),
    });

    app.put('/users/:id/projects', async (request) => {
      const { id } = IdParams.parse(request.params);
      const { projectIds } = SetUserProjectsBody.parse(request.body);
      return {
        projectIds: await useCases.manageUserProjects.set(request.actor, id, projectIds),
      };
    });

    app.get('/alerts', async (request) => useCases.getAlerts.execute(request.actor));

    const UpdateAlertSettingsBody = z.object({
      prolongedUseDays: z.coerce.number().int().min(1).max(365),
      maintenanceDays: z.coerce.number().int().min(1).max(365),
    });

    app.patch('/alerts/settings', async (request) => {
      const settings = await useCases.updateAlertThresholds.execute(
        request.actor,
        UpdateAlertSettingsBody.parse(request.body),
      );
      await safeNotify({
        category: 'alerts',
        severity: 'info',
        title: '⚙️ Umbrales de alertas actualizados',
        message: `Configuración de alertas actualizada por ${request.user.name}.`,
        targetRoles: ['admin', 'bodega'],
        actorName: request.user.name,
      });
      return settings;
    });
  };
