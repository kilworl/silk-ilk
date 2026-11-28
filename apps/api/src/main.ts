import { createUseCases } from './container.js';
import { loadEnv } from './infrastructure/config/env.js';
import { createDatabase } from './infrastructure/db/client.js';
import { ExcelJsSpreadsheetGateway } from './infrastructure/reports/exceljs-spreadsheet-gateway.js';
import { ExcelJsPdfKitRenderer } from './infrastructure/reports/exceljs-pdfkit-renderer.js';
import { DrizzleAuditLogRepository } from './infrastructure/repositories/drizzle-audit-log-repository.js';
import { DrizzleAssetRepository } from './infrastructure/repositories/drizzle-asset-repository.js';
import { DrizzleMovementRepository } from './infrastructure/repositories/drizzle-movement-repository.js';
import { DrizzleProjectRepository } from './infrastructure/repositories/drizzle-project-repository.js';
import { DrizzleUserRepository } from './infrastructure/repositories/drizzle-user-repository.js';
import { BcryptPasswordHasher } from './infrastructure/security/bcrypt-password-hasher.js';
import { SystemClock, UuidGenerator } from './infrastructure/security/system.js';
import { createObjectStorage } from './infrastructure/storage/create-storage.js';
import { SharpImageProcessor } from './infrastructure/storage/sharp-image-processor.js';
import { buildApp } from './interfaces/http/app.js';

const env = loadEnv();
const { db, pool } = createDatabase(env.DATABASE_URL);
const storage = createObjectStorage(env);

const app = await buildApp(
  (sign) =>
    createUseCases({
      assets: new DrizzleAssetRepository(db),
      movements: new DrizzleMovementRepository(db),
      projects: new DrizzleProjectRepository(db),
      users: new DrizzleUserRepository(db),
      hasher: new BcryptPasswordHasher(),
      tokens: { issue: async (payload) => sign(payload) },
      ids: new UuidGenerator(),
      clock: new SystemClock(),
      alertThresholds: {
        prolongedUseDays: env.ALERT_PROLONGED_USE_DAYS,
        maintenanceDays: env.ALERT_MAINTENANCE_DAYS,
      },
      storage,
      images: new SharpImageProcessor(),
      renderer: new ExcelJsPdfKitRenderer(),
      spreadsheet: new ExcelJsSpreadsheetGateway(),
      auditLog: new DrizzleAuditLogRepository(db),
    }),
  {
    jwtSecret: env.JWT_SECRET,
    jwtExpiresIn: env.JWT_EXPIRES_IN,
    corsOrigin: env.CORS_ORIGIN,
    logger: env.NODE_ENV === 'development' ? { transport: { target: 'pino-pretty' } } : true,
    storage,
    localUploads: env.STORAGE_DRIVER === 'local',
  },
);

const shutdown = async () => {
  await app.close();
  await pool.end();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await app.listen({ port: env.PORT, host: env.HOST });
