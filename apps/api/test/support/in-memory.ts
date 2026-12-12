import { AuditTrail } from '../../src/application/services/audit-trail.js';
import { MovementTypeCatalog } from '../../src/application/services/movement-type-catalog.js';
import type {
  AssetFilter,
  AssetRepository,
  AuditFilter,
  AuditLogRepository,
  MovementFilter,
  MovementRepository,
  MovementTypeRepository,
  Page,
  ProjectRepository,
  UserRepository,
} from '../../src/application/ports/repositories.js';
import type {
  Clock,
  IdGenerator,
  ImageProcessor,
  ObjectStorage,
  PasswordHasher,
  PhotoContentType,
  ReportRenderer,
} from '../../src/application/ports/services.js';
import {
  ASSET_STATUSES,
  type Asset,
  type AssetStatus,
  type AssetType,
} from '../../src/domain/asset/asset.js';
import type { AuditEntry } from '../../src/domain/audit/audit-entry.js';
import { monthOf } from '../../src/domain/dashboard/dashboard.js';
import type { Movement } from '../../src/domain/movement/movement.js';
import type { MovementTypeDefinition } from '../../src/domain/movement/movement-type.js';
import type { Project } from '../../src/domain/project/project.js';
import { ConflictError } from '../../src/domain/shared/errors.js';
import type { Role, User } from '../../src/domain/user/user.js';

export class InMemoryAssetRepository implements AssetRepository {
  readonly items = new Map<string, Asset>();
  private readonly sequences = new Map<AssetType, number>();

  async findById(id: string) {
    return this.items.get(id) ?? null;
  }
  async findByCode(code: string) {
    return [...this.items.values()].find((a) => a.code === code) ?? null;
  }
  async list(filter: AssetFilter): Promise<Page<Asset>> {
    const term = filter.search?.toLowerCase();
    const all = [...this.items.values()].filter(
      (a) =>
        (!filter.status || a.status === filter.status) &&
        (!filter.type || a.type === filter.type) &&
        (!filter.projectId || a.currentProjectId === filter.projectId) &&
        (!filter.responsibleId || a.currentResponsibleId === filter.responsibleId) &&
        (!term ||
          `${a.code} ${a.name} ${a.brand ?? ''} ${a.serial ?? ''}`.toLowerCase().includes(term)),
    );
    const offset = filter.offset ?? 0;
    return { items: all.slice(offset, offset + (filter.limit ?? 50)), total: all.length };
  }
  async listByStatus(statuses: AssetStatus[]) {
    return [...this.items.values()].filter((a) => statuses.includes(a.status));
  }
  async countByStatus() {
    const summary = Object.fromEntries(ASSET_STATUSES.map((s) => [s, 0])) as Record<
      AssetStatus,
      number
    >;
    for (const a of this.items.values()) summary[a.status] += 1;
    return summary;
  }
  async countByProject() {
    const totals = new Map<string, number>();
    for (const a of this.items.values()) {
      if (a.currentProjectId)
        totals.set(a.currentProjectId, (totals.get(a.currentProjectId) ?? 0) + 1);
    }
    return [...totals].map(([projectId, total]) => ({ projectId, total }));
  }
  async nextSequence(type: AssetType) {
    const next = (this.sequences.get(type) ?? 0) + 1;
    this.sequences.set(type, next);
    return next;
  }
  async reserveSequences(type: AssetType, count: number) {
    const first = (this.sequences.get(type) ?? 0) + 1;
    this.sequences.set(type, first + count - 1);
    return first;
  }
  async findExistingSerials(serials: string[]) {
    const wanted = new Set(serials.map((s) => s.toUpperCase()));
    return [...this.items.values()]
      .map((a) => a.serial?.toUpperCase())
      .filter((s): s is string => Boolean(s && wanted.has(s)));
  }
  async create(asset: Asset) {
    this.items.set(asset.id, asset);
  }
  async createMany(list: Asset[]) {
    for (const asset of list) this.items.set(asset.id, asset);
  }
}

