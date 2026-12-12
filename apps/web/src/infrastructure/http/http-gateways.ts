import 'server-only';
import type {
  AssetGateway,
  AssetQuery,
  AuditGateway,
  AuditQuery,
  AuthGateway,
  CatalogGateway,
  MovementQuery,
  MovementTypeGateway,
  MovementTypePatch,
  NewMovementType,
  NewAsset,
  NewMovement,
  NewProject,
  NewUser,
  PresignedUpload,
  ProjectPatch,
  UserPatch,
} from '@/application/ports/gateways';
import type { AlertsReport, AlertThresholds } from '@/domain/alert';
import type { AuditEntry } from '@/domain/audit';
import type { AssetMediaView } from '@/domain/asset-media';
import type { AssetInspection360View, DefectPin } from '@/domain/inspection-360';
import type { AssetModel3dView } from '@/domain/model-3d';
import { XLSX_MIME, type ImportReport } from '@/domain/inventory-import';
import type { Asset } from '@/domain/asset';
import type { Project, Session, User, PermissionCatalog } from '@/domain/catalog';
import type { DashboardReport } from '@/domain/dashboard';
import type {
  Movement,
  MovementListItem,
  MovementType,
  MovementTypeDefinition,
} from '@/domain/movement';
import type { ApiClient } from './api-client';

const toSearch = (query: object): string => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '' && value !== false) params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
};

export class HttpAssetGateway implements AssetGateway {
  constructor(private readonly api: ApiClient) {}

  list(query: AssetQuery) {
    return this.api.request<{ items: Asset[]; total: number }>(`/assets${toSearch(query)}`);
  }

  get(id: string) {
    return this.api.request<{
      asset: Asset;
      allowedMovements: MovementType[];
      allowedMovementTypes: MovementTypeDefinition[];
    }>(`/assets/${encodeURIComponent(id)}`);
  }

  async history(id: string) {
    const { items } = await this.api.request<{ items: Movement[] }>(
      `/assets/${encodeURIComponent(id)}/movements`,
    );
    return items;
  }

  create(input: NewAsset) {
    return this.api.request<Asset>('/assets', { method: 'POST', body: JSON.stringify(input) });
  }

  alerts() {
    return this.api.request<AlertsReport>('/alerts');
  }

