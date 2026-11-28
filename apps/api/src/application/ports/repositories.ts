import type { Asset, AssetStatus, AssetType } from '../../domain/asset/asset.js';
import type { Movement } from '../../domain/movement/movement.js';
import type { MovementPhoto } from '../../domain/movement/photo.js';
import type { Project } from '../../domain/project/project.js';
import type { Role, User } from '../../domain/user/user.js';

export interface AssetFilter {
  status?: AssetStatus;
  type?: AssetType;
  projectId?: string;
  responsibleId?: string;
  /** Búsqueda libre por código, nombre, marca o serial. */
  search?: string;
  limit?: number;
  offset?: number;
}

export interface Page<T> {
  items: T[];
  total: number;
}

export interface AssetRepository {
  findById(id: string): Promise<Asset | null>;
  findByCode(code: string): Promise<Asset | null>;
  list(filter: AssetFilter): Promise<Page<Asset>>;
  listByStatus(statuses: AssetStatus[]): Promise<Asset[]>;
  countByStatus(): Promise<Record<AssetStatus, number>>;
  /** Reserva el siguiente número de secuencia para el tipo (atómico). */
  nextSequence(type: AssetType): Promise<number>;
  create(asset: Asset): Promise<void>;
}

export interface HistoryQuery {
  limit?: number;
  offset?: number;
}

export interface MovementRepository {
  findByClientId(clientId: string): Promise<Movement | null>;
  listByAsset(assetId: string, query?: HistoryQuery): Promise<Page<Movement>>;
  /**
   * Persiste el movimiento, sus evidencias y el nuevo estado del activo en una sola transacción.
   * Lanza ConflictError si la versión del activo cambió (concurrencia optimista).
   */
  record(
    movement: Movement,
    asset: Asset,
    expectedVersion: number,
    photos?: MovementPhoto[],
  ): Promise<void>;
}

export interface ProjectRepository {
  findById(id: string): Promise<Project | null>;
  findByCode(code: string): Promise<Project | null>;
  list(options?: { activeOnly?: boolean }): Promise<Project[]>;
  create(project: Project): Promise<void>;
  update(project: Project): Promise<void>;
}

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  list(options?: { roles?: Role[]; includeInactive?: boolean }): Promise<User[]>;
  create(user: User): Promise<void>;
  update(user: User): Promise<void>;
}
