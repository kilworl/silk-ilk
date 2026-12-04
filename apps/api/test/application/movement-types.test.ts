import { beforeEach, describe, expect, it } from 'vitest';
import type { Actor } from '../../src/application/ports/services.js';
import { CreateAssetUseCase } from '../../src/application/use-cases/create-asset.js';
import { GetAlertsUseCase } from '../../src/application/use-cases/get-alerts.js';
import { GetAssetUseCase } from '../../src/application/use-cases/get-asset.js';
import { ListAuditLogUseCase } from '../../src/application/use-cases/list-audit-log.js';
import {
  CreateMovementTypeUseCase,
  ListMovementTypesUseCase,
  UpdateMovementTypeUseCase,
} from '../../src/application/use-cases/movement-types.js';
import { RegisterMovementUseCase } from '../../src/application/use-cases/register-movement.js';
import { SyncMovementsUseCase } from '../../src/application/use-cases/sync-movements.js';
import { ConflictError, ForbiddenError, ValidationError } from '../../src/domain/shared/errors.js';
import {
  FixedClock,
  InMemoryAssetRepository,
  InMemoryMovementRepository,
  InMemoryProjectRepository,
  InMemoryUserRepository,
  MemoryObjectStorage,
  SequentialIds,
  fakeImages,
  makeAudit,
  makeMovementTypes,
  makeProject,
  makeUser,
} from '../support/in-memory.js';

const PROJECT_ID = '11111111-1111-4111-8111-111111111111';
const RESPONSIBLE_ID = '22222222-2222-4222-8222-222222222222';
const admin: Actor = { id: 'admin-1', role: 'admin' };
const bodega: Actor = { id: 'bodega-1', role: 'bodega' };
const CAMPO_ID = '33333333-3333-4333-8333-333333333333';
const campo: Actor = { id: CAMPO_ID, role: 'campo' };

const setup = () => {
  const assets = new InMemoryAssetRepository();
  const movements = new InMemoryMovementRepository(assets);
  const projects = new InMemoryProjectRepository();
  const users = new InMemoryUserRepository();
  const clock = new FixedClock();
  const ids = new SequentialIds();
  const audit = makeAudit(clock);
  const storage = new MemoryObjectStorage();
  const types = makeMovementTypes();
  projects.items.set(PROJECT_ID, makeProject(PROJECT_ID));
  users.items.set(RESPONSIBLE_ID, makeUser({ id: RESPONSIBLE_ID, role: 'campo' }));
  const register = new RegisterMovementUseCase(
    assets,
    movements,
    projects,
    users,
    ids,
    clock,
    audit.trail,
    types.catalog,
    storage,
    fakeImages,
  );
  return {
    assets,
    movements,
    clock,
    storage,
    audit,
    types,
    register,
    sync: new SyncMovementsUseCase(register),
    createAsset: new CreateAssetUseCase(assets, ids, clock, audit.trail),
    getAsset: new GetAssetUseCase(assets, types.catalog),
    list: new ListMovementTypesUseCase(types.catalog),
    create: new CreateMovementTypeUseCase(types.repo, ids, audit.trail),
    update: new UpdateMovementTypeUseCase(types.repo, audit.trail),
    listAudit: new ListAuditLogUseCase(audit.log, users),
    alerts: new GetAlertsUseCase(assets, clock, { prolongedUseDays: 30, maintenanceDays: 7 }),
  };
};

const input = (assetId: string, n: number, extra: { type: string } & Record<string, unknown>) => ({
  clientId: `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`,
  assetId,
  occurredAt: new Date('2026-12-01T12:00:00Z'),
  ...extra,
});

