import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { DEFECT_SEVERITIES } from '../../../domain/asset/inspection-360.js';
import type { UseCases } from '../../../container.js';
import type {
  NotificationsStore,
  NotificationSeverity,
} from '../../../infrastructure/repositories/notifications-store.js';
import { authenticate } from '../plugins/auth.js';
import {
  AssetQuery,
  CreateAssetBody,
  ExportQuery,
  HistoryQuerySchema,
  IdParams,
  QrParams,
} from '../schemas.js';

const sendFile = (
  reply: {
    header: (k: string, v: string) => unknown;
    type: (t: string) => { send: (b: Buffer) => unknown };
  },
  file: { filename: string; contentType: string; body: Buffer },
) => {
  reply.header('content-disposition', `attachment; filename="${file.filename}"`);
  return reply.type(file.contentType).send(file.body);
};

export const assetRoutes =
  (useCases: UseCases, notificationsStore?: NotificationsStore) => async (app: FastifyInstance) => {
    app.addHook('preHandler', authenticate);

    const safeNotify = async (payload: {
      severity?: NotificationSeverity;
      title: string;
      message: string;
      actorName?: string | null;
      entityId?: string | null;
    }) => {
      if (!notificationsStore) return;
      try {
        await notificationsStore.createNotification({
          category: 'assets',
          severity: payload.severity ?? 'info',
          title: payload.title,
          message: payload.message,
          targetRoles: ['admin', 'bodega', 'campo'],
          actorName: payload.actorName ?? null,
          entityId: payload.entityId ?? null,
        });
      } catch (err) {
        app.log.warn({ err }, 'No se pudo emitir la notificación de activo');
      }
    };

    app.get('/assets', async (request) => {
      const { q, ...filter } = AssetQuery.parse(request.query);
      return useCases.listAssets.execute(request.actor, { ...filter, search: q });
    });

    app.get('/assets/export', async (request, reply) => {
      const { format, q, ...filter } = ExportQuery.parse(request.query);
      const file = await useCases.exportInventory.execute(request.actor, format, {
        ...filter,
        search: q,
      });
      return sendFile(reply, file);
    });

    app.post('/assets', async (request, reply) => {
      const asset = await useCases.createAsset.execute(
        request.actor,
        CreateAssetBody.parse(request.body),
      );
      await safeNotify({
        severity: 'success',
        title: '📦 Nuevo activo registrado',
        message: `${asset.code} · ${asset.name} registrado por ${request.user.name}.`,
        actorName: request.user.name,
        entityId: asset.id,
      });
      return reply.status(201).send(asset);
    });

    app.get('/assets/qr/:code', async (request) => {
      const { code } = QrParams.parse(request.params);
      return useCases.getAsset.byQr(request.actor, decodeURIComponent(code));
    });

    app.get('/assets/:id', async (request) => {
      const { id } = IdParams.parse(request.params);
      return useCases.getAsset.byId(request.actor, id);
    });

    app.get('/assets/:id/movements', async (request) => {
      const { id } = IdParams.parse(request.params);
      const query = HistoryQuerySchema.parse(request.query);
      return useCases.getAssetHistory.execute(request.actor, id, query);
    });

    app.get('/assets/:id/movements/export', async (request, reply) => {
      const { id } = IdParams.parse(request.params);
      const { format } = ExportQuery.pick({ format: true }).parse(request.query);
      const file = await useCases.exportAssetHistory.execute(request.actor, id, format);
      return sendFile(reply, file);
    });

    const DefectPinSchema = z.object({
      id: z.string().min(1).max(64),
      frameIndex: z.number().int().min(0).max(35),
      x: z.number().min(0).max(1),
      y: z.number().min(0).max(1),
      severity: z.enum(DEFECT_SEVERITIES),
      note: z.string().trim().min(1).max(240),
      createdByName: z.string().trim().min(1).max(120),
      createdAt: z.string().min(1).max(64),
    });

    const SaveInspection360Body = z.object({
      frames: z
        .array(
          z.object({
            objectKey: z.string().min(3).max(240),
            angleDeg: z.number().min(0).max(360),
          }),
        )
        .min(4)
        .max(36),
      pins: z.array(DefectPinSchema).max(100).optional(),
    });

    app.get('/assets/:id/inspection-360', async (request) => {
      const { id } = IdParams.parse(request.params);
      return { inspection: await useCases.getInspection360.execute(request.actor, id) };
    });

    app.put('/assets/:id/inspection-360', async (request) => {
      const { id } = IdParams.parse(request.params);
      const body = SaveInspection360Body.parse(request.body);
      const inspection = await useCases.saveInspection360.execute(request.actor, id, body);
      await safeNotify({
        severity: 'info',
        title: '📸 Inspección 360° registrada',
        message: `Captura 360° (${body.frames.length} ángulos) guardada por ${request.user.name}.`,
        actorName: request.user.name,
        entityId: id,
      });
      return { inspection };
    });

    app.patch('/assets/:id/inspection-360/pins', async (request) => {
      const { id } = IdParams.parse(request.params);
      const { pins } = z.object({ pins: z.array(DefectPinSchema).max(100) }).parse(request.body);
      const inspection = await useCases.updateInspection360Pins.execute(request.actor, id, pins);
      await safeNotify({
        severity: pins.length > 0 ? 'warning' : 'info',
        title: '📌 Defectos 360° actualizados',
        message: `${pins.length} marcador(es) de defecto registrados por ${request.user.name}.`,
        actorName: request.user.name,
        entityId: id,
      });
      return { inspection };
    });

    app.get('/assets/:id/model-3d', async (request) => {
      const { id } = IdParams.parse(request.params);
      return { model: await useCases.getModel3d.execute(request.actor, id) };
    });

    app.put('/assets/:id/model-3d', async (request) => {
      const { id } = IdParams.parse(request.params);
      const body = z.object({ objectKey: z.string().min(3).max(240) }).parse(request.body);
      const model = await useCases.saveModel3d.execute(request.actor, id, body);
      await safeNotify({
        severity: 'info',
        title: '🧊 Modelo 3D actualizado',
        message: `Modelo 3D cargado por ${request.user.name}.`,
        actorName: request.user.name,
        entityId: id,
      });
      return { model };
    });

    app.get('/assets/:id/media', async (request) => {
      const { id } = IdParams.parse(request.params);
      return { items: await useCases.listAssetMedia.execute(request.actor, id) };
    });

    app.post('/assets/:id/media', async (request, reply) => {
      const { id } = IdParams.parse(request.params);
      const body = z
        .object({
          objectKey: z.string().min(3).max(240),
          contentType: z.string().min(3).max(60),
          caption: z.string().trim().max(240).nullish(),
        })
        .parse(request.body);
      const item = await useCases.addAssetMedia.execute(request.actor, id, body);
      await safeNotify({
        severity: 'info',
        title: '🖼️ Nueva evidencia multimedia',
        message: body.caption
          ? `"${body.caption}" subida por ${request.user.name}.`
          : `Evidencia multimedia subida por ${request.user.name}.`,
        actorName: request.user.name,
        entityId: id,
      });
      return reply.status(201).send({ item });
    });

    app.delete('/assets/:id/media/:mediaId', async (request, reply) => {
      const { id, mediaId } = z
        .object({ id: z.string().uuid(), mediaId: z.string().uuid() })
        .parse(request.params);
      await useCases.deleteAssetMedia.execute(request.actor, id, mediaId);
      return reply.status(204).send();
    });
  };
