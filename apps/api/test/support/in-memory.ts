import type {
  AssetFilter,
  AssetRepository,
  MovementRepository,
  Page,
  ProjectRepository,
  UserRepository,
} from '../../src/application/ports/repositories.js';
import type { Clock, IdGenerator, PasswordHasher } from '../../src/application/ports/services.js';
import {
  ASSET_STATUSES,
  type Asset,
  type AssetStatus,
  type AssetType,
} from '../../src/domain/asset/asset.js';
import type { Movement } from '../../src/domain/movement/movement.js';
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
  async nextSequence(type: AssetType) {
    const next = (this.sequences.get(type) ?? 0) + 1;
    this.sequences.set(type, next);
    return next;
  }
  async create(asset: Asset) {
    this.items.set(asset.id, asset);
  }
}

export class InMemoryMovementRepository implements MovementRepository {
  readonly items: Movement[] = [];
  constructor(private readonly assets: InMemoryAssetRepository) {}

  async findByClientId(clientId: string) {
    return this.items.find((m) => m.clientId === clientId) ?? null;
  }
  async listByAsset(assetId: string) {
    return this.items
      .filter((m) => m.assetId === assetId)
      .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
  }
  async record(movement: Movement, asset: Asset, expectedVersion: number) {
    const current = this.assets.items.get(asset.id);
    if (!current || current.version !== expectedVersion) throw new ConflictError('version');
    this.assets.items.set(asset.id, asset);
    this.items.push(movement);
  }
}

export class InMemoryProjectRepository implements ProjectRepository {
  readonly items = new Map<string, Project>();
  async findById(id: string) {
    return this.items.get(id) ?? null;
  }
  async findByCode(code: string) {
    return [...this.items.values()].find((p) => p.code === code) ?? null;
  }
  async list() {
    return [...this.items.values()];
  }
  async create(project: Project) {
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
  async list(options: { roles?: Role[] } = {}) {
    return [...this.items.values()].filter((u) => !options.roles || options.roles.includes(u.role));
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
