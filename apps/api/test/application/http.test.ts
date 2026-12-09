import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createUseCases } from '../../src/container.js';
import { buildApp } from '../../src/interfaces/http/app.js';
import {
  InMemoryAssetRepository,
  InMemoryMovementRepository,
  InMemoryMovementTypeRepository,
  InMemoryProjectRepository,
  InMemoryUserRepository,
  MemoryObjectStorage,
  SequentialIds,
  fakeHasher,
  fakeImages,
  fakeRenderer,
  makeProject,
  makeUser,
  InMemoryAuditLog,
} from '../support/in-memory.js';
import { ExcelJsSpreadsheetGateway } from '../../src/infrastructure/reports/exceljs-spreadsheet-gateway.js';

const PROJECT_ID = '11111111-1111-4111-8111-111111111111';
const BODEGA_ID = '33333333-3333-4333-8333-333333333333';
const CLIENTE_ID = '44444444-4444-4444-8444-444444444444';
const ADMIN_ID = '55555555-5555-4555-8555-555555555555';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

describe('API HTTP (in-memory)', () => {
  let app: FastifyInstance;
  const login = async (email: string) => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email, password: 'secreto123' },
    });
    return { authorization: `Bearer ${res.json().token}` };
  };

  beforeAll(async () => {
    const assets = new InMemoryAssetRepository();
    const projects = new InMemoryProjectRepository();
    const users = new InMemoryUserRepository();
    projects.items.set(PROJECT_ID, makeProject(PROJECT_ID));
    users.items.set(BODEGA_ID, makeUser({ id: BODEGA_ID, role: 'bodega' }));
    users.items.set(CLIENTE_ID, makeUser({ id: CLIENTE_ID, role: 'cliente' }));
    users.items.set(ADMIN_ID, makeUser({ id: ADMIN_ID, role: 'admin' }));
    app = await buildApp(
      (sign) =>
        createUseCases({
          assets,
          movements: new InMemoryMovementRepository(assets),
          movementTypes: new InMemoryMovementTypeRepository(),
          projects,
          users,
          hasher: fakeHasher,
          tokens: { issue: async (p) => sign(p) },
          ids: new SequentialIds(),
          clock: { now: () => new Date() },
          alertThresholds: { prolongedUseDays: 30, maintenanceDays: 7 },
          storage: new MemoryObjectStorage(),
          images: fakeImages,
          renderer: fakeRenderer,
          spreadsheet: new ExcelJsSpreadsheetGateway(),
          auditLog: new InMemoryAuditLog(),
        }),
      { jwtSecret: 'x'.repeat(32), jwtExpiresIn: '1h', corsOrigin: 'http://localhost:3000' },
    );
  });

  afterAll(() => app.close());

  it('protege las rutas con JWT', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/assets' });
    expect(res.statusCode).toBe(401);
  });

  it('crea, escanea y mueve un activo', async () => {
    const headers = await login('bodega@silk.test');
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/assets',
      headers,
      payload: { type: 'andamio', name: 'Cuerpo de andamio 1.5 m' },
    });
    expect(created.statusCode).toBe(201);
    const asset = created.json();

    const scanned = await app.inject({
      method: 'GET',
      url: `/api/v1/assets/qr/${asset.code}`,
      headers,
    });
    expect(scanned.json().allowedMovements).toEqual([
      'salida',
      'envio_mantenimiento',
      'prestamo',
      'reporte_dano',
      'reporte_perdida',
      'baja',
      'inspeccion',
    ]);

    const moved = await app.inject({
      method: 'POST',
      url: '/api/v1/movements',
      headers,
      payload: {
        clientId: 'aaaaaaaa-0000-4000-8000-000000000001',
        assetId: asset.id,
        type: 'salida',
        projectId: PROJECT_ID,
        responsibleId: BODEGA_ID,
        occurredAt: new Date().toISOString(),
      },
    });
    expect(moved.statusCode).toBe(201);

    const invalid = await app.inject({
      method: 'POST',
      url: '/api/v1/movements',
      headers,
      payload: {
        clientId: 'aaaaaaaa-0000-4000-8000-000000000002',
        assetId: asset.id,
        type: 'retorno_mantenimiento',
        occurredAt: new Date().toISOString(),
      },
    });
    expect(invalid.statusCode).toBe(422);
    expect(invalid.json().error.code).toBe('INVALID_TRANSITION');
  });

  it('expone el tablero y el historial global a todos los roles', async () => {
    const headers = await login('cliente@silk.test');
    const dashboard = await app.inject({ method: 'GET', url: '/api/v1/dashboard', headers });
    expect(dashboard.statusCode).toBe(200);
    expect(dashboard.json().monthly).toHaveLength(6);
    const list = await app.inject({ method: 'GET', url: '/api/v1/movements?limit=5', headers });
    expect(list.statusCode).toBe(200);
    expect(list.json().items[0].assetCode).toMatch(/^AND-/);
    const exported = await app.inject({
      method: 'GET',
      url: '/api/v1/movements/export?format=xlsx',
      headers,
    });
    expect(exported.statusCode).toBe(200);
    const bad = await app.inject({ method: 'GET', url: '/api/v1/movements?type=X', headers });
    expect(bad.statusCode).toBe(400);
  });

  it('aplica permisos por rol y valida el cuerpo', async () => {
    const headers = await login('cliente@silk.test');
    const forbidden = await app.inject({
      method: 'POST',
      url: '/api/v1/assets',
      headers,
      payload: { type: 'andamio', name: 'Algo' },
    });
    expect(forbidden.statusCode).toBe(403);

    const bodega = await login('bodega@silk.test');
    const bad = await app.inject({
      method: 'POST',
      url: '/api/v1/assets',
      headers: bodega,
      payload: { type: 'x' },
    });
    expect(bad.statusCode).toBe(400);
  });

  it('descarga la plantilla, importa el Excel y lo consulta en la bitácora', async () => {
    const bodega = await login('bodega@silk.test');
    const template = await app.inject({
      method: 'GET',
      url: '/api/v1/assets/import/template',
      headers: bodega,
    });
    expect(template.statusCode).toBe(200);
    expect(template.headers['content-type']).toContain(XLSX);

    const preview = await app.inject({
      method: 'POST',
      url: '/api/v1/assets/import?dryRun=true',
      headers: { ...bodega, 'content-type': XLSX },
      payload: template.rawPayload,
    });
    expect(preview.statusCode).toBe(200);
    expect(preview.json()).toMatchObject({ dryRun: true, validRows: 3, errors: [] });

    const imported = await app.inject({
      method: 'POST',
      url: '/api/v1/assets/import',
      headers: { ...bodega, 'content-type': XLSX },
      payload: template.rawPayload,
    });
    expect(imported.statusCode).toBe(201);
    expect(imported.json().created).toHaveLength(3);

    const again = await app.inject({
      method: 'POST',
      url: '/api/v1/assets/import',
      headers: { ...bodega, 'content-type': XLSX },
      payload: template.rawPayload,
    });
    expect(again.statusCode).toBe(422);
    expect(again.json().errors[0]).toMatchObject({ column: 'serial' });

    const forbidden = await app.inject({
      method: 'GET',
      url: '/api/v1/audit-log',
      headers: bodega,
    });
    expect(forbidden.statusCode).toBe(403);

    const admin = await login('admin@silk.test');
    const audit = await app.inject({
      method: 'GET',
      url: '/api/v1/audit-log?action=asset.import&limit=10',
      headers: admin,
    });
    expect(audit.statusCode).toBe(200);
    expect(audit.json().total).toBe(3);
    expect(audit.json().items[0]).toMatchObject({
      actorName: 'Usuario bodega',
      entityType: 'asset',
    });
  });

  it('rechaza la importación sin archivo', async () => {
    const bodega = await login('bodega@silk.test');
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/assets/import',
      headers: { ...bodega, 'content-type': XLSX },
      payload: Buffer.alloc(0),
    });
    expect(res.statusCode).toBe(400);
  });
  it('el admin define tipos de movimiento y los demás roles solo los leen', async () => {
    const admin = await login('admin@silk.test');
    const bodega = await login('bodega@silk.test');
    const body = {
      code: 'cuarentena_http',
      name: 'Cuarentena',
      fromStatuses: ['disponible'],
      toStatus: 'mantenimiento',
      requiresResponsible: true,
    };

    const denied = await app.inject({
      method: 'POST',
      url: '/api/v1/movement-types',
      headers: bodega,
      payload: body,
    });
    expect(denied.statusCode).toBe(403);

    const invalid = await app.inject({
      method: 'POST',
      url: '/api/v1/movement-types',
      headers: admin,
      payload: { ...body, code: 'salida' },
    });
    expect(invalid.statusCode).toBe(400);

    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/movement-types',
      headers: admin,
      payload: body,
    });
    expect(created.statusCode).toBe(201);
    const type = created.json();
    expect(type).toMatchObject({ code: 'cuarentena_http', system: false, active: true });

    const list = await app.inject({
      method: 'GET',
      url: '/api/v1/movement-types',
      headers: bodega,
    });
    expect(list.statusCode).toBe(200);
    expect(list.json().items.map((t: { code: string }) => t.code)).toContain('cuarentena_http');

    const asset = (
      await app.inject({
        method: 'POST',
        url: '/api/v1/assets',
        headers: bodega,
        payload: { type: 'herramienta', name: 'Taladro de banco' },
      })
    ).json();
    const detail = (
      await app.inject({ method: 'GET', url: `/api/v1/assets/${asset.id}`, headers: bodega })
    ).json();
    expect(detail.allowedMovements).toContain('cuarentena_http');
    expect(
      detail.allowedMovementTypes.find((t: { code: string }) => t.code === 'cuarentena_http'),
    ).toMatchObject({ name: 'Cuarentena', requiresResponsible: true, toStatus: 'mantenimiento' });

    const moved = await app.inject({
      method: 'POST',
      url: '/api/v1/movements',
      headers: bodega,
      payload: {
        clientId: 'bbbbbbbb-0000-4000-8000-000000000001',
        assetId: asset.id,
        type: 'cuarentena_http',
        responsibleId: BODEGA_ID,
        occurredAt: new Date().toISOString(),
      },
    });
    expect(moved.statusCode).toBe(201);
    expect(moved.json().movement.toStatus).toBe('mantenimiento');

    const patched = await app.inject({
      method: 'PATCH',
      url: `/api/v1/movement-types/${type.id}`,
      headers: admin,
      payload: { active: false },
    });
    expect(patched.statusCode).toBe(200);
    expect(patched.json().active).toBe(false);

    const system = await app.inject({
      method: 'PATCH',
      url: '/api/v1/movement-types/salida',
      headers: admin,
      payload: { name: 'Otra' },
    });
    expect(system.statusCode).toBe(400);

    const audit = await app.inject({
      method: 'GET',
      url: '/api/v1/audit-log?entityType=movement_type',
      headers: admin,
    });
    expect(audit.json().total).toBe(2);
  });
});
