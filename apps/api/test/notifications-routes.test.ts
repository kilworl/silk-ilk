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
const CLIENTE_ID = '44444444-4444-4444-8444-444444444444';

describe('Notifications Engine (/api/v1/notifications)', () => {
  let app: FastifyInstance;
  let bodegaAuth: { authorization: string };
  let clienteAuth: { authorization: string };

  beforeAll(async () => {
    const assets = new InMemoryAssetRepository();
    const projects = new InMemoryProjectRepository();
    const users = new InMemoryUserRepository();
    users.items.set(
      BODEGA_ID,
      makeUser({ id: BODEGA_ID, role: 'bodega', name: 'Carlos Bodega', email: 'bodega@silk.test' }),
    );
    users.items.set(
      CLIENTE_ID,
      makeUser({
        id: CLIENTE_ID,
        role: 'cliente',
        name: 'Laura Cliente',
        email: 'cliente@silk.test',
      }),
    );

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

    const bodegaLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'bodega@silk.test', password: 'secreto123' },
    });
    expect(bodegaLogin.statusCode).toBe(200);
    bodegaAuth = { authorization: `Bearer ${bodegaLogin.json().token}` };

    const clienteLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'cliente@silk.test', password: 'secreto123' },
    });
    expect(clienteLogin.statusCode).toBe(200);
    clienteAuth = { authorization: `Bearer ${clienteLogin.json().token}` };
  });

  afterAll(() => app.close());

  it('rejects unauthenticated requests to notification endpoints', async () => {
    const listRes = await app.inject({ method: 'GET', url: '/api/v1/notifications' });
    expect(listRes.statusCode).toBe(401);

    const readAllRes = await app.inject({ method: 'POST', url: '/api/v1/notifications/read-all' });
    expect(readAllRes.statusCode).toBe(401);

    const readOneRes = await app.inject({
      method: 'POST',
      url: '/api/v1/notifications/some-id/read',
    });
    expect(readOneRes.statusCode).toBe(401);
  });

  it('auto-emits notifications on dispatch, GPS arriving/delivery, and purchase checklist completion, and supports marking read', async () => {
    // 1. Create dispatch with explicit purpose
    const dispatchRes = await app.inject({
      method: 'POST',
      url: '/api/v1/tracking/dispatches',
      headers: bodegaAuth,
      payload: {
        projectName: 'Torre Norte',
        driverName: 'Pedro Conductor',
        vehicle: 'Camioneta F150',
        purpose: 'mantenimiento',
        itemsSummary: '2x Compresor Atlas',
      },
    });
    expect(dispatchRes.statusCode).toBe(201);
    const dispatch = dispatchRes.json().dispatch;
    expect(dispatch.purpose).toBe('mantenimiento');

    // 2. Driver ping: llegando
    const arrivingRes = await app.inject({
      method: 'POST',
      url: `/api/v1/tracking/public/${dispatch.trackingToken}/ping`,
      payload: { lat: 4.65, lng: -74.06, status: 'llegando' },
    });
    expect(arrivingRes.statusCode).toBe(200);

    // 3. Driver ping: entregado
    const deliveredRes = await app.inject({
      method: 'POST',
      url: `/api/v1/tracking/public/${dispatch.trackingToken}/ping`,
      payload: {
        lat: 4.66,
        lng: -74.05,
        status: 'entregado',
        signatureDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      },
    });
    expect(deliveredRes.statusCode).toBe(200);

    // 4. Direct purchase created + closed with signature
    const createPurchaseRes = await app.inject({
      method: 'POST',
      url: '/api/v1/phase1/purchases',
      headers: bodegaAuth,
      payload: {
        projectName: 'Torre Norte',
        supplierName: 'Ferretería Central',
        buyerName: 'Carlos Bodega',
        items: [{ name: 'Cemento Gris', unit: 'bulto', expectedQty: 20, receivedQty: 0 }],
      },
    });
    expect(createPurchaseRes.statusCode).toBe(201);
    const purchase = createPurchaseRes.json().purchase;

    const closePurchaseRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/phase1/purchases/${purchase.id}`,
      headers: bodegaAuth,
      payload: {
        status: 'cerrado',
        receiverName: 'Ing. Obra',
        signatureDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      },
    });
    expect(closePurchaseRes.statusCode).toBe(200);

    // 5. Rental, material, and document events
    const rentalRes = await app.inject({
      method: 'POST',
      url: '/api/v1/phase1/rentals',
      headers: bodegaAuth,
      payload: {
        assetName: 'Retroexcavadora CAT',
        category: 'Maquinaria',
        ownershipType: 'alquilado',
        projectName: 'Torre Norte',
      },
    });
    expect(rentalRes.statusCode).toBe(201);

    const materialRes = await app.inject({
      method: 'POST',
      url: '/api/v1/phase1/materials',
      headers: bodegaAuth,
      payload: {
        name: 'Epóxico Sika',
        projectName: 'Torre Norte',
        containerCode: 'CAN-01',
        quantity: 10,
        manufacturedAt: '2026-01-01T00:00:00.000Z',
        expiresAt: '2027-01-01T00:00:00.000Z',
      },
    });
    expect(materialRes.statusCode).toBe(201);

    const docRes = await app.inject({
      method: 'POST',
      url: '/api/v1/phase1/documents',
      headers: bodegaAuth,
      payload: {
        projectName: 'Torre Norte',
        docType: 'acta',
        title: 'Acta de inicio Torre Norte',
      },
    });
    expect(docRes.statusCode).toBe(201);

    // Check notifications for bodega user (should see all 8 notifications)
    const bodegaList = await app.inject({
      method: 'GET',
      url: '/api/v1/notifications?tenantId=ilk',
      headers: bodegaAuth,
    });
    expect(bodegaList.statusCode).toBe(200);
    const bodegaData = bodegaList.json();
    expect(bodegaData.unreadCount).toBe(8);
    expect(bodegaData.notifications).toHaveLength(8);

    const titles = bodegaData.notifications.map((n: { title: string }) => n.title);
    expect(titles).toContain('🚚 Nuevo despacho (mantenimiento)');
    expect(titles).toContain('📍 Conductor llegando al frente');
    expect(titles).toContain('✅ Entrega recibida y firmada');
    expect(titles).toContain('✅ Recibido completo y firmado');
    expect(titles).toContain('🏗️ Alquiler registrado');
    expect(titles).toContain('🧪 Material / sobrante registrado');
    expect(titles).toContain('📄 Nuevo documento de obra registrado');

    // Check role filtering for cliente (should only see delivery, closed purchase, and document)
    const clienteList = await app.inject({
      method: 'GET',
      url: '/api/v1/notifications?tenantId=ilk',
      headers: clienteAuth,
    });
    expect(clienteList.statusCode).toBe(200);
    expect(clienteList.json().unreadCount).toBe(3);

    // Mark a single notification as read for bodega
    const firstId = bodegaData.notifications[0].id as string;
    const markOneRes = await app.inject({
      method: 'POST',
      url: `/api/v1/notifications/${firstId}/read`,
      headers: bodegaAuth,
    });
    expect(markOneRes.statusCode).toBe(200);
    expect(markOneRes.json()).toEqual({ ok: true });

    const afterOneRes = await app.inject({
      method: 'GET',
      url: '/api/v1/notifications?tenantId=ilk',
      headers: bodegaAuth,
    });
    expect(afterOneRes.json().unreadCount).toBe(7);
    const marked = afterOneRes.json().notifications.find((n: { id: string }) => n.id === firstId);
    expect(marked.read).toBe(true);

    // Nonexistent notification returns 404
    const missingRead = await app.inject({
      method: 'POST',
      url: '/api/v1/notifications/nonexistent-id/read',
      headers: bodegaAuth,
    });
    expect(missingRead.statusCode).toBe(404);

    // Mark all read for bodega
    const markAllRes = await app.inject({
      method: 'POST',
      url: '/api/v1/notifications/read-all?tenantId=ilk',
      headers: bodegaAuth,
    });
    expect(markAllRes.statusCode).toBe(200);
    expect(markAllRes.json()).toEqual({ ok: true, updated: 7 });

    const afterAllRes = await app.inject({
      method: 'GET',
      url: '/api/v1/notifications?tenantId=ilk',
      headers: bodegaAuth,
    });
    expect(afterAllRes.json().unreadCount).toBe(0);
    expect(afterAllRes.json().notifications.every((n: { read: boolean }) => n.read === true)).toBe(
      true,
    );

    // Cliente's unreadCount is unaffected by bodega reading theirs
    const clienteAfterRes = await app.inject({
      method: 'GET',
      url: '/api/v1/notifications?tenantId=ilk',
      headers: clienteAuth,
    });
    expect(clienteAfterRes.json().unreadCount).toBe(3);
  });
});
