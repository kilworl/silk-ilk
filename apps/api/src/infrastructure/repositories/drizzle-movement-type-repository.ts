import { asc, eq } from 'drizzle-orm';
import type { MovementTypeRepository } from '../../application/ports/repositories.js';
import type { MovementTypeDefinition } from '../../domain/movement/movement-type.js';
import type { Database } from '../db/client.js';
import { movementTypes } from '../db/schema.js';

type Row = typeof movementTypes.$inferSelect;

const toDomain = (row: Row): MovementTypeDefinition => ({
  id: row.id,
  code: row.code,
  name: row.name,
  description: row.description,
  fromStatuses: row.fromStatuses,
  toStatus: row.toStatus,
  requiresProject: row.requiresProject,
  requiresResponsible: row.requiresResponsible,
  requiresPhotos: row.requiresPhotos,
  system: false,
  active: row.active,
});

const toRow = (type: MovementTypeDefinition) => ({
  id: type.id,
  code: type.code,
  name: type.name,
  description: type.description,
  fromStatuses: type.fromStatuses,
  toStatus: type.toStatus,
  requiresProject: type.requiresProject,
  requiresResponsible: type.requiresResponsible,
  requiresPhotos: type.requiresPhotos,
  active: type.active,
});

export class DrizzleMovementTypeRepository implements MovementTypeRepository {
  constructor(private readonly db: Database) {}

  async listCustom(): Promise<MovementTypeDefinition[]> {
    const rows = await this.db.select().from(movementTypes).orderBy(asc(movementTypes.name));
    return rows.map(toDomain);
  }

  async findById(id: string): Promise<MovementTypeDefinition | null> {
    const [row] = await this.db.select().from(movementTypes).where(eq(movementTypes.id, id));
    return row ? toDomain(row) : null;
  }

  async findByCode(code: string): Promise<MovementTypeDefinition | null> {
    const [row] = await this.db.select().from(movementTypes).where(eq(movementTypes.code, code));
    return row ? toDomain(row) : null;
  }

  async create(type: MovementTypeDefinition): Promise<void> {
    await this.db.insert(movementTypes).values(toRow(type));
  }

  async update(type: MovementTypeDefinition): Promise<void> {
    const { id, code: _code, ...changes } = toRow(type);
    await this.db
      .update(movementTypes)
      .set({ ...changes, updatedAt: new Date() })
      .where(eq(movementTypes.id, id));
  }
}
