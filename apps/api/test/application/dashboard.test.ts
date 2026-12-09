import { describe, expect, it } from 'vitest';
import type { Actor } from '../../src/application/ports/services.js';
import { CreateAssetUseCase } from '../../src/application/use-cases/create-asset.js';
import { GetDashboardUseCase } from '../../src/application/use-cases/get-dashboard.js';
import { ListMovementsUseCase } from '../../src/application/use-cases/list-movements.js';
import { RegisterMovementUseCase } from '../../src/application/use-cases/register-movement.js';
import {
  FixedClock,
  InMemoryAssetRepository,
  InMemoryMovementRepository,
  InMemoryProjectRepository,
  InMemoryUserRepository,
  SequentialIds,
  makeAudit,
  makeMovementTypes,
  makeProject,
  makeUser,
} from '../support/in-memory.js';

const PROJECT_ID = '11111111-1111-4111-8111-111111111111';
const FIELD_ID = '22222222-2222-4222-8222-222222222222';
const bodega: Actor = { id: 'bodega-1', role: 'bodega' };
const cliente: Actor = { id: 'cliente-1', role: 'cliente' };

const setup = async () => {
  const assets = new InMemoryAssetRepository();
  const movements = new InMemoryMovementRepository(assets);
  const projects = new InMemoryProjectRepository();
  const users = new InMemoryUserRepository();
  const clock = new FixedClock(new Date('2026-12-09T15:00:00Z'));
  const ids = new SequentialIds();
  projects.items.set(PROJECT_ID, makeProject(PROJECT_ID));
  users.items.set(FIELD_ID, makeUser({ id: FIELD_ID, role: 'campo' }));
  const audit = makeAudit(clock);
  const create = new CreateAssetUseCase(assets, ids, clock, audit.trail);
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
  const a = await create.execute(bodega, { type: 'herramienta', name: 'Taladro percutor' });
  const b = await create.execute(bodega, { type: 'andamio', name: 'Cuerpo de andamio' });
  await create.execute(bodega, { type: 'equipo', name: 'Generador' });
  await register.execute(bodega, {
    clientId: 'aaaaaaaa-0000-4000-8000-000000000001',
    assetId: a.id,
    type: 'salida',
    projectId: PROJECT_ID,
    responsibleId: FIELD_ID,
    occurredAt: clock.now(),
  });
  await register.execute(bodega, {
    clientId: 'aaaaaaaa-0000-4000-8000-000000000002',
    assetId: b.id,
    type: 'envio_mantenimiento',
    occurredAt: clock.now(),
  });
  return {
    a,
    dashboard: new GetDashboardUseCase(assets, movements, projects, clock, 'America/Bogota'),
    list: new ListMovementsUseCase(movements, assets),
  };
};

describe('Tablero general y historial global', () => {
  it('calcula totales, movimientos de hoy, serie mensual y carga por proyecto', async () => {
    const { dashboard } = await setup();
    const report = await dashboard.execute(cliente);
    expect(report.totalAssets).toBe(3);
    expect(report.movementsToday).toBe(2);
    expect(report.todayByType.map((t) => t.type).sort()).toEqual(['envio_mantenimiento', 'salida']);
    expect(report.monthly).toHaveLength(6);
    expect(report.monthly.at(-1)).toEqual({ month: '2026-12', total: 2 });
    expect(report.projects[0]).toMatchObject({ projectId: PROJECT_ID, assets: 1 });
  });

  it('lista movimientos de todos los activos con filtros y datos del activo', async () => {
    const { list, a } = await setup();
    const all = await list.execute(cliente, {});
    expect(all.total).toBe(2);
    const salidas = await list.execute(cliente, { type: 'salida' });
    expect(salidas.items).toHaveLength(1);
    expect(salidas.items[0]).toMatchObject({ assetId: a.id, assetCode: a.code });
    expect((await list.execute(cliente, { projectId: PROJECT_ID })).total).toBe(1);
  });
});
