import { beforeEach, describe, expect, it } from 'vitest';
import type { Actor } from '../../src/application/ports/services.js';
import { CreateAssetUseCase } from '../../src/application/use-cases/create-asset.js';
import { GetAlertsUseCase } from '../../src/application/use-cases/get-alerts.js';
import { GetAssetHistoryUseCase } from '../../src/application/use-cases/get-asset-history.js';
import { GetAssetUseCase } from '../../src/application/use-cases/get-asset.js';
import { ListAssetsUseCase } from '../../src/application/use-cases/list-assets.js';
import { LoginUseCase } from '../../src/application/use-cases/login.js';
import { RegisterMovementUseCase } from '../../src/application/use-cases/register-movement.js';
import { SyncMovementsUseCase } from '../../src/application/use-cases/sync-movements.js';
import {
  ForbiddenError,
  UnauthorizedError,
  ValidationError,
} from '../../src/domain/shared/errors.js';
import {
  FixedClock,
  InMemoryAssetRepository,
  makeMovementTypes,
  InMemoryMovementRepository,
  InMemoryProjectRepository,
  InMemoryUserRepository,
  SequentialIds,
  fakeHasher,
  makeProject,
  makeUser,
  makeAudit,
} from '../support/in-memory.js';

const PROJECT_ID = '11111111-1111-4111-8111-111111111111';
const FIELD_ID = '22222222-2222-4222-8222-222222222222';
const bodega: Actor = { id: 'bodega-1', role: 'bodega' };
const campo: Actor = { id: FIELD_ID, role: 'campo' };
const cliente: Actor = { id: 'cliente-1', role: 'cliente' };

const setup = () => {
  const assets = new InMemoryAssetRepository();
  const movements = new InMemoryMovementRepository(assets);
  const projects = new InMemoryProjectRepository();
  const users = new InMemoryUserRepository();
  const clock = new FixedClock();
  const ids = new SequentialIds();
  projects.items.set(PROJECT_ID, makeProject(PROJECT_ID));
  users.items.set(FIELD_ID, makeUser({ id: FIELD_ID, role: 'campo' }));
  const audit = makeAudit(clock);
  const register = new RegisterMovementUseCase(
    assets,
    movements,
    projects,
    users,
    ids,
    clock,
    audit.trail,
    makeMovementTypes().catalog,
  );
  return {
    assets,
    movements,
    users,
    clock,
    createAsset: new CreateAssetUseCase(assets, ids, clock, audit.trail),
    listAssets: new ListAssetsUseCase(assets),
    getAsset: new GetAssetUseCase(assets, makeMovementTypes().catalog),
    history: new GetAssetHistoryUseCase(assets, movements),
    register,
    sync: new SyncMovementsUseCase(register),
    alerts: new GetAlertsUseCase(assets, clock, { prolongedUseDays: 30, maintenanceDays: 7 }),
  };
};

