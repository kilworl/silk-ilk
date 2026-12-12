import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createUseCases } from '../src/container.js';
import { ExcelJsSpreadsheetGateway } from '../src/infrastructure/reports/exceljs-spreadsheet-gateway.js';
import { buildApp } from '../src/interfaces/http/app.js';
import {
  InMemoryAssetRepository,
  InMemoryAuditLog,
  InMemoryMovementRepository,
  InMemoryMovementTypeRepository,
  InMemoryProjectRepository,
  InMemoryUserRepository,
  MemoryObjectStorage,
  SequentialIds,
  fakeHasher,
  fakeImages,
  fakeRenderer,
  makeUser,
} from './support/in-memory.js';

const ADMIN_ID = '11111111-1111-4111-8111-111111111111';
const CAMPO_ID = '44444444-4444-4444-8444-444444444444';
const CLIENTE_ID = '55555555-5555-4555-8555-555555555555';

describe('Permisos por usuario', () => {
  let app: FastifyInstance;
  let users: InMemoryUserRepository;
  const auth = (token: string) => ({ authorization: `Bearer ${token}` });
  const login = async (email: string) => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email, password: 'secreto123' },
    });
    expect(res.statusCode).toBe(200);
    return res.json() as {
      token: string;
      user: { permissions: string[]; customPermissions: boolean };
    };
  };
  const createDispatch = (token: string) =>
    app.inject({
      method: 'POST',
      url: '/api/v1/tracking/dispatches',
      headers: auth(token),
      payload: { projectName: 'Obra Norte', driverName: 'Conductor', itemsSummary: '1x Andamio' },
    });
  const setPermissions = (adminToken: string, id: string, permissions: string[] | null) =>
    app.inject({
      method: 'PUT',
      url: `/api/v1/users/${id}/permissions`,
      headers: auth(adminToken),
      payload: { permissions },
    });

  beforeAll(async () => {
    const assets = new InMemoryAssetRepository();
    users = new InMemoryUserRepository();
    users.items.set(ADMIN_ID, makeUser({ id: ADMIN_ID, role: 'admin' }));
    users.items.set(CAMPO_ID, makeUser({ id: CAMPO_ID, role: 'campo' }));
    users.items.set(CLIENTE_ID, makeUser({ id: CLIENTE_ID, role: 'cliente' }));
    app = await buildApp(
      (sign) =>
        createUseCases({
          assets,
          movements: new InMemoryMovementRepository(assets),
          movementTypes: new InMemoryMovementTypeRepository(),
          projects: new InMemoryProjectRepository(),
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

  it('expone el catálogo de permisos y la plantilla de cada rol', async () => {
    const { token } = await login('admin@silk.test');
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/permissions',
      headers: auth(token),
    });
    expect(res.statusCode).toBe(200);
    const keys = (res.json().permissions as { key: string }[]).map((p) => p.key);
    expect(keys).toEqual(
      expect.arrayContaining(['dispatch:create', 'dispatch:monitor', 'dispatch:drive']),
    );
    expect(res.json().roles.campo).toContain('dispatch:drive');
    expect(res.json().roles.campo).not.toContain('dispatch:create');
  });

  it('bloquea por permiso los módulos de operaciones y logística', async () => {
    const campo = await login('campo@silk.test');
    expect((await createDispatch(campo.token)).statusCode).toBe(403);
    const purchases = await app.inject({
      method: 'GET',
      url: '/api/v1/phase1/purchases',
      headers: auth(campo.token),
    });
    expect(purchases.statusCode).toBe(403);

    const cliente = await login('cliente@silk.test');
    const rentals = await app.inject({
      method: 'GET',
      url: '/api/v1/phase1/rentals',
      headers: auth(cliente.token),
    });
    expect(rentals.statusCode).toBe(403);
  });

  it('un permiso que asigna el admin se aplica al instante, sin volver a iniciar sesión', async () => {
    const admin = await login('admin@silk.test');
    const campo = await login('campo@silk.test');
    expect((await createDispatch(campo.token)).statusCode).toBe(403);

    const granted = await setPermissions(admin.token, CAMPO_ID, [
      ...campo.user.permissions,
      'dispatch:create',
    ]);
    expect(granted.statusCode).toBe(200);
    expect(granted.json().customPermissions).toBe(true);
    expect((await createDispatch(campo.token)).statusCode).toBe(201);

    const relogin = await login('campo@silk.test');
    expect(relogin.user.permissions).toContain('dispatch:create');
    expect(relogin.user.customPermissions).toBe(true);

    const reset = await setPermissions(admin.token, CAMPO_ID, null);
    expect(reset.json().customPermissions).toBe(false);
    expect((await createDispatch(campo.token)).statusCode).toBe(403);
  });

  it('rechaza permisos desconocidos y que el admin se quite a sí mismo la gestión de usuarios', async () => {
    const admin = await login('admin@silk.test');
    expect((await setPermissions(admin.token, CAMPO_ID, ['volar:avion'])).statusCode).toBe(400);
    expect((await setPermissions(admin.token, ADMIN_ID, ['asset:read'])).statusCode).toBe(400);
  });

  it('solo quien tiene user:manage puede asignar permisos', async () => {
    const campo = await login('campo@silk.test');
    expect((await setPermissions(campo.token, CAMPO_ID, ['dispatch:create'])).statusCode).toBe(403);
  });

  it('una cuenta desactivada pierde el acceso aunque su token siga vigente', async () => {
    const cliente = await login('cliente@silk.test');
    const admin = await login('admin@silk.test');
    const off = await app.inject({
      method: 'PATCH',
      url: `/api/v1/users/${CLIENTE_ID}`,
      headers: auth(admin.token),
      payload: { active: false },
    });
    expect(off.statusCode).toBe(200);
    const me = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: auth(cliente.token),
    });
    expect(me.statusCode).toBe(401);
  });
});
