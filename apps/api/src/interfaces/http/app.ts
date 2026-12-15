import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import type { ObjectStorage } from '../../application/ports/services.js';
import type { UseCases } from '../../container.js';
import { LiveTrackingStore } from '../../infrastructure/repositories/live-tracking-store.js';
import { NotificationsStore } from '../../infrastructure/repositories/notifications-store.js';
import { Phase1OperationsStore } from '../../infrastructure/repositories/phase1-operations-store.js';
import { registerAuth } from './plugins/auth.js';
import { registerErrorHandler } from './plugins/error-handler.js';
import { assetRoutes } from './routes/assets.routes.js';
import { auditRoutes } from './routes/audit.routes.js';
import { authRoutes } from './routes/auth.routes.js';
import { catalogRoutes } from './routes/catalog.routes.js';
import { dashboardRoutes } from './routes/dashboard.routes.js';
import { importRoutes } from './routes/import.routes.js';
import { movementRoutes } from './routes/movements.routes.js';
import { notificationsRoutes } from './routes/notifications.routes.js';
import { phase1Routes } from './routes/phase1.routes.js';
import { trackingRoutes } from './routes/tracking.routes.js';
import { localObjectRoutes, presignRoutes } from './routes/uploads.routes.js';

export interface HttpOptions {
  jwtSecret: string;
  jwtExpiresIn: string;
  corsOrigin: string;
  logger?: FastifyServerOptions['logger'];
  storage?: ObjectStorage;
  localUploads?: boolean;
  trackingStore?: LiveTrackingStore;
  phase1Store?: Phase1OperationsStore;
  notificationsStore?: NotificationsStore;
}

/**
 * Construye la app HTTP. Recibe una fábrica de casos de uso para que el emisor
 * de tokens (que depende de @fastify/jwt) se pueda inyectar sin acoplar capas.
 */
export const buildApp = async (
  makeUseCases: (signToken: FastifyInstance['jwt']['sign']) => UseCases,
  options: HttpOptions,
): Promise<FastifyInstance> => {
  const app = Fastify({ logger: options.logger ?? false });

  await app.register(cors, {
    origin: options.corsOrigin.split(',').map((o) => o.trim()),
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['content-type', 'authorization'],
  });
  await app.register(jwt, { secret: options.jwtSecret, sign: { expiresIn: options.jwtExpiresIn } });
  registerErrorHandler(app);

  const useCases = makeUseCases(app.jwt.sign.bind(app.jwt));
  registerAuth(app, useCases.actors);
  const trackingStore = options.trackingStore ?? new LiveTrackingStore();
  const phase1Store = options.phase1Store ?? new Phase1OperationsStore();
  const notificationsStore = options.notificationsStore ?? new NotificationsStore();

  app.get('/health', async () => ({ status: 'ok' }));

  await app.register(
    async (api) => {
      await api.register(authRoutes(useCases));
      await api.register(assetRoutes(useCases, notificationsStore));
      await api.register(importRoutes(useCases, notificationsStore));
      await api.register(auditRoutes(useCases));
      await api.register(movementRoutes(useCases, notificationsStore));
      await api.register(catalogRoutes(useCases, notificationsStore));
      await api.register(dashboardRoutes(useCases));
      await api.register(presignRoutes(useCases));
      await api.register(trackingRoutes(trackingStore, notificationsStore), {
        prefix: '/tracking',
      });
      await api.register(phase1Routes(phase1Store, notificationsStore), { prefix: '/phase1' });
      await api.register(notificationsRoutes(notificationsStore), { prefix: '/notifications' });
    },
    { prefix: '/api/v1' },
  );

  if (options.localUploads && options.storage) {
    await app.register(
      localObjectRoutes({ storage: options.storage, signingSecret: options.jwtSecret }),
      {
        prefix: '/api/v1',
      },
    );
  }

  return app;
};
