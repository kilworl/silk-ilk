import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { NotFoundError } from '../../../domain/shared/errors.js';
import type { LiveTrackingStore } from '../../../infrastructure/repositories/live-tracking-store.js';
import { authenticate } from '../plugins/auth.js';

const CreateDispatchBody = z.object({
  projectName: z.string().trim().min(1).max(200),
  driverName: z.string().trim().min(1).max(160),
  driverType: z.string().trim().min(1).max(60).optional(),
  vehicle: z.string().trim().min(1).max(120).optional(),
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
});

export const trackingRoutes = (store: LiveTrackingStore) => async (app: FastifyInstance) => {
  app.get('/dispatches', { preHandler: authenticate }, async () => ({
    dispatches: await store.listDispatches(),
  }));

  app.post('/dispatches', { preHandler: authenticate }, async (request, reply) => {
    const body = CreateDispatchBody.parse(request.body);
    const trackingToken = crypto.randomBytes(16).toString('hex');
    const dispatch = await store.createDispatch({ ...body, trackingToken });
    return reply.status(201).send({ dispatch });
  });

  app.get('/public/:token', async (request) => {
    const { token } = PublicTokenParams.parse(request.params);
    const dispatch = await store.getByToken(token);
    if (!dispatch) {
      throw new NotFoundError('Despacho no encontrado.');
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
    return { dispatch };
  });
};