export class InMemoryAuditLog implements AuditLogRepository {
  readonly items: AuditEntry[] = [];
  async append(entries: AuditEntry[]) {
    this.items.push(...entries);
  }
  async list(filter: AuditFilter): Promise<Page<AuditEntry>> {
    const all = this.items
      .filter(
        (e) =>
          (!filter.actorId || e.actorId === filter.actorId) &&
          (!filter.action || e.action === filter.action) &&
          (!filter.entityType || e.entityType === filter.entityType) &&
          (!filter.entityId || e.entityId === filter.entityId),
      )
      .reverse();
    const offset = filter.offset ?? 0;
    return { items: all.slice(offset, offset + (filter.limit ?? 50)), total: all.length };
  }
}

/** Bitácora en memoria lista para inyectar en los casos de uso. */
export const makeAudit = (clock: Clock = { now: () => new Date() }) => {
  const log = new InMemoryAuditLog();
  return { log, trail: new AuditTrail(log, new SequentialIds(), clock) };
};

export class InMemoryMovementRepository implements MovementRepository {
  readonly items: Movement[] = [];
  constructor(private readonly assets: InMemoryAssetRepository) {}

  async findByClientId(clientId: string) {
    return this.items.find((m) => m.clientId === clientId) ?? null;
  }
  async listByAsset(assetId: string, query: { limit?: number; offset?: number } = {}) {
    const all = this.items
      .filter((m) => m.assetId === assetId)
      .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
    const offset = query.offset ?? 0;
    return { items: all.slice(offset, offset + (query.limit ?? 50)), total: all.length };
  }
  async list(filter: MovementFilter) {
    const all = this.items
      .filter((m) => !filter.type || m.type === filter.type)
      .filter((m) => !filter.assetId || m.assetId === filter.assetId)
      .filter(
        (m) =>
          !filter.projectId ||
          m.toProjectId === filter.projectId ||
          m.fromProjectId === filter.projectId,
      )
      .filter((m) => !filter.from || m.occurredAt >= filter.from)
      .filter((m) => !filter.to || m.occurredAt < filter.to)
      .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
    const offset = filter.offset ?? 0;
    return { items: all.slice(offset, offset + (filter.limit ?? 50)), total: all.length };
  }
  async countByType(from: Date) {
    const totals = new Map<string, number>();
    for (const m of this.items) {
      if (m.occurredAt >= from) totals.set(m.type, (totals.get(m.type) ?? 0) + 1);
    }
    return [...totals].map(([type, total]) => ({ type, total }));
  }
  async countByMonth(from: Date, timeZone: string) {
    const totals = new Map<string, number>();
    for (const m of this.items) {
      if (m.occurredAt < from) continue;
      const key = monthOf(m.occurredAt, timeZone);
      totals.set(key, (totals.get(key) ?? 0) + 1);
    }
    return [...totals].map(([month, total]) => ({ month, total }));
  }
  async record(
    movement: Movement,
    asset: Asset,
    expectedVersion: number,
    photos = movement.photos,
  ) {
    const current = this.assets.items.get(asset.id);
    if (!current || current.version !== expectedVersion) throw new ConflictError('version');
    this.assets.items.set(asset.id, asset);
    this.items.push({ ...movement, photos: photos ?? [] });
  }
}

export class InMemoryMovementTypeRepository implements MovementTypeRepository {
  readonly items = new Map<string, MovementTypeDefinition>();
  async listCustom() {
    return [...this.items.values()];
  }
  async findById(id: string) {
    return this.items.get(id) ?? null;
  }
  async findByCode(code: string) {
    return [...this.items.values()].find((t) => t.code === code) ?? null;
  }
  async create(type: MovementTypeDefinition) {
    this.items.set(type.id, type);
  }
  async update(type: MovementTypeDefinition) {
    this.items.set(type.id, type);
  }
}