  updateAlertThresholds(input: AlertThresholds) {
    return this.api.request<AlertThresholds>('/alerts/settings', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  dashboard() {
    return this.api.request<DashboardReport>('/dashboard');
  }

  movements(query: MovementQuery) {
    return this.api.request<{ items: MovementListItem[]; total: number }>(
      `/movements${toSearch(query)}`,
    );
  }

  exportMovements(query: Omit<MovementQuery, 'limit' | 'offset'> & { format: 'xlsx' | 'pdf' }) {
    return this.api.download(`/movements/export${toSearch(query)}`);
  }

  registerMovement(input: NewMovement) {
    return this.api.request<{ movement: Movement; duplicate: boolean }>('/movements', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  presign(input: { contentType: string; byteSize: number }) {
    return this.api.request<PresignedUpload>('/uploads/presign', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  exportInventory(query: AssetQuery & { format: 'xlsx' | 'pdf' }) {
    return this.api.download(`/assets/export${toSearch(query)}`);
  }

  exportHistory(assetId: string, format: 'xlsx' | 'pdf') {
    return this.api.download(
      `/assets/${encodeURIComponent(assetId)}/movements/export?format=${format}`,
    );
  }

  importTemplate() {
    return this.api.download('/assets/import/template');
  }

  importInventory(file: ArrayBuffer, options: { dryRun: boolean }) {
    // 422 = el archivo tiene errores por fila: la API devuelve el reporte completo.
    return this.api.upload<ImportReport>(
      `/assets/import${toSearch({ dryRun: options.dryRun })}`,
      file,
      XLSX_MIME,
      [422],
    );
  }

  async getInspection360(assetId: string) {
    const { inspection } = await this.api.request<{ inspection: AssetInspection360View | null }>(
      `/assets/${encodeURIComponent(assetId)}/inspection-360`,
    );
    return inspection;
  }

  async saveInspection360(
    assetId: string,
    input: { frames: { objectKey: string; angleDeg: number }[]; pins?: DefectPin[] },
  ) {
    const { inspection } = await this.api.request<{ inspection: AssetInspection360View }>(
      `/assets/${encodeURIComponent(assetId)}/inspection-360`,
      { method: 'PUT', body: JSON.stringify(input) },
    );
    return inspection;
  }

  async updateInspection360Pins(assetId: string, pins: DefectPin[]) {
    const { inspection } = await this.api.request<{ inspection: AssetInspection360View }>(
      `/assets/${encodeURIComponent(assetId)}/inspection-360/pins`,
      { method: 'PATCH', body: JSON.stringify({ pins }) },
    );
    return inspection;
  }

  async getModel3d(assetId: string) {
    const { model } = await this.api.request<{ model: AssetModel3dView | null }>(
      `/assets/${encodeURIComponent(assetId)}/model-3d`,
    );
    return model;
  }

  async saveModel3d(assetId: string, objectKey: string) {
    const { model } = await this.api.request<{ model: AssetModel3dView }>(
      `/assets/${encodeURIComponent(assetId)}/model-3d`,
      { method: 'PUT', body: JSON.stringify({ objectKey }) },
    );
    return model;
  }

  async listMedia(assetId: string) {
    const { items } = await this.api.request<{ items: AssetMediaView[] }>(
      `/assets/${encodeURIComponent(assetId)}/media`,
    );
    return items;
  }

  async addMedia(
    assetId: string,
    input: { objectKey: string; contentType: string; caption?: string | null },
  ) {
    const { item } = await this.api.request<{ item: AssetMediaView }>(
      `/assets/${encodeURIComponent(assetId)}/media`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    return item;
  }

  async deleteMedia(assetId: string, mediaId: string) {
    await this.api.request<void>(
      `/assets/${encodeURIComponent(assetId)}/media/${encodeURIComponent(mediaId)}`,
      { method: 'DELETE' },
    );
  }
}

export class HttpMovementTypeGateway implements MovementTypeGateway {
  constructor(private readonly api: ApiClient) {}

  async list() {
    return (await this.api.request<{ items: MovementTypeDefinition[] }>('/movement-types')).items;
  }

  create(input: NewMovementType) {
    return this.api.request<MovementTypeDefinition>('/movement-types', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  update(id: string, patch: MovementTypePatch) {
    return this.api.request<MovementTypeDefinition>(`/movement-types/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }
}

export class HttpAuditGateway implements AuditGateway {
  constructor(private readonly api: ApiClient) {}

  list(query: AuditQuery) {
    return this.api.request<{ items: AuditEntry[]; total: number }>(`/audit-log${toSearch(query)}`);
  }
}

export class HttpCatalogGateway implements CatalogGateway {
  constructor(private readonly api: ApiClient) {}

  async projects(options: { includeInactive?: boolean } = {}) {
    return (await this.api.request<{ items: Project[] }>(`/projects${toSearch(options)}`)).items;
  }

  async users(options: { includeInactive?: boolean } = {}) {
    return (
      await this.api
        .request<{ items: User[] }>(`/users${toSearch(options)}`)
        .catch(() => ({ items: [] }))
    ).items;
  }

  createProject(input: NewProject) {
    return this.api.request<Project>('/projects', { method: 'POST', body: JSON.stringify(input) });
  }

  updateProject(id: string, patch: ProjectPatch) {
    return this.api.request<Project>(`/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }

  createUser(input: NewUser) {
    return this.api.request<User>('/users', { method: 'POST', body: JSON.stringify(input) });
  }

  updateUser(id: string, patch: UserPatch) {
    return this.api.request<User>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
  }

  async userProjects(userId: string) {
    const res = await this.api.request<{ projectIds: string[] }>(`/users/${userId}/projects`);
    return res.projectIds;
  }

  async setUserProjects(userId: string, projectIds: string[]) {
    const res = await this.api.request<{ projectIds: string[] }>(`/users/${userId}/projects`, {
      method: 'PUT',
      body: JSON.stringify({ projectIds }),
    });
    return res.projectIds;
  }

  permissionCatalog() {
    return this.api.request<PermissionCatalog>('/permissions');
  }

  setUserPermissions(userId: string, permissions: string[] | null) {
    return this.api.request<User>(`/users/${userId}/permissions`, {
      method: 'PUT',
      body: JSON.stringify({ permissions }),
    });
  }
}

export class HttpAuthGateway implements AuthGateway {
  constructor(private readonly api: ApiClient) {}

  login(email: string, password: string) {
    return this.api.request<Session>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }
}
