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

const BODEGA_ID = '33333333-3333-4333-8333-333333333333';

describe('Live Dispatch Tracking routes (/api/v1/tracking)', () => {
  let app: FastifyInstance;
  let authHeader: { authorization: string };

  beforeAll(async () => {
    const assets = new InMemoryAssetRepository();
    const projects = new InMemoryProjectRepository();
    const users = new InMemoryUserRepository();
    users.items.set(BODEGA_ID, makeUser({ id: BODEGA_ID, role: 'bodega' }));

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
      {
        jwtSecret: 'x'.repeat(32),
        jwtExpiresIn: '1h',
        corsOrigin: 'http://localhost:3000',
      },
    );

    const loginRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'bodega@silk.test', password: 'secreto123' },
    });
    expect(loginRes.statusCode).toBe(200);
    authHeader = { authorization: `Bearer ${loginRes.json().token}` };
  });

  afterAll(() => app.close());

  it('rejects unauthenticated access to protected dispatch endpoints', async () => {
    const listRes = await app.inject({
      method: 'GET',
      url: '/api/v1/tracking/dispatches',
    });
    expect(listRes.statusCode).toBe(401);

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/tracking/dispatches',
      payload: {
        projectName: 'Obra Norte',
        driverName: 'Carlos Perez',
        itemsSummary: '2x Taladro Makita',
      },
    });
    expect(createRes.statusCode).toBe(401);
  });

  it('creates, lists, fetches publicly by token, records GPS pings, and marks delivered', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/tracking/dispatches',
      headers: authHeader,
      payload: {
        projectName: 'Edificio Central',
        driverName: 'Juan Gomez',
        driverType: 'bodeguero',
        vehicle: 'Camioneta Hilux',
        itemsSummary: '3x Rotomartillo Bosch, 1x Generador',
        slaMinutes: 45,
      },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json().dispatch;
    expect(created.id).toBeTruthy();
    expect(created.code).toMatch(/^DSP-/);
    expect(created.trackingToken).toMatch(/^[a-f0-9]{32}$/);
    expect(created.projectName).toBe('Edificio Central');
    expect(created.driverName).toBe('Juan Gomez');
    expect(created.vehicle).toBe('Camioneta Hilux');
    expect(created.status).toBe('en_camino');
    expect(created.slaMinutes).toBe(45);
    expect(created.breadcrumbs).toEqual([]);
    expect(created.deliveredAt).toBeNull();

    const listRes = await app.inject({
      method: 'GET',
      url: '/api/v1/tracking/dispatches',
      headers: authHeader,
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().dispatches).toHaveLength(1);
    expect(listRes.json().dispatches[0].id).toBe(created.id);

    const publicGetRes = await app.inject({
      method: 'GET',
      url: `/api/v1/tracking/public/${created.trackingToken}`,
    });
    expect(publicGetRes.statusCode).toBe(200);
    expect(publicGetRes.json().dispatch.id).toBe(created.id);

    const missingGetRes = await app.inject({
      method: 'GET',
      url: '/api/v1/tracking/public/nonexistent-token',
    });
    expect(missingGetRes.statusCode).toBe(404);

    const pingRes = await app.inject({
      method: 'POST',
      url: `/api/v1/tracking/public/${created.trackingToken}/ping`,
      payload: {
        lat: -33.4489,
        lng: -70.6693,
        accuracy: 12.5,
        speedKmh: 42.3,
        note: 'Saliendo de bodega',
      },
    });
    expect(pingRes.statusCode).toBe(200);
    const afterPing = pingRes.json().dispatch;
    expect(afterPing.lastLat).toBe(-33.4489);
    expect(afterPing.lastLng).toBe(-70.6693);
    expect(afterPing.lastAccuracy).toBe(12.5);
    expect(afterPing.lastSpeedKmh).toBe(42.3);
    expect(afterPing.lastPingAt).toBeTruthy();
    expect(afterPing.breadcrumbs).toHaveLength(1);
    expect(afterPing.breadcrumbs[0]).toMatchObject({
      lat: -33.4489,
      lng: -70.6693,
      accuracy: 12.5,
      speedKmh: 42.3,
      note: 'Saliendo de bodega',
    });
    expect(afterPing.deliveredAt).toBeNull();

    const deliverRes = await app.inject({
      method: 'POST',
      url: `/api/v1/tracking/public/${created.trackingToken}/ping`,
      payload: {
        lat: -33.452,
        lng: -70.661,
        status: 'entregado',
        signatureDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==',
      },
    });
    expect(deliverRes.statusCode).toBe(200);
    const delivered = deliverRes.json().dispatch;
    expect(delivered.status).toBe('entregado');
    expect(delivered.deliveredAt).toBeTruthy();
    expect(delivered.signatureDataUrl).toBe('data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==');
    expect(delivered.breadcrumbs).toHaveLength(2);

    const missingPingRes = await app.inject({
      method: 'POST',
      url: '/api/v1/tracking/public/nonexistent-token/ping',
      payload: { lat: -33.45, lng: -70.66 },
    });
    expect(missingPingRes.statusCode).toBe(404);
  });
});
