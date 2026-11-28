import type { IncomingMessage, ServerResponse } from 'node:http';
import type { FastifyInstance } from 'fastify';
import { bootstrap } from './bootstrap.js';
import { loadEnv } from './infrastructure/config/env.js';

/**
 * Adaptador para funciones serverless (Vercel Functions, Node.js). La app se arma una vez
 * por instancia y se reutiliza entre invocaciones; el pool de Postgres es pequeño porque
 * la conexión pasa por el pooler de Neon (PgBouncer).
 */
let ready: Promise<FastifyInstance> | undefined;

const getApp = () => {
  ready ??= bootstrap(loadEnv(), { poolSize: 3 }).then(async ({ app }) => {
    await app.ready();
    return app;
  });
  return ready;
};

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const app = await getApp();
  app.server.emit('request', req, res);
}
