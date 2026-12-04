import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import type { Actor } from '../../src/application/ports/services.js';
import { CreateAssetUseCase } from '../../src/application/use-cases/create-asset.js';
import {
  GetImportTemplateUseCase,
  ImportInventoryUseCase,
} from '../../src/application/use-cases/import-inventory.js';
import { ListAuditLogUseCase } from '../../src/application/use-cases/list-audit-log.js';
import { UpdateUserUseCase } from '../../src/application/use-cases/manage-users.js';
import { RegisterMovementUseCase } from '../../src/application/use-cases/register-movement.js';
import { ForbiddenError, ValidationError } from '../../src/domain/shared/errors.js';
import { ExcelJsSpreadsheetGateway } from '../../src/infrastructure/reports/exceljs-spreadsheet-gateway.js';
import {
  FixedClock,
  InMemoryAssetRepository,
  makeMovementTypes,
  InMemoryMovementRepository,
  InMemoryProjectRepository,
  InMemoryUserRepository,
  SequentialIds,
  fakeHasher,
  makeAudit,
  makeProject,
  makeUser,
} from '../support/in-memory.js';

const PROJECT_ID = '11111111-1111-4111-8111-111111111111';
const admin: Actor = { id: 'admin-1', role: 'admin' };
const bodega: Actor = { id: 'bodega-1', role: 'bodega' };
const campo: Actor = { id: 'campo-1', role: 'campo' };

const xlsx = async (rows: (string | number)[][]) => {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet('Inventario');
  rows.forEach((r) => sheet.addRow(r));
  return Buffer.from(await wb.xlsx.writeBuffer());
};

const setup = () => {
  const assets = new InMemoryAssetRepository();
  const movements = new InMemoryMovementRepository(assets);
  const projects = new InMemoryProjectRepository();
  const users = new InMemoryUserRepository();
  const clock = new FixedClock();
  const ids = new SequentialIds();
  const audit = makeAudit(clock);
  const spreadsheet = new ExcelJsSpreadsheetGateway();
  projects.items.set(PROJECT_ID, makeProject(PROJECT_ID));
  for (const a of [admin, bodega, campo])
    users.items.set(a.id, makeUser({ id: a.id, role: a.role }));
  return {
    assets,
    audit,
    users,
    clock,
    importInventory: new ImportInventoryUseCase(assets, spreadsheet, ids, clock, audit.trail),
    template: new GetImportTemplateUseCase(spreadsheet),
    createAsset: new CreateAssetUseCase(assets, ids, clock, audit.trail),
    register: new RegisterMovementUseCase(
      assets,
      movements,
      projects,
      users,
      ids,
      clock,
      audit.trail,
      makeMovementTypes().catalog,
    ),
    updateUser: new UpdateUserUseCase(users, fakeHasher, audit.trail),
    listAudit: new ListAuditLogUseCase(audit.log, users),
  };
};

