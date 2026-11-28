import type { FastifyInstance } from 'fastify';
import type { UseCases } from '../../../container.js';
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

export const assetRoutes = (useCases: UseCases) => async (app: FastifyInstance) => {
  app.addHook('preHandler', authenticate);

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
};