describe('Casos de uso de activos y movimientos', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  it('CreateAsset genera códigos consecutivos por tipo', async () => {
    const a = await ctx.createAsset.execute(bodega, { type: 'andamio', name: 'Cuerpo andamio' });
    const b = await ctx.createAsset.execute(bodega, { type: 'andamio', name: 'Cuerpo andamio 2' });
    const c = await ctx.createAsset.execute(bodega, { type: 'herramienta', name: 'Taladro' });
    expect([a.code, b.code, c.code]).toEqual(['AND-000001', 'AND-000002', 'HER-000001']);
  });

  it('CreateAsset está restringido por rol', async () => {
    await expect(
      ctx.createAsset.execute(campo, { type: 'equipo', name: 'Generador' }),
    ).rejects.toThrow(ForbiddenError);
  });

  it('flujo completo: escanear QR → salida → historial → filtro de inventario', async () => {
    const created = await ctx.createAsset.execute(bodega, {
      type: 'herramienta',
      name: 'Pulidora Bosch',
    });

    const scanned = await ctx.getAsset.byQr(campo, `silk://asset/${created.code}`);
    expect(scanned.allowedMovements).toContain('salida');

    const { movement, duplicate } = await ctx.register.execute(campo, {
      clientId: 'aaaaaaaa-0000-4000-8000-000000000001',
      assetId: created.id,
      type: 'salida',
      projectId: PROJECT_ID,
      responsibleId: FIELD_ID,
      occurredAt: ctx.clock.now(),
    });
    expect(duplicate).toBe(false);
    expect(movement.performedById).toBe(FIELD_ID);

    const history = await ctx.history.execute(cliente, created.id);
    expect(history.items).toHaveLength(1);

    const inUse = await ctx.listAssets.execute(cliente, {
      status: 'en_uso',
      projectId: PROJECT_ID,
    });
    expect(inUse.total).toBe(1);
    expect((await ctx.listAssets.execute(cliente, { search: 'bosch' })).total).toBe(1);
  });

  it('RegisterMovement es idempotente por clientId', async () => {
    const asset = await ctx.createAsset.execute(bodega, {
      type: 'herramienta',
      name: 'Martillo demoledor',
    });
    const input = {
      clientId: 'aaaaaaaa-0000-4000-8000-000000000002',
      assetId: asset.id,
      type: 'salida' as const,
      projectId: PROJECT_ID,
      responsibleId: FIELD_ID,
      occurredAt: ctx.clock.now(),
    };
    await ctx.register.execute(campo, input);
    const retry = await ctx.register.execute(campo, input);
    expect(retry.duplicate).toBe(true);
    expect(ctx.movements.items).toHaveLength(1);
  });

  it('RegisterMovement valida que el proyecto exista', async () => {
    const asset = await ctx.createAsset.execute(bodega, {
      type: 'herramienta',
      name: 'Martillo demoledor',
    });
    await expect(
      ctx.register.execute(campo, {
        clientId: 'aaaaaaaa-0000-4000-8000-000000000003',
        assetId: asset.id,
        type: 'salida',
        projectId: '99999999-9999-4999-8999-999999999999',
        responsibleId: FIELD_ID,
        occurredAt: ctx.clock.now(),
      }),
    ).rejects.toThrow(ValidationError);
  });

  it('SyncMovements aplica en orden cronológico y reporta rechazos sin frenar la cola', async () => {
    const asset = await ctx.createAsset.execute(bodega, { type: 'andamio', name: 'Plataforma' });
    const t0 = ctx.clock.now();
    const t1 = new Date(t0.getTime() - 60 * 60_000);
    const t2 = new Date(t0.getTime() - 30 * 60_000);

    const results = await ctx.sync.execute(campo, [
      // Llegan desordenados desde el celular: primero la devolución, luego la salida.
      { clientId: 'c-2', assetId: asset.id, type: 'devolucion', occurredAt: t2 },
      {
        clientId: 'c-1',
        assetId: asset.id,
        type: 'salida',
        projectId: PROJECT_ID,
        responsibleId: FIELD_ID,
        occurredAt: t1,
      },
      { clientId: 'c-3', assetId: asset.id, type: 'devolucion', occurredAt: t0 },
    ]);

    expect(results.map((r) => [r.clientId, r.status])).toEqual([
      ['c-1', 'applied'],
      ['c-2', 'applied'],
      ['c-3', 'rejected'],
    ]);
    expect((await ctx.assets.findById(asset.id))?.status).toBe('disponible');
  });

  it('GetAlerts combina reglas de dominio con el resumen por estado', async () => {
    const asset = await ctx.createAsset.execute(bodega, { type: 'equipo', name: 'Mezcladora' });
    await ctx.register.execute(campo, {
      clientId: 'aaaaaaaa-0000-4000-8000-000000000004',
      assetId: asset.id,
      type: 'salida',
      projectId: PROJECT_ID,
      responsibleId: FIELD_ID,
      occurredAt: ctx.clock.now(),
    });
    ctx.clock.advanceDays(31);
    const report = await ctx.alerts.execute(bodega);
    expect(report.alerts).toHaveLength(1);
    expect(report.alerts[0]?.type).toBe('uso_prolongado');
    expect(report.summary.en_uso).toBe(1);
  });
});

describe('LoginUseCase', () => {
  const users = new InMemoryUserRepository();
  users.items.set('u1', makeUser({ id: 'u1', role: 'admin', email: 'admin@silk.test' }));
  const login = new LoginUseCase(users, fakeHasher, {
    issue: async (p) => `token-${p.sub}-${p.role}`,
  });

  it('devuelve token y usuario sin hash', async () => {
    const result = await login.execute({ email: ' ADMIN@silk.test ', password: 'secreto123' });
    expect(result.token).toBe('token-u1-admin');
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('rechaza credenciales inválidas con un mensaje genérico', async () => {
    await expect(login.execute({ email: 'admin@silk.test', password: 'x' })).rejects.toThrow(
      UnauthorizedError,
    );
    await expect(login.execute({ email: 'nadie@silk.test', password: 'x' })).rejects.toThrow(
      UnauthorizedError,
    );
  });
});
