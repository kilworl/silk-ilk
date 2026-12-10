import type { AlertThresholds } from '../../domain/alert/alert.js';
import type { Asset, AssetStatus, AssetType } from '../../domain/asset/asset.js';
import type { AssetInspection360 } from '../../domain/asset/inspection-360.js';
import type { AssetMedia } from '../../domain/asset/media.js';
import type { AssetModel3d } from '../../domain/asset/model-3d.js';
import type { AuditAction, AuditEntityType, AuditEntry } from '../../domain/audit/audit-entry.js';
import type { Movement } from '../../domain/movement/movement.js';
import type { MovementTypeDefinition } from '../../domain/movement/movement-type.js';
import type { MovementPhoto } from '../../domain/movement/photo.js';
import type { Project } from '../../domain/project/project.js';
import type { Role, User } from '../../domain/user/user.js';

export interface AssetFilter {
  status?: AssetStatus;
  type?: AssetType;
  projectId?: string;
  /** Lista de proyectos permitidos (usado para aislar el rol cliente). */
  projectIds?: string[];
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
  /** Activos asignados actualmente a cada proyecto (solo proyectos con al menos uno). */
  countByProject(): Promise<{ projectId: string; total: number }[]>;
  /** Reserva el siguiente número de secuencia para el tipo (atómico). */
  nextSequence(type: AssetType): Promise<number>;
  /** Reserva `count` números consecutivos y devuelve el primero (atómico). */
  reserveSequences(type: AssetType, count: number): Promise<number>;
  /** Devuelve, en mayúsculas, cuáles de los seriales dados ya están registrados. */
  findExistingSerials(serials: string[]): Promise<string[]>;
  create(asset: Asset): Promise<void>;
  /** Inserta varios activos en una sola transacción (todo o nada). */
  createMany(assets: Asset[]): Promise<void>;
}

export interface HistoryQuery {
  limit?: number;
  offset?: number;
}

export interface MovementFilter {
  type?: string;
  assetId?: string;
  /** Movimientos que salen de o llegan a este proyecto. */
  projectId?: string;
  from?: Date;
  to?: Date;
  limit?: number;
  offset?: number;
}

export interface MovementRepository {
  findByClientId(clientId: string): Promise<Movement | null>;
  listByAsset(assetId: string, query?: HistoryQuery): Promise<Page<Movement>>;
  /** Historial global (más reciente primero). */
  list(filter: MovementFilter): Promise<Page<Movement>>;
  /** Cantidad de movimientos por código de tipo ocurridos desde `from`. */
  countByType(from: Date): Promise<{ type: string; total: number }[]>;
  /** Cantidad de movimientos por mes (YYYY-MM en `timeZone`) desde `from`. */
  countByMonth(from: Date, timeZone: string): Promise<{ month: string; total: number }[]>;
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

/** Solo guarda los tipos personalizados; los del sistema viven en el dominio. */
export interface MovementTypeRepository {
  listCustom(): Promise<MovementTypeDefinition[]>;
  findById(id: string): Promise<MovementTypeDefinition | null>;
  findByCode(code: string): Promise<MovementTypeDefinition | null>;
  create(type: MovementTypeDefinition): Promise<void>;
  update(type: MovementTypeDefinition): Promise<void>;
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

export interface AuditFilter {
  actorId?: string;
  action?: AuditAction;
  entityType?: AuditEntityType;
  entityId?: string;
  from?: Date;
  to?: Date;
  limit?: number;
  offset?: number;
}

/** Bitácora de solo escritura (append-only): no expone update ni delete a propósito. */
export interface AuditLogRepository {
  append(entries: AuditEntry[]): Promise<void>;
  list(filter: AuditFilter): Promise<Page<AuditEntry>>;
}

export interface AlertSettingsRepository {
  get(): Promise<AlertThresholds | null>;
  save(thresholds: AlertThresholds): Promise<void>;
}

export interface Inspection360Repository {
  findByAssetId(assetId: string): Promise<AssetInspection360 | null>;
  save(inspection: AssetInspection360): Promise<void>;
}

export interface Model3dRepository {
  findByAssetId(assetId: string): Promise<AssetModel3d | null>;
  save(model: AssetModel3d): Promise<void>;
}

export interface AssetMediaRepository {
  listByAssetId(assetId: string): Promise<AssetMedia[]>;
  add(item: AssetMedia): Promise<void>;
  remove(assetId: string, mediaId: string): Promise<void>;
}

/** Relación usuario (cliente) ↔ proyectos visibles. */
export interface UserProjectsRepository {
  listProjectIds(userId: string): Promise<string[]>;
  setProjectIds(userId: string, projectIds: string[]): Promise<void>;
}
