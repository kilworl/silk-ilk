import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { NotFoundError } from '../../../domain/shared/errors.js';
import type { LiveTrackingStore } from '../../../infrastructure/repositories/live-tracking-store.js';
import type { NotificationsStore } from '../../../infrastructure/repositories/notifications-store.js';
import { hasPermission } from '../../../application/use-cases/authorize.js';
import { authenticate, requirePermission } from '../plugins/auth.js';

const CreateDispatchBody = z.object({
  projectName: z.string().trim().min(1).max(200),
  driverName: z.string().trim().min(1).max(160),
  driverUserId: z.string().trim().min(1).max(64).optional(),
  driverType: z.string().trim().min(1).max(60).optional(),
  vehicle: z.string().trim().min(1).max(120).optional(),
  purpose: z
    .enum(['traslado', 'mantenimiento', 'compra', 'entrega', 'salida', 'devolucion'])
    .transform((v) => (v === 'salida' ? 'entrega' : v === 'devolucion' ? 'traslado' : v))
    .optional(),
  cargoType: z.enum(['andamio', 'herramienta', 'equipo', 'material']).optional(),
  pickupLocation: z.string().trim().min(1).max(200).optional(),
  initialStatus: z.enum(['pendiente_checkin', 'en_camino']).optional(),
  itemsSummary: z.string().trim().min(1).max(2000),
  slaMinutes: z.number().int().min(1).max(10080).optional(),
});

const PublicTokenParams = z.object({
  token: z.string().trim().min(1).max(128),
});

const PingBody = z.object({
  lat: z.number().finite().min(-90).max(90).optional(),
  lng: z.number().finite().min(-180).max(180).optional(),
  accuracy: z.number().finite().min(0).max(100000).optional(),
  speedKmh: z.number().finite().min(0).max(500).optional(),
  status: z.string().trim().min(1).max(60).optional(),
  note: z.string().trim().max(500).optional(),
  signatureDataUrl: z.string().trim().max(500000).optional(),
  deliveryMediaUrl: z.string().trim().max(2000000).optional(),
});

const CheckInBody = z.object({
  lat: z.number().finite().min(-90).max(90).optional(),
  lng: z.number().finite().min(-180).max(180).optional(),
  pickupLocation: z.string().trim().min(1).max(200).optional(),
  cargoType: z.enum(['andamio', 'herramienta', 'equipo', 'material']).optional(),
  checkinMediaUrl: z.string().trim().max(2000000).optional(),
  driverName: z.string().trim().min(1).max(160).optional(),
});

export const trackingRoutes =
  (store: LiveTrackingStore, notificationsStore?: NotificationsStore) =>
  async (app: FastifyInstance) => {
    app.get('/dispatches', { preHandler: authenticate }, async (request) => ({
      // Quien monitorea ve todos; los demás solo los despachos asignados a su usuario.
      dispatches: await store.listDispatches(
        hasPermission(request.actor, 'dispatch:monitor') ? {} : { driverUserId: request.actor.id },
      ),
    }));

    app.post(
      '/dispatches',
      { preHandler: [authenticate, requirePermission('dispatch:create')] },
      async (request, reply) => {
        const body = CreateDispatchBody.parse(request.body);
        const trackingToken = crypto.randomBytes(16).toString('hex');
        const dispatch = await store.createDispatch({
          ...body,
          driverUserId: body.driverUserId ?? request.actor.id,
          trackingToken,
        });

        if (notificationsStore) {
          await notificationsStore.createNotification({
            tenantId: dispatch.tenantId,
            category: 'tracking',
            severity: 'info',
            title: `🚚 Nuevo despacho (${dispatch.purpose})`,
            message: `${dispatch.code} · ${dispatch.driverName} (${dispatch.vehicle}) rumbo a ${dispatch.projectName}: ${dispatch.itemsSummary}`,
            targetRoles: ['admin', 'bodega', 'campo'],
            actorName: request.user.name,
            entityId: dispatch.id,
          });
        }

        return reply.status(201).send({ dispatch });
      },
    );

    app.get('/public/:token', async (request) => {
      const { token } = PublicTokenParams.parse(request.params);
      const dispatch = await store.getByToken(token);
      if (!dispatch) {
        throw new NotFoundError('Despacho no encontrado.');
      }
      return { dispatch };
    });

    app.post('/public/:token/checkin', async (request) => {
      const { token } = PublicTokenParams.parse(request.params);
      const body = CheckInBody.parse(request.body ?? {});
      const dispatch = await store.checkInDispatch(token, body);
      if (!dispatch) {
        throw new NotFoundError('Despacho no encontrado.');
      }

      if (notificationsStore) {
        await notificationsStore.createNotification({
          tenantId: dispatch.tenantId,
          category: 'tracking',
          severity: 'info',
          title: `📍 Check-in de carga (${dispatch.cargoType})`,
          message: `${dispatch.driverName} registró salida desde ${dispatch.pickupLocation} hacia ${dispatch.projectName}.`,
          targetRoles: ['admin', 'bodega', 'campo'],
          actorName: dispatch.driverName,
          entityId: dispatch.id,
        });
      }

      return { dispatch };
    });

    app.post('/public/:token/ping', async (request) => {
      const { token } = PublicTokenParams.parse(request.params);
      const body = PingBody.parse(request.body ?? {});
      const dispatch = await store.recordPing(token, body);
      if (!dispatch) {
        throw new NotFoundError('Despacho no encontrado.');
      }

      if (notificationsStore) {
        if (body.status === 'llegando') {
          await notificationsStore.createNotification({
            tenantId: dispatch.tenantId,
            category: 'tracking',
            severity: 'warning',
            title: '📍 Conductor llegando al frente',
            message: `${dispatch.code} · ${dispatch.driverName} está llegando a ${dispatch.projectName}.`,
            targetRoles: ['admin', 'bodega', 'campo'],
            actorName: dispatch.driverName,
            entityId: dispatch.id,
          });
        } else if (body.status === 'entregado') {
          await notificationsStore.createNotification({
            tenantId: dispatch.tenantId,
            category: 'tracking',
            severity: 'success',
            title: '✅ Entrega recibida y firmada',
            message: `${dispatch.code} · Entrega completada en ${dispatch.projectName} por ${dispatch.driverName}. Duración: ${dispatch.durationMinutes ?? 0} min · Distancia: ${dispatch.distanceKm} km.`,
            targetRoles: ['admin', 'bodega', 'campo', 'cliente'],
            actorName: dispatch.driverName,
            entityId: dispatch.id,
          });
        }
      }

      return { dispatch };
    });
  };
