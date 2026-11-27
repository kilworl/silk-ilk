import type { FastifyInstance } from 'fastify';
import type { UseCases } from '../../../container.js';
import { authenticate } from '../plugins/auth.js';
import { AssetQuery, CreateAssetBody, IdParams, QrParams } from '../schemas.js';

export const assetRoutes = (useCases: UseCases) => async (app: FastifyInstance) => {
  app.addHook('preHandler', authenticate);

  app.get('/assets', async (request) => {
    const { q, ...filter } = AssetQuery.parse(request.query);
    return useCases.listAssets.execute(request.actor, { ...filter, search: q });
  });

  app.post('/assets', async (request, reply) => {
    const asset = await useCases.createAsset.execute(
      request.actor,
      CreateAssetBody.parse(request.body),
    );
    return reply.status(201).send(asset);
  });

  // Resolución del contenido de un QR escaneado (código plano o silk://asset/...).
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
    return { items: await useCases.getAssetHistory.execute(request.actor, id) };
  });
};