describe('Carga masiva de inventario desde Excel', () => {
  const header = ['Tipo', 'Nombre', 'Marca', 'Serial', 'Ubicación'];

  it('crea los activos con códigos consecutivos y deja rastro en la bitácora', async () => {
    const ctx = setup();
    await ctx.createAsset.execute(bodega, { type: 'andamio', name: 'Andamio previo' });
    const file = await xlsx([
      header,
      ['Andamio', 'Cuerpo andamio 1.5 m', 'Ulma', 'UL-1', 'Bodega'],
      ['herramienta', 'Taladro percutor', 'DeWalt', 'DW-1', ''],
      ['AND', 'Cruceta 2 m', '', '', 'Patio 2'],
    ]);
    const report = await ctx.importInventory.execute(bodega, file);
    expect(report.errors).toEqual([]);
    expect(report.created.map((c) => [c.row, c.code])).toEqual([
      [2, 'AND-000002'],
      [3, 'HER-000001'],
      [4, 'AND-000003'],
    ]);
    expect(ctx.assets.items.size).toBe(4);
    expect(ctx.audit.log.items.filter((e) => e.action === 'asset.import')).toHaveLength(3);
  });

  it('modo vista previa: valida sin guardar', async () => {
    const ctx = setup();
    const file = await xlsx([header, ['equipo', 'Planta eléctrica', 'Honda', '', '']]);
    const report = await ctx.importInventory.execute(bodega, file, { dryRun: true });
    expect(report).toMatchObject({ dryRun: true, totalRows: 1, validRows: 1, created: [] });
    expect(ctx.assets.items.size).toBe(0);
  });

  it('todo o nada: si una fila falla no se crea ningún activo', async () => {
    const ctx = setup();
    const file = await xlsx([
      header,
      ['andamio', 'Cuerpo andamio', '', 'S-1', ''],
      ['grua', 'Grúa torre', '', '', ''],
      ['equipo', 'Mezcladora', '', 's-1', ''],
    ]);
    const report = await ctx.importInventory.execute(bodega, file);
    expect(report.created).toEqual([]);
    expect(report.errors.map((e) => [e.row, e.column])).toEqual([
      [3, 'tipo'],
      [4, 'serial'],
    ]);
    expect(ctx.assets.items.size).toBe(0);
  });

  it('rechaza archivos que no son Excel o sin columnas obligatorias', async () => {
    const ctx = setup();
    await expect(ctx.importInventory.execute(bodega, Buffer.from('hola'))).rejects.toThrow(
      ValidationError,
    );
    await expect(
      ctx.importInventory.execute(bodega, await xlsx([['Marca'], ['DeWalt']])),
    ).rejects.toThrow(/Tipo, Nombre/);
  });

  it('solo admin y bodega pueden importar', async () => {
    const ctx = setup();
    await expect(ctx.importInventory.execute(campo, Buffer.alloc(1))).rejects.toThrow(
      ForbiddenError,
    );
  });

  it('la plantilla descargable se puede volver a leer con sus ejemplos', async () => {
    const ctx = setup();
    const file = await ctx.template.execute(bodega);
    expect(file.filename).toMatch(/\.xlsx$/);
    const report = await ctx.importInventory.execute(bodega, file.body, { dryRun: true });
    expect(report.errors).toEqual([]);
    expect(report.validRows).toBe(3);
  });
});

describe('Bitácora de auditoría', () => {
  it('registra antes/después de un movimiento y de la edición de un usuario sin secretos', async () => {
    const ctx = setup();
    const asset = await ctx.createAsset.execute(bodega, { type: 'equipo', name: 'Vibrador' });
    await ctx.register.execute(campo, {
      clientId: 'aaaaaaaa-0000-4000-8000-000000000099',
      assetId: asset.id,
      type: 'salida',
      projectId: PROJECT_ID,
      responsibleId: campo.id,
      occurredAt: ctx.clock.now(),
    });
    await ctx.updateUser.execute(admin, campo.id, {
      name: 'Residente Obra 1',
      password: 'nueva-clave-1',
    });

    const page = await ctx.listAudit.execute(admin);
    expect(page.items.map((e) => e.action)).toEqual([
      'user.update',
      'movement.create',
      'movement.create',
      'asset.create',
    ]);
    const assetChange = page.items.find(
      (e) => e.entityType === 'asset' && e.action === 'movement.create',
    )!;
    expect(assetChange.before).toMatchObject({ status: 'disponible' });
    expect(assetChange.after).toMatchObject({ status: 'en_uso', currentProjectId: PROJECT_ID });
    expect(assetChange.changedFields).toContain('status');
    expect(assetChange.actorName).toBe('Residente Obra 1');

    const userChange = page.items[0]!;
    expect(JSON.stringify(userChange)).not.toMatch(/hashed|nueva-clave/);
    expect(userChange.after).toMatchObject({ passwordChanged: true });
  });

  it('filtra por entidad y es exclusiva del admin', async () => {
    const ctx = setup();
    const a = await ctx.createAsset.execute(bodega, { type: 'equipo', name: 'Vibrador' });
    await ctx.createAsset.execute(bodega, { type: 'equipo', name: 'Pulidora' });
    const page = await ctx.listAudit.execute(admin, { entityType: 'asset', entityId: a.id });
    expect(page.total).toBe(1);
    await expect(ctx.listAudit.execute(bodega)).rejects.toThrow(ForbiddenError);
  });
});
