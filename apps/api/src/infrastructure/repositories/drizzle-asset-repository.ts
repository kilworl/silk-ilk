import { and, count, desc, eq, ilike, inArray, isNotNull, or, sql, type SQL } from 'drizzle-orm';
import type { AssetFilter, AssetRepository, Page } from '../../application/ports/repositories.js';
import {
  ASSET_STATUSES,
  type Asset,
  type AssetStatus,
  type AssetType,
} from '../../domain/asset/asset.js';
import type { Database } from '../db/client.js';
import { assets, assetSequences } from '../db/schema.js';

export class DrizzleAssetRepository implements AssetRepository {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<Asset | null> {
    const [row] = await this.db.select().from(assets).where(eq(assets.id, id)).limit(1);
    return row ?? null;
  }

  async findByCode(code: string): Promise<Asset | null> {
    const [row] = await this.db.select().from(assets).where(eq(assets.code, code)).limit(1);
    return row ?? null;
  }

  async list(filter: AssetFilter): Promise<Page<Asset>> {
    const where = this.buildWhere(filter);
    const [items, [totalRow]] = await Promise.all([
      this.db
        .select()
        .from(assets)
        .where(where)
        .orderBy(desc(assets.updatedAt))
        .limit(filter.limit ?? 50)
        .offset(filter.offset ?? 0),
      this.db.select({ total: count() }).from(assets).where(where),
    ]);
    return { items, total: totalRow?.total ?? 0 };
  }

  listByStatus(statuses: AssetStatus[]): Promise<Asset[]> {
    return this.db.select().from(assets).where(inArray(assets.status, statuses));
  }

  async countByStatus(): Promise<Record<AssetStatus, number>> {
    const rows = await this.db
      .select({ status: assets.status, total: count() })
      .from(assets)
      .groupBy(assets.status);
    const summary = Object.fromEntries(ASSET_STATUSES.map((s) => [s, 0])) as Record<
      AssetStatus,
      number
    >;
    for (const row of rows) summary[row.status] = row.total;
    return summary;
  }

  async countByProject(): Promise<{ projectId: string; total: number }[]> {
    const rows = await this.db
      .select({ projectId: assets.currentProjectId, total: count() })
      .from(assets)
      .where(isNotNull(assets.currentProjectId))
      .groupBy(assets.currentProjectId);
    return rows.flatMap((r) => (r.projectId ? [{ projectId: r.projectId, total: r.total }] : []));
  }

  async nextSequence(type: AssetType): Promise<number> {
    // UPSERT atómico: evita códigos duplicados con registros concurrentes.
    const [row] = await this.db
      .insert(assetSequences)
      .values({ type, value: 1 })
      .onConflictDoUpdate({
        target: assetSequences.type,
        set: { value: sql`${assetSequences.value} + 1` },
      })
      .returning({ value: assetSequences.value });
    if (!row) throw new Error('No se pudo reservar la secuencia del activo.');
    return row.value;
  }

  async reserveSequences(type: AssetType, count: number): Promise<number> {
    const [row] = await this.db
      .insert(assetSequences)
      .values({ type, value: count })
      .onConflictDoUpdate({
        target: assetSequences.type,
        set: { value: sql`${assetSequences.value} + ${count}` },
      })
      .returning({ value: assetSequences.value });
    if (!row) throw new Error('No se pudo reservar la secuencia del activo.');
    return row.value - count + 1;
  }

  async findExistingSerials(serials: string[]): Promise<string[]> {
    const wanted = [...new Set(serials.map((s) => s.trim().toUpperCase()).filter(Boolean))];
    if (!wanted.length) return [];
    const upper = sql<string>`upper(${assets.serial})`;
    const rows = await this.db
      .selectDistinct({ serial: upper })
      .from(assets)
      .where(inArray(upper, wanted));
    return rows.map((r) => r.serial);
  }

  async create(asset: Asset): Promise<void> {
    await this.db.insert(assets).values(asset);
  }

  async createMany(list: Asset[]): Promise<void> {
    if (!list.length) return;
    await this.db.transaction(async (tx) => {
      // Lotes de 200 para no exceder el límite de parámetros de Postgres.
      for (let i = 0; i < list.length; i += 200) {
        await tx.insert(assets).values(list.slice(i, i + 200));
      }
    });
  }

  private buildWhere(filter: AssetFilter): SQL | undefined {
    const conditions: (SQL | undefined)[] = [
      filter.status ? eq(assets.status, filter.status) : undefined,
      filter.type ? eq(assets.type, filter.type) : undefined,
      filter.projectId ? eq(assets.currentProjectId, filter.projectId) : undefined,
      filter.projectIds !== undefined
        ? filter.projectIds.length > 0
          ? inArray(assets.currentProjectId, filter.projectIds)
          : sql`false`
        : undefined,
      filter.responsibleId ? eq(assets.currentResponsibleId, filter.responsibleId) : undefined,
    ];
    if (filter.search) {
      const term = `%${filter.search.replace(/[%_]/g, '\\$&')}%`;
      conditions.push(
        or(
          ilike(assets.code, term),
          ilike(assets.name, term),
          ilike(assets.brand, term),
          ilike(assets.serial, term),
        ),
      );
    }
    return and(...conditions);
  }
}
