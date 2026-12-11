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

describe('Phase 1 Operations routes (/api/v1/phase1)', () => {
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

  it('rejects unauthenticated requests on all phase1 endpoints', async () => {
    const endpoints = [
      { method: 'GET' as const, url: '/api/v1/phase1/rentals' },
      { method: 'POST' as const, url: '/api/v1/phase1/rentals' },
      { method: 'PATCH' as const, url: '/api/v1/phase1/rentals/seed-rental-ilk-1' },
      { method: 'GET' as const, url: '/api/v1/phase1/purchases' },
      { method: 'POST' as const, url: '/api/v1/phase1/purchases' },
      { method: 'PATCH' as const, url: '/api/v1/phase1/purchases/seed-po-ilk-1' },
      { method: 'GET' as const, url: '/api/v1/phase1/materials' },
      { method: 'POST' as const, url: '/api/v1/phase1/materials' },
      { method: 'PATCH' as const, url: '/api/v1/phase1/materials/seed-mat-ilk-1' },
      { method: 'GET' as const, url: '/api/v1/phase1/documents' },
      { method: 'POST' as const, url: '/api/v1/phase1/documents' },
    ];

    for (const ep of endpoints) {
      const res = await app.inject({ method: ep.method, url: ep.url });
      expect(res.statusCode).toBe(401);
    }
  });

  it('supports rentals CRUD and strict tenant isolation (ilk vs cc)', async () => {
    const listIlk = await app.inject({
      method: 'GET',
      url: '/api/v1/phase1/rentals',
      headers: authHeader,
    });
    expect(listIlk.statusCode).toBe(200);
    const ilkRentals = listIlk.json().rentals;
    expect(ilkRentals.length).toBeGreaterThanOrEqual(4);
    expect(ilkRentals.every((r: { tenantId: string }) => r.tenantId === 'ilk')).toBe(true);

    const listCc = await app.inject({
      method: 'GET',
      url: '/api/v1/phase1/rentals?tenantId=cc',
      headers: authHeader,
    });
    expect(listCc.statusCode).toBe(200);
    const ccRentals = listCc.json().rentals;
    expect(ccRentals.length).toBeGreaterThanOrEqual(1);
    expect(ccRentals.every((r: { tenantId: string }) => r.tenantId === 'cc')).toBe(true);

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/phase1/rentals?tenantId=cc',
      headers: authHeader,
      payload: {
        assetName: 'Torre de Iluminación Generac',
        category: 'Iluminación',
        ownershipType: 'alquilado',
        providerName: 'RentaLuz Caribe',
        projectName: 'CC - Malecón Castillogrande',
        hourlyRate: 65000,
        minHours: 6,
        maxHours: 120,
      },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json().rental;
    expect(created.tenantId).toBe('cc');
    expect(created.status).toBe('activo');
    expect(created.returnedAt).toBeNull();

    // Cross-tenant PATCH from ilk must fail with 404
    const crossPatch = await app.inject({
      method: 'PATCH',
      url: `/api/v1/phase1/rentals/${created.id}?tenantId=ilk`,
      headers: authHeader,
      payload: { status: 'devuelto' },
    });
    expect(crossPatch.statusCode).toBe(404);

    // Same-tenant PATCH succeeds and auto-sets returnedAt
    const patchRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/phase1/rentals/${created.id}?tenantId=cc`,
      headers: authHeader,
      payload: { status: 'devuelto', notes: 'Entregado sin novedades' },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().rental.status).toBe('devuelto');
    expect(patchRes.json().rental.returnedAt).toBeTruthy();
    expect(patchRes.json().rental.notes).toBe('Entregado sin novedades');

    // Verify ilk list does not include the cc rental
    const listIlkAfter = await app.inject({
      method: 'GET',
      url: '/api/v1/phase1/rentals?tenantId=ilk',
      headers: authHeader,
    });
    expect(listIlkAfter.json().rentals.some((r: { id: string }) => r.id === created.id)).toBe(
      false,
    );
  });

  it('supports direct purchases with checklist, photos, signature, and tenant isolation', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/phase1/purchases?tenantId=ilk',
      headers: authHeader,
      payload: {
        projectName: 'Yara - Parada Planta Amoniaco',
        supplierName: 'Tornillería Mamonal',
        deliveryMode: 'directo_frente',
        buyerName: 'Andrea Morales',
        items: [
          {
            name: 'Perno hexagonal 1/2"',
            unit: 'und',
            expectedQty: 100,
            receivedQty: 0,
            checked: false,
          },
        ],
      },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json().purchase;
    expect(created.code).toMatch(/^OC-/);
    expect(created.tenantId).toBe('ilk');
    expect(created.status).toBe('en_transito');
    expect(created.closedAt).toBeNull();

    // Cross-tenant PATCH from cc returns 404
    const crossPatch = await app.inject({
      method: 'PATCH',
      url: `/api/v1/phase1/purchases/${created.id}?tenantId=cc`,
      headers: authHeader,
      payload: { status: 'cerrado' },
    });
    expect(crossPatch.statusCode).toBe(404);

    // Close purchase with checklist, photo, and signature
    const closeRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/phase1/purchases/${created.id}?tenantId=ilk`,
      headers: authHeader,
      payload: {
        receiverName: 'Carlos Pájaro',
        status: 'cerrado',
        items: [
          {
            name: 'Perno hexagonal 1/2"',
            unit: 'und',
            expectedQty: 100,
            receivedQty: 100,
            checked: true,
          },
        ],
        photoUrls: ['https://cdn.ilk.example/evidencias/pernos.jpg'],
        signatureDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==',
      },
    });
    expect(closeRes.statusCode).toBe(200);
    const closed = closeRes.json().purchase;
    expect(closed.status).toBe('cerrado');
    expect(closed.closedAt).toBeTruthy();
    expect(closed.items[0].checked).toBe(true);
    expect(closed.photoUrls).toEqual(['https://cdn.ilk.example/evidencias/pernos.jpg']);
    expect(closed.signatureDataUrl).toBe('data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==');

    // CC list must not contain ILK purchase
    const ccList = await app.inject({
      method: 'GET',
      url: '/api/v1/phase1/purchases?tenantId=cc',
      headers: authHeader,
    });
    expect(ccList.statusCode).toBe(200);
    expect(ccList.json().purchases.some((p: { id: string }) => p.id === created.id)).toBe(false);
  });

  it('supports materials & expiry CRUD and tenant isolation', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/phase1/materials?tenantId=ilk',
      headers: authHeader,
      payload: {
        name: 'Pintura Epóxica Roja',
        projectName: 'Artelcol - Bodega Resinas',
        containerCode: 'CONT-ART-04',
        unit: 'gal',
        quantity: 30,
        manufacturedAt: '2026-01-15T00:00:00.000Z',
        expiresAt: '2026-12-31T00:00:00.000Z',
        observations: 'Lote nuevo',
      },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json().material;
    expect(created.code).toMatch(/^LOT-/);
    expect(created.remainingQuantity).toBe(30);
    expect(created.tenantId).toBe('ilk');

    const crossPatch = await app.inject({
      method: 'PATCH',
      url: `/api/v1/phase1/materials/${created.id}?tenantId=cc`,
      headers: authHeader,
      payload: { remainingQuantity: 10 },
    });
    expect(crossPatch.statusCode).toBe(404);

    const patchRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/phase1/materials/${created.id}?tenantId=ilk`,
      headers: authHeader,
      payload: { remainingQuantity: 12, observations: 'Consumo parcial frente norte' },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().material.remainingQuantity).toBe(12);
    expect(patchRes.json().material.observations).toBe('Consumo parcial frente norte');

    const ccList = await app.inject({
      method: 'GET',
      url: '/api/v1/phase1/materials?tenantId=cc',
      headers: authHeader,
    });
    expect(ccList.statusCode).toBe(200);
    expect(ccList.json().materials.every((m: { tenantId: string }) => m.tenantId === 'cc')).toBe(
      true,
    );
  });

  it('supports project documents & projection with tenant isolation', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/phase1/documents?tenantId=cc',
      headers: authHeader,
      payload: {
        projectName: 'CC - Torre Residencial Bocagrande',
        docType: 'presupuesto',
        title: 'Proyección Acabados Pisos 8-12',
        url: 'https://docs.cc.example/acabados.xlsx',
        budgetCop: 320000000,
        spentCop: 110000000,
        progressPct: 35,
        plannedDays: 90,
        elapsedDays: 30,
        notes: 'Sin desviaciones',
      },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json().document;
    expect(created.tenantId).toBe('cc');
    expect(created.budgetCop).toBe(320000000);
    expect(created.progressPct).toBe(35);

    const ccDocs = await app.inject({
      method: 'GET',
      url: '/api/v1/phase1/documents?tenantId=cc',
      headers: authHeader,
    });
    expect(ccDocs.statusCode).toBe(200);
    expect(ccDocs.json().documents.some((d: { id: string }) => d.id === created.id)).toBe(true);
    expect(ccDocs.json().documents.every((d: { tenantId: string }) => d.tenantId === 'cc')).toBe(
      true,
    );

    const ilkDocs = await app.inject({
      method: 'GET',
      url: '/api/v1/phase1/documents?tenantId=ilk',
      headers: authHeader,
    });
    expect(ilkDocs.statusCode).toBe(200);
    expect(ilkDocs.json().documents.some((d: { id: string }) => d.id === created.id)).toBe(false);
    expect(ilkDocs.json().documents.length).toBeGreaterThanOrEqual(4);
  });
});