/** Catálogo (sistema + personalizados) respaldado por memoria. */
export const makeMovementTypes = (repo = new InMemoryMovementTypeRepository()) => ({
  repo,
  catalog: new MovementTypeCatalog(repo),
});

export class InMemoryProjectRepository implements ProjectRepository {
  readonly items = new Map<string, Project>();
  async findById(id: string) {
    return this.items.get(id) ?? null;
  }
  async findByCode(code: string) {
    return [...this.items.values()].find((p) => p.code === code) ?? null;
  }
  async list(options: { activeOnly?: boolean } = {}) {
    return [...this.items.values()].filter((p) => !options.activeOnly || p.active);
  }
  async create(project: Project) {
    this.items.set(project.id, project);
  }
  async update(project: Project) {
    this.items.set(project.id, project);
  }
}

export class InMemoryUserRepository implements UserRepository {
  readonly items = new Map<string, User>();
  async findById(id: string) {
    return this.items.get(id) ?? null;
  }
  async findByEmail(email: string) {
    return [...this.items.values()].find((u) => u.email === email) ?? null;
  }
  async list(options: { roles?: Role[]; includeInactive?: boolean } = {}) {
    return [...this.items.values()].filter(
      (u) =>
        (!options.roles || options.roles.includes(u.role)) && (options.includeInactive || u.active),
    );
  }
  async create(user: User) {
    this.items.set(user.id, user);
  }
  async update(user: User) {
    this.items.set(user.id, user);
  }
}

export class FixedClock implements Clock {
  constructor(public current = new Date('2026-12-01T12:00:00Z')) {}
  now() {
    return this.current;
  }
  advanceDays(days: number) {
    this.current = new Date(this.current.getTime() + days * 86_400_000);
  }
}

export class SequentialIds implements IdGenerator {
  private n = 0;
  next() {
    this.n += 1;
    return `00000000-0000-4000-8000-${String(this.n).padStart(12, '0')}`;
  }
}

/** Hasher trivial para pruebas (no usar fuera de tests). */
export const fakeHasher: PasswordHasher = {
  hash: async (plain) => `hashed:${plain}`,
  verify: async (plain, hash) => hash === `hashed:${plain}`,
};

export const makeUser = (overrides: Partial<User> & Pick<User, 'id' | 'role'>): User => ({
  name: `Usuario ${overrides.role}`,
  email: `${overrides.role}@silk.test`,
  passwordHash: 'hashed:secreto123',
  active: true,
  permissions: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  ...overrides,
});

export const makeProject = (id: string, code = 'OBR-001'): Project => ({
  id,
  code,
  name: `Proyecto ${code}`,
  client: null,
  location: 'Cartagena',
  active: true,
  createdAt: new Date('2026-01-01T00:00:00Z'),
});

export class MemoryObjectStorage implements ObjectStorage {
  readonly objects = new Map<string, { body: Buffer; contentType: string }>();

  async presignUpload(input: { key: string; contentType: PhotoContentType; byteSize: number }) {
    return {
      key: input.key,
      uploadUrl: `http://storage.test/put/${input.key}`,
      method: 'PUT' as const,
      headers: { 'content-type': input.contentType },
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    };
  }
  async exists(key: string) {
    return this.objects.has(key);
  }
  async getObject(key: string) {
    return this.objects.get(key) ?? null;
  }
  async putObject(key: string, body: Buffer, contentType: string) {
    this.objects.set(key, { body, contentType });
  }
  async signDownload(key: string) {
    return `http://storage.test/${key}`;
  }
}

export const fakeImages: ImageProcessor = {
  thumbnail: async () => ({ body: Buffer.from('thumb'), contentType: 'image/jpeg' }),
};

export const fakeRenderer: ReportRenderer = {
  excel: async (doc) => Buffer.from(`xlsx:${doc.title}:${doc.rows.length}`),
  pdf: async (doc) => Buffer.from(`pdf:${doc.title}:${doc.rows.length}`),
};
