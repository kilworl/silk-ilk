import type { FastifyInstance, FastifyServerOptions } from 'fastify';
import { createUseCases } from './container.js';
import type { Env } from './infrastructure/config/env.js';
import { createDatabase } from './infrastructure/db/client.js';
import { ExcelJsPdfKitRenderer } from './infrastructure/reports/exceljs-pdfkit-renderer.js';
import { ExcelJsSpreadsheetGateway } from './infrastructure/reports/exceljs-spreadsheet-gateway.js';
import { DrizzleAlertSettingsRepository } from './infrastructure/repositories/drizzle-alert-settings-repository.js';
import { DrizzleAssetMediaRepository } from './infrastructure/repositories/drizzle-asset-media-repository.js';
import { DrizzleAssetRepository } from './infrastructure/repositories/drizzle-asset-repository.js';
import { DrizzleInspection360Repository } from './infrastructure/repositories/drizzle-inspection-360-repository.js';
import { DrizzleModel3dRepository } from './infrastructure/repositories/drizzle-model-3d-repository.js';
import { DrizzleAuditLogRepository } from './infrastructure/repositories/drizzle-audit-log-repository.js';
import { DrizzleMovementRepository } from './infrastructure/repositories/drizzle-movement-repository.js';
import { DrizzleMovementTypeRepository } from './infrastructure/repositories/drizzle-movement-type-repository.js';
import { DrizzleProjectRepository } from './infrastructure/repositories/drizzle-project-repository.js';
import { DrizzleUserProjectsRepository } from './infrastructure/repositories/drizzle-user-projects-repository.js';
import { DrizzleUserRepository } from './infrastructure/repositories/drizzle-user-repository.js';
import { LiveTrackingStore } from './infrastructure/repositories/live-tracking-store.js';
import { NotificationsStore } from './infrastructure/repositories/notifications-store.js';
import { Phase1OperationsStore } from './infrastructure/repositories/phase1-operations-store.js';
import { BcryptPasswordHasher } from './infrastructure/security/bcrypt-password-hasher.js';
import { SystemClock, UuidGenerator } from './infrastructure/security/system.js';
import { createObjectStorage } from './infrastructure/storage/create-storage.js';
import { SharpImageProcessor } from './infrastructure/storage/sharp-image-processor.js';
import { buildApp } from './interfaces/http/app.js';

/**
 * Arma la aplicación completa (adaptadores reales + HTTP). Lo comparten el servidor
 * tradicional (`main.ts`) y la función serverless (`serverless.ts`).
 */
export const bootstrap = async (
  env: Env,
  options: { logger?: FastifyServerOptions['logger']; poolSize?: number } = {},
): Promise<{ app: FastifyInstance; close: () => Promise<void> }> => {
  const { db, pool } = createDatabase(env.DATABASE_URL, options.poolSize);
  const storage = createObjectStorage(env);
  const trackingStore = new LiveTrackingStore(pool);
  const phase1Store = new Phase1OperationsStore(pool);
  const notificationsStore = new NotificationsStore(pool);

  const app = await buildApp(
    (sign) =>
      createUseCases({
        assets: new DrizzleAssetRepository(db),
        movements: new DrizzleMovementRepository(db),
        movementTypes: new DrizzleMovementTypeRepository(db),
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
        alertSettings: new DrizzleAlertSettingsRepository(db),
        inspections360: new DrizzleInspection360Repository(db),
        models3d: new DrizzleModel3dRepository(db),
        assetMedia: new DrizzleAssetMediaRepository(db),
        userProjects: new DrizzleUserProjectsRepository(db),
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
      logger: options.logger ?? true,
      storage,
      localUploads: env.STORAGE_DRIVER === 'local',
      trackingStore,
      phase1Store,
      notificationsStore,
    },
  );

  return {
    app,
    close: async () => {
      await app.close();
      await pool.end();
    },
  };
};
