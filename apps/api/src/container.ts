import type { AlertThresholds } from './domain/alert/alert.js';
import type {
  AssetRepository,
  MovementRepository,
  ProjectRepository,
  UserRepository,
} from './application/ports/repositories.js';
import type {
  Clock,
  IdGenerator,
  PasswordHasher,
  TokenIssuer,
} from './application/ports/services.js';
import { CreateAssetUseCase } from './application/use-cases/create-asset.js';
import { GetAlertsUseCase } from './application/use-cases/get-alerts.js';
import { GetAssetHistoryUseCase } from './application/use-cases/get-asset-history.js';
import { GetAssetUseCase } from './application/use-cases/get-asset.js';
import { ListAssetsUseCase } from './application/use-cases/list-assets.js';
import { ListUsersUseCase } from './application/use-cases/list-users.js';
import { LoginUseCase } from './application/use-cases/login.js';
import { CreateProjectUseCase, ListProjectsUseCase } from './application/use-cases/projects.js';
import { RegisterMovementUseCase } from './application/use-cases/register-movement.js';
import { SyncMovementsUseCase } from './application/use-cases/sync-movements.js';

export interface Dependencies {
  assets: AssetRepository;
  movements: MovementRepository;
  projects: ProjectRepository;
  users: UserRepository;
  hasher: PasswordHasher;
  tokens: TokenIssuer;
  ids: IdGenerator;
  clock: Clock;
  alertThresholds: AlertThresholds;
}

/** Composition root: aquí (y solo aquí) se conectan casos de uso con sus adaptadores. */
export const createUseCases = (d: Dependencies) => {
  const registerMovement = new RegisterMovementUseCase(
    d.assets,
    d.movements,
    d.projects,
    d.users,
    d.ids,
    d.clock,
  );
  return {
    login: new LoginUseCase(d.users, d.hasher, d.tokens),
    createAsset: new CreateAssetUseCase(d.assets, d.ids, d.clock),
    listAssets: new ListAssetsUseCase(d.assets),
    getAsset: new GetAssetUseCase(d.assets),
    getAssetHistory: new GetAssetHistoryUseCase(d.assets, d.movements),
    registerMovement,
    syncMovements: new SyncMovementsUseCase(registerMovement),
    getAlerts: new GetAlertsUseCase(d.assets, d.clock, d.alertThresholds),
    listProjects: new ListProjectsUseCase(d.projects),
    createProject: new CreateProjectUseCase(d.projects, d.ids, d.clock),
    listUsers: new ListUsersUseCase(d.users),
  };
};

export type UseCases = ReturnType<typeof createUseCases>;
