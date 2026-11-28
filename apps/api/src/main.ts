import { bootstrap } from './bootstrap.js';
import { loadEnv } from './infrastructure/config/env.js';

const env = loadEnv();
const { app, close } = await bootstrap(env, {
  logger: env.NODE_ENV === 'development' ? { transport: { target: 'pino-pretty' } } : true,
});

const shutdown = async () => {
  await close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await app.listen({ port: env.PORT, host: env.HOST });
