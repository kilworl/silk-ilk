import type { FastifyInstance } from 'fastify';
import type { UseCases } from '../../../container.js';
import type {
  NotificationsStore,
  NotificationSeverity,
} from '../../../infrastructure/repositories/notifications-store.js';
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

const MOVEMENT_META: Record<string, { title: string; severity: NotificationSeverity }> = {
  salida: { title: '🚚 Salida a obra', severity: 'info' },
  traslado: { title: '🔁 Traslado de activo', severity: 'info' },
  devolucion: { title: '✅ Devolución a bodega', severity: 'success' },
  envio_mantenimiento: { title: '🔧 Envío a mantenimiento', severity: 'warning' },
  retorno_mantenimiento: { title: '✅ Retorno de mantenimiento', severity: 'success' },
  prestamo: { title: '🤝 Préstamo registrado', severity: 'info' },
  reporte_dano: { title: '⚠️ Reporte de daño', severity: 'warning' },
  reporte_perdida: { title: '🚨 Reporte de pérdida', severity: 'danger' },
  recuperacion: { title: '🎉 Activo recuperado', severity: 'success' },
  baja: { title: '⛔ Baja definitiva', severity: 'danger' },
  inspeccion: { title: '🔎 Inspección registrada', severity: 'info' },
};

const describeMovement = (type: string): { title: string; severity: NotificationSeverity } =>
  MOVEMENT_META[type] ?? { title: `📋 Movimiento: ${type.replace(/_/g, ' ')}`, severity: 'info' };

export const movementRoutes =
  (useCases: UseCases, notificationsStore?: NotificationsStore) => async (app: FastifyInstance) => {
    app.addHook('preHandler', authenticate);

    const notifyMovement = async (
      actor: Parameters<UseCases['getAsset']['byId']>[0],
      actorName: string | null | undefined,
      params: {
        assetId: string;
        type: string;
        notes?: string | null;
        photoCount?: number;
        syncedOffline?: boolean;
      },
    ): Promise<void> => {
      if (!notificationsStore) return;
      try {
        let assetLabel = params.assetId;
        try {
          const detail = await useCases.getAsset.byId(actor, params.assetId);
          assetLabel = `${detail.asset.code} · ${detail.asset.name}`;
        } catch {
          // Si el usuario no tiene permiso de lectura del activo, usamos el ID.
        }
        const meta = describeMovement(params.type);
        const parts: string[] = [assetLabel];
        if (actorName) parts.push(`Por ${actorName}`);
        if (params.photoCount && params.photoCount > 0) {
          parts.push(`${params.photoCount} foto${params.photoCount === 1 ? '' : 's'}`);
        }
        if (params.notes?.trim()) {
          const snippet = params.notes.trim().slice(0, 120);
          parts.push(`"${snippet}"`);
        }
        if (params.syncedOffline) parts.push('(sincronizado desde app)');

        await notificationsStore.createNotification({
          category: 'movements',
          severity: meta.severity,
          title: meta.title,
          message: parts.join(' · '),
          targetRoles: ['admin', 'bodega', 'campo'],
          actorName: actorName ?? null,
          entityId: params.assetId,
        });
      } catch (err) {
        app.log.warn({ err }, 'No se pudo emitir la notificación de movimiento');
      }
    };

    /** Catálogo completo (sistema + personalizados, activos e inactivos). */
    app.get('/movement-types', async (request) => ({
      items: await useCases.listMovementTypes.execute(request.actor),
    }));

    app.post('/movement-types', async (request, reply) => {
      const type = await useCases.createMovementType.execute(
        request.actor,
        CreateMovementTypeBody.parse(request.body),
      );
      if (notificationsStore) {
        try {
          await notificationsStore.createNotification({
            category: 'movement-types',
            severity: 'info',
            title: '⚙️ Nuevo tipo de movimiento',
            message: `${type.name} (${type.code}) creado por ${request.user.name}.`,
            targetRoles: ['admin', 'bodega'],
            actorName: request.user.name,
            entityId: type.id,
          });
        } catch (err) {
          app.log.warn({ err }, 'No se pudo emitir la notificación de tipo de movimiento');
        }
      }
      return reply.status(201).send(type);
    });

    app.patch('/movement-types/:id', async (request) => {
      const { id } = TypeIdParams.parse(request.params);
      const updated = await useCases.updateMovementType.execute(
        request.actor,
        id,
        UpdateMovementTypeBody.parse(request.body),
      );
      if (notificationsStore) {
        try {
          await notificationsStore.createNotification({
            category: 'movement-types',
            severity: 'info',
            title: '⚙️ Tipo de movimiento actualizado',
            message: `${updated.name} (${updated.code}) actualizado por ${request.user.name}.`,
            targetRoles: ['admin', 'bodega'],
            actorName: request.user.name,
            entityId: updated.id,
          });
        } catch (err) {
          app.log.warn({ err }, 'No se pudo emitir la notificación de tipo de movimiento');
        }
      }
      return updated;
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
      const body = MovementBody.parse(request.body);
      const result = await useCases.registerMovement.execute(request.actor, body);
      if (!result.duplicate) {
        await notifyMovement(request.actor, request.user.name, {
          assetId: result.movement.assetId,
          type: result.movement.type,
          notes: result.movement.notes,
          photoCount: result.movement.photos.length,
        });
      }
      return reply.status(result.duplicate ? 200 : 201).send(result);
    });

    /** Sincronización por lotes de la cola offline del celular. */
    app.post('/movements/sync', async (request) => {
      const { movements } = SyncBody.parse(request.body);
      const results = await useCases.syncMovements.execute(request.actor, movements);
      const byClientId = new Map(movements.map((m) => [m.clientId, m]));
      for (const item of results) {
        if (item.status === 'applied') {
          const source = byClientId.get(item.clientId);
          if (source) {
            await notifyMovement(request.actor, request.user.name, {
              assetId: source.assetId,
              type: source.type,
              notes: source.notes,
              photoCount: source.photoKeys?.length ?? 0,
              syncedOffline: true,
            });
          }
        }
      }
      return { results };
    });
  };