describe('gestión de tipos de movimiento', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  const newType = {
    code: 'revision_altura',
    name: 'Revisión para trabajo en altura',
    fromStatuses: ['disponible', 'en_uso'] as const,
    toStatus: null,
    requiresPhotos: true,
  };

  it('solo el admin crea y edita; cualquiera con acceso lee', async () => {
    for (const actor of [bodega, campo]) {
      await expect(
        ctx.create.execute(actor, { ...newType, fromStatuses: ['disponible'] }),
      ).rejects.toThrow(ForbiddenError);
    }
    const created = await ctx.create.execute(admin, { ...newType, fromStatuses: ['disponible'] });
    await expect(ctx.update.execute(bodega, created.id, { active: false })).rejects.toThrow(
      ForbiddenError,
    );
    const catalog = await ctx.list.execute(campo);
    expect(catalog).toHaveLength(12);
    expect(catalog.filter((t) => t.system)).toHaveLength(11);
    expect(catalog.at(-1)).toMatchObject({ code: 'revision_altura', system: false });
  });

  it('no repite códigos y no toca los tipos del sistema', async () => {
    await ctx.create.execute(admin, { ...newType, fromStatuses: ['disponible'] });
    await expect(
      ctx.create.execute(admin, { ...newType, fromStatuses: ['disponible'] }),
    ).rejects.toThrow(ConflictError);
    await expect(
      ctx.create.execute(admin, { ...newType, code: 'salida', fromStatuses: ['disponible'] }),
    ).rejects.toThrow(ValidationError);
    await expect(ctx.update.execute(admin, 'salida', { name: 'Hackeado' })).rejects.toThrow(
      ValidationError,
    );
  });

  it('deja rastro en la bitácora al crear y editar', async () => {
    const created = await ctx.create.execute(admin, { ...newType, fromStatuses: ['disponible'] });
    await ctx.update.execute(admin, created.id, { name: 'Revisión en altura', active: false });
    const log = await ctx.listAudit.execute(admin, { entityType: 'movement_type' });
    expect(log.items.map((e) => e.action).sort()).toEqual([
      'movement_type.create',
      'movement_type.update',
    ]);
    const update = log.items.find((e) => e.action === 'movement_type.update')!;
    expect(update.changedFields).toEqual(expect.arrayContaining(['name', 'active']));
    expect(update.before).toMatchObject({ name: newType.name, active: true });
    expect(update.after).toMatchObject({ name: 'Revisión en altura', active: false });
  });

  it('un tipo personalizado aparece en allowedMovements y se puede registrar', async () => {
    const created = await ctx.create.execute(admin, {
      code: 'cuarentena',
      name: 'Cuarentena',
      fromStatuses: ['disponible'],
      toStatus: 'mantenimiento',
      requiresResponsible: true,
    });
    const asset = await ctx.createAsset.execute(bodega, {
      type: 'herramienta',
      name: 'Taladro 1/2',
    });
    const detail = await ctx.getAsset.byId(campo, asset.id);
    expect(detail.allowedMovements).toContain('cuarentena');
    expect(detail.allowedMovementTypes.find((t) => t.code === 'cuarentena')).toMatchObject({
      id: created.id,
      name: 'Cuarentena',
      requiresResponsible: true,
      toStatus: 'mantenimiento',
    });

    await expect(
      ctx.register.execute(campo, input(asset.id, 1, { type: 'cuarentena' })),
    ).rejects.toThrow(ValidationError);
    const { movement } = await ctx.register.execute(
      campo,
      input(asset.id, 2, { type: 'cuarentena', responsibleId: RESPONSIBLE_ID }),
    );
    expect(movement).toMatchObject({ type: 'cuarentena', toStatus: 'mantenimiento' });
    expect((await ctx.assets.findById(asset.id))?.status).toBe('mantenimiento');
  });

  it('desactivar un tipo lo quita de las opciones y rechaza registros nuevos', async () => {
    const created = await ctx.create.execute(admin, {
      ...newType,
      requiresPhotos: false,
      fromStatuses: ['disponible'],
    });
    const asset = await ctx.createAsset.execute(bodega, {
      type: 'equipo',
      name: 'Planta eléctrica',
    });
    await ctx.update.execute(admin, created.id, { active: false });
    expect((await ctx.getAsset.byId(campo, asset.id)).allowedMovements).not.toContain(
      'revision_altura',
    );
    await expect(
      ctx.register.execute(campo, input(asset.id, 3, { type: 'revision_altura' })),
    ).rejects.toThrow(/desactivado/);
    // se puede reactivar
    await ctx.update.execute(admin, created.id, { active: true });
    const ok = await ctx.register.execute(campo, input(asset.id, 4, { type: 'revision_altura' }));
    expect(ok.movement.toStatus).toBe('disponible');
  });

  it('exige fotos cuando el tipo lo pide (sistema y personalizado)', async () => {
    await ctx.create.execute(admin, { ...newType, fromStatuses: ['disponible'] });
    const asset = await ctx.createAsset.execute(bodega, { type: 'herramienta', name: 'Amoladora' });
    await expect(
      ctx.register.execute(campo, input(asset.id, 5, { type: 'revision_altura' })),
    ).rejects.toThrow(/foto/);
    await expect(
      ctx.register.execute(campo, input(asset.id, 6, { type: 'reporte_dano' })),
    ).rejects.toThrow(/foto/);

    const key = `evidence/${CAMPO_ID}/aaaaaaaa-0000-4000-8000-000000000001.jpg`;
    await ctx.storage.putObject(key, Buffer.from('jpeg'), 'image/jpeg');
    const { movement } = await ctx.register.execute(
      campo,
      input(asset.id, 7, { type: 'reporte_dano', photoKeys: [key] }),
    );
    expect(movement.photos).toHaveLength(1);
    expect((await ctx.assets.findById(asset.id))?.status).toBe('danado');
  });

  it('la sincronización offline rechaza (sin romper la cola) un tipo desactivado o inexistente', async () => {
    const created = await ctx.create.execute(admin, {
      ...newType,
      requiresPhotos: false,
      fromStatuses: ['disponible'],
    });
    const asset = await ctx.createAsset.execute(bodega, {
      type: 'herramienta',
      name: 'Sierra circular',
    });
    await ctx.update.execute(admin, created.id, { active: false });
    const results = await ctx.sync.execute(campo, [
      input(asset.id, 8, { type: 'revision_altura' }),
      input(asset.id, 9, { type: 'inventado' }),
      input(asset.id, 10, { type: 'reporte_perdida' }),
    ]);
    expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected', 'applied']);
  });

  it('el préstamo vencido genera alerta "sin devolver"', async () => {
    const asset = await ctx.createAsset.execute(bodega, { type: 'equipo', name: 'Compresor' });
    await ctx.register.execute(
      campo,
      input(asset.id, 11, {
        type: 'prestamo',
        responsibleId: RESPONSIBLE_ID,
        expectedReturnAt: new Date('2026-12-05T00:00:00Z'),
      }),
    );
    ctx.clock.advanceDays(10);
    const report = await ctx.alerts.execute(admin);
    expect(report.alerts).toEqual([
      expect.objectContaining({ type: 'sin_devolver', assetId: asset.id }),
    ]);
    expect(report.summary.prestado).toBe(1);
  });
});
