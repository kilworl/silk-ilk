import type { FastifyInstance } from 'fastify';
import type { UseCases } from '../../../container.js';
import { ValidationError } from '../../../domain/shared/errors.js';
import type { NotificationsStore } from '../../../infrastructure/repositories/notifications-store.js';
import { authenticate } from '../plugins/auth.js';
import { ImportQuery } from '../schemas.js';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/** Cabe holgado en el límite de cuerpo de las funciones serverless (4.5 MB en Vercel). */
export const MAX_IMPORT_BYTES = 4 * 1024 * 1024;

/**
 * Carga masiva: el panel envía el .xlsx como cuerpo binario (sin multipart),
 * lo que evita dependencias extra y funciona igual en servidor y en serverless.
 */
export const importRoutes =
  (useCases: UseCases, notificationsStore?: NotificationsStore) => async (app: FastifyInstance) => {
    app.addHook('preHandler', authenticate);
    app.addContentTypeParser(
      [XLSX, 'application/octet-stream'],
      { parseAs: 'buffer', bodyLimit: MAX_IMPORT_BYTES },
      (_request, body, done) => done(null, body),
    );

    app.get('/assets/import/template', async (request, reply) => {
      const file = await useCases.getImportTemplate.execute(request.actor);
      reply.header('content-disposition', `attachment; filename="${file.filename}"`);
      return reply.type(file.contentType).send(file.body);
    });

    app.post('/assets/import', { bodyLimit: MAX_IMPORT_BYTES }, async (request, reply) => {
      const { dryRun } = ImportQuery.parse(request.query);
      if (!Buffer.isBuffer(request.body) || request.body.length === 0) {
        throw new ValidationError(`Envía el archivo .xlsx en el cuerpo (Content-Type: ${XLSX}).`);
      }
      const report = await useCases.importInventory.execute(request.actor, request.body, {
        dryRun,
      });
      const status = report.errors.length ? 422 : dryRun ? 200 : 201;
      if (!dryRun && report.errors.length === 0 && notificationsStore) {
        try {
          await notificationsStore.createNotification({
            category: 'assets',
            severity: 'success',
            title: '📥 Importación masiva completada',
            message: `${report.created} activo(s) importados por ${request.user.name}.`,
            targetRoles: ['admin', 'bodega'],
            actorName: request.user.name,
          });
        } catch (err) {
          app.log.warn({ err }, 'No se pudo emitir la notificación de importación');
        }
      }
      return reply.status(status).send(report);
    });
  };
