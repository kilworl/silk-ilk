import type { AlertThresholds } from './domain/alert/alert.js';
import { toPublicUser } from './domain/user/user.js';
import type {
  AssetRepository,
  AuditLogRepository,
  MovementRepository,
  MovementTypeRepository,
  ProjectRepository,
  UserRepository,
} from './application/ports/repositories.js';
import type {
  Clock,
  IdGenerator,
  ImageProcessor,
  ObjectStorage,
  PasswordHasher,
  ReportRenderer,
  SpreadsheetGateway,
  TokenIssuer,
} from './application/ports/services.js';
import { AuditTrail } from './application/services/audit-trail.js';
import { MovementTypeCatalog } from './application/services/movement-type-catalog.js';
import { CreateAssetUseCase } from './application/use-cases/create-asset.js';
import {
  ExportAssetHistoryUseCase,
  ExportInventoryUseCase,
  ExportMovementsUseCase,
} from './application/use-cases/export-reports.js';
import { GetAlertsUseCase } from './application/use-cases/get-alerts.js';
import { GetDashboardUseCase } from './application/use-cases/get-dashboard.js';
import { ListMovementsUseCase } from './application/use-cases/list-movements.js';
import { DEFAULT_TIME_ZONE } from './domain/dashboard/dashboard.js';
import { GetAssetHistoryUseCase } from './application/use-cases/get-asset-history.js';
import { GetAssetUseCase } from './application/use-cases/get-asset.js';
import {
  GetImportTemplateUseCase,
  ImportInventoryUseCase,
} from './application/use-cases/import-inventory.js';
import { ListAssetsUseCase } from './application/use-cases/list-assets.js';
import { ListAuditLogUseCase } from './application/use-cases/list-audit-log.js';
import { ListUsersUseCase } from './application/use-cases/list-users.js';
import { LoginUseCase } from './application/use-cases/login.js';
import { CreateUserUseCase, UpdateUserUseCase } from './application/use-cases/manage-users.js';
import {
  CreateMovementTypeUseCase,
  ListMovementTypesUseCase,
  UpdateMovementTypeUseCase,
} from './application/use-cases/movement-types.js';
import { PresignUploadUseCase } from './application/use-cases/presign-upload.js';
import {
  CreateProjectUseCase,
  ListProjectsUseCase,
  UpdateProjectUseCase,
} from './application/use-cases/projects.js';
import { RegisterMovementUseCase } from './application/use-cases/register-movement.js';
import { SyncMovementsUseCase } from './application/use-cases/sync-movements.js';

export interface Dependencies {
  assets: AssetRepository;
  movements: MovementRepository;
  movementTypes: MovementTypeRepository;
  projects: ProjectRepository;
  users: UserRepository;
  hasher: PasswordHasher;
  tokens: TokenIssuer;
  ids: IdGenerator;
  clock: Clock;
  alertThresholds: AlertThresholds;
  storage: ObjectStorage;
  images: ImageProcessor;
  renderer: ReportRenderer;
  spreadsheet: SpreadsheetGateway;
  auditLog: AuditLogRepository;
  /** Zona horaria para los indicadores por día/mes (por defecto America/Bogota). */
  timeZone?: string;
}

/** Composition root: aquí (y solo aquí) se conectan casos de uso con sus adaptadores. */
export const createUseCases = (d: Dependencies) => {
  const audit = new AuditTrail(d.auditLog, d.ids, d.clock);
  const movementTypes = new MovementTypeCatalog(d.movementTypes);
  const registerMovement = new RegisterMovementUseCase(
    d.assets,
    d.movements,
    d.projects,
    d.users,
    d.ids,
    d.clock,
    audit,
    movementTypes,
    d.storage,
    d.images,
  );
  const getAssetHistory = new GetAssetHistoryUseCase(d.assets, d.movements, d.storage);
  const listMovements = new ListMovementsUseCase(d.movements, d.assets, d.storage);
  const lookups = async () => ({
    projects: await d.projects.list(),
    users: (await d.users.list({ includeInactive: true })).map(toPublicUser),
  });
  return {
    login: new LoginUseCase(d.users, d.hasher, d.tokens),
    createAsset: new CreateAssetUseCase(d.assets, d.ids, d.clock, audit),
    importInventory: new ImportInventoryUseCase(d.assets, d.spreadsheet, d.ids, d.clock, audit),
    getImportTemplate: new GetImportTemplateUseCase(d.spreadsheet),
    listAuditLog: new ListAuditLogUseCase(d.auditLog, d.users),
    listAssets: new ListAssetsUseCase(d.assets),
    getAsset: new GetAssetUseCase(d.assets, movementTypes),
    listMovementTypes: new ListMovementTypesUseCase(movementTypes),
    createMovementType: new CreateMovementTypeUseCase(d.movementTypes, d.ids, audit),
    updateMovementType: new UpdateMovementTypeUseCase(d.movementTypes, audit),
    getAssetHistory,
    listMovements,
    getDashboard: new GetDashboardUseCase(
      d.assets,
      d.movements,
      d.projects,
      d.clock,
      d.timeZone ?? DEFAULT_TIME_ZONE,
    ),
    exportMovements: new ExportMovementsUseCase(listMovements, d.renderer, async () => ({
      ...(await lookups()),
      movementTypes: await movementTypes.list(),
    })),
    registerMovement,
    syncMovements: new SyncMovementsUseCase(registerMovement),
    getAlerts: new GetAlertsUseCase(d.assets, d.clock, d.alertThresholds),
    listProjects: new ListProjectsUseCase(d.projects),
    createProject: new CreateProjectUseCase(d.projects, d.ids, d.clock, audit),
    updateProject: new UpdateProjectUseCase(d.projects, audit),
    listUsers: new ListUsersUseCase(d.users),
    createUser: new CreateUserUseCase(d.users, d.hasher, d.ids, d.clock, audit),
    updateUser: new UpdateUserUseCase(d.users, d.hasher, audit),
    presignUpload: new PresignUploadUseCase(d.storage, d.ids),
    exportInventory: new ExportInventoryUseCase(d.assets, d.renderer, lookups),
    exportAssetHistory: new ExportAssetHistoryUseCase(getAssetHistory, d.renderer, async () => ({
      ...(await lookups()),
      assetCode: async (id: string) => (await d.assets.findById(id))?.code ?? id,
      movementTypes: await movementTypes.list(),
    })),
  };
};

export type UseCases = ReturnType<typeof createUseCases>;
