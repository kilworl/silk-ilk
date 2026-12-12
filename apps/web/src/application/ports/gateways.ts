import type { AlertsReport, AlertThresholds } from '@/domain/alert';
import type { AuditAction, AuditEntity, AuditEntry } from '@/domain/audit';
import type { AssetMediaView } from '@/domain/asset-media';
import type { AssetInspection360View, DefectPin } from '@/domain/inspection-360';
import type { AssetModel3dView } from '@/domain/model-3d';
import type { ImportReport } from '@/domain/inventory-import';
import type { Asset, AssetStatus, AssetType } from '@/domain/asset';
import type { Project, Role, Session, User, PermissionCatalog } from '@/domain/catalog';
import type { DashboardReport } from '@/domain/dashboard';
import type {
  Movement,
  MovementListItem,
  MovementType,
  MovementTypeDefinition,
} from '@/domain/movement';

export interface AssetQuery {
  status?: AssetStatus;
  type?: AssetType;
  projectId?: string;
  q?: string;
  limit?: number;
  offset?: number;
}

export interface MovementQuery {
  type?: MovementType;
  assetId?: string;
  projectId?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

export interface NewAsset {
  type: AssetType;
  name: string;
  brand?: string;
  serial?: string;
  location?: string;
}

export interface NewMovement {
  clientId: string;
  assetId: string;
  type: MovementType;
  occurredAt: string;
  projectId?: string | null;
  responsibleId?: string | null;
  location?: string | null;
  notes?: string | null;
  expectedReturnAt?: string | null;
  photoKeys?: string[];
}

export interface PresignedUpload {
  key: string;
  uploadUrl: string;
  method: 'PUT';
  headers: Record<string, string>;
  expiresAt: string;
}

export interface ExportFile {
  body: ArrayBuffer;
  filename: string;
  contentType: string;
}

export interface AssetGateway {
  list(query: AssetQuery): Promise<{ items: Asset[]; total: number }>;
  get(id: string): Promise<{
    asset: Asset;
    allowedMovements: MovementType[];
    allowedMovementTypes: MovementTypeDefinition[];
  }>;
  history(id: string): Promise<Movement[]>;
  create(input: NewAsset): Promise<Asset>;
  alerts(): Promise<AlertsReport>;
  updateAlertThresholds(input: AlertThresholds): Promise<AlertThresholds>;
  dashboard(): Promise<DashboardReport>;
  movements(query: MovementQuery): Promise<{ items: MovementListItem[]; total: number }>;
  exportMovements(
    query: Omit<MovementQuery, 'limit' | 'offset'> & { format: 'xlsx' | 'pdf' },
  ): Promise<ExportFile>;
  registerMovement(input: NewMovement): Promise<{ movement: Movement; duplicate: boolean }>;
  presign(input: { contentType: string; byteSize: number }): Promise<PresignedUpload>;
  exportInventory(query: AssetQuery & { format: 'xlsx' | 'pdf' }): Promise<ExportFile>;
  exportHistory(assetId: string, format: 'xlsx' | 'pdf'): Promise<ExportFile>;
  importTemplate(): Promise<ExportFile>;
  importInventory(file: ArrayBuffer, options: { dryRun: boolean }): Promise<ImportReport>;
  getInspection360(assetId: string): Promise<AssetInspection360View | null>;
  saveInspection360(
    assetId: string,
    input: { frames: { objectKey: string; angleDeg: number }[]; pins?: DefectPin[] },
  ): Promise<AssetInspection360View>;
  updateInspection360Pins(assetId: string, pins: DefectPin[]): Promise<AssetInspection360View>;
  getModel3d?(assetId: string): Promise<AssetModel3dView | null>;
  saveModel3d?(assetId: string, objectKey: string): Promise<AssetModel3dView>;
  listMedia?(assetId: string): Promise<AssetMediaView[]>;
  addMedia?(
    assetId: string,
    input: { objectKey: string; contentType: string; caption?: string | null },
  ): Promise<AssetMediaView>;
  deleteMedia?(assetId: string, mediaId: string): Promise<void>;
}

export interface NewMovementType {
  code: string;
  name: string;
  description?: string;
  fromStatuses: AssetStatus[];
  /** null = sin cambio de estado. */
  toStatus: AssetStatus | null;
  requiresProject: boolean;
  requiresResponsible: boolean;
  requiresPhotos: boolean;
}

export type MovementTypePatch = Partial<Omit<NewMovementType, 'code' | 'description'>> & {
  description?: string | null;
  active?: boolean;
};

export interface MovementTypeGateway {
  list(): Promise<MovementTypeDefinition[]>;
  create(input: NewMovementType): Promise<MovementTypeDefinition>;
  update(id: string, patch: MovementTypePatch): Promise<MovementTypeDefinition>;
}

export interface NewProject {
  code: string;
  name: string;
  client?: string;
  location?: string;
}

export interface ProjectPatch {
  name?: string;
  client?: string | null;
  location?: string | null;
  active?: boolean;
}

export interface NewUser {
  name: string;
  email: string;
  role: Role;
  password: string;
}

export interface UserPatch {
  name?: string;
  role?: Role;
  active?: boolean;
  password?: string;
}

export interface CatalogGateway {
  projects(options?: { includeInactive?: boolean }): Promise<Project[]>;
  users(options?: { includeInactive?: boolean }): Promise<User[]>;
  createProject(input: NewProject): Promise<Project>;
  updateProject(id: string, patch: ProjectPatch): Promise<Project>;
  createUser(input: NewUser): Promise<User>;
  updateUser(id: string, patch: UserPatch): Promise<User>;
  userProjects?(userId: string): Promise<string[]>;
  setUserProjects?(userId: string, projectIds: string[]): Promise<string[]>;
  permissionCatalog?(): Promise<PermissionCatalog>;
  /** null restaura los permisos de su rol. */
  setUserPermissions?(userId: string, permissions: string[] | null): Promise<User>;
}

export interface AuthGateway {
  login(email: string, password: string): Promise<Session>;
}

/** Codificador de QR desacoplado de la librería concreta. */
export interface QrEncoder {
  toSvg(payload: string): Promise<string>;
}

export interface AuditQuery {
  action?: AuditAction;
  entityType?: AuditEntity;
  entityId?: string;
  actorId?: string;
  limit?: number;
  offset?: number;
}

export interface AuditGateway {
  list(query: AuditQuery): Promise<{ items: AuditEntry[]; total: number }>;
}
