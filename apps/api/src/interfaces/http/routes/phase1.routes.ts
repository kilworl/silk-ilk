import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { NotFoundError } from '../../../domain/shared/errors.js';
import type { NotificationsStore } from '../../../infrastructure/repositories/notifications-store.js';
import type { Phase1OperationsStore } from '../../../infrastructure/repositories/phase1-operations-store.js';
import { authenticate, requirePermission } from '../plugins/auth.js';

const TenantQuery = z.object({
  tenantId: z.string().trim().min(1).max(60).optional(),
});

const IdParams = z.object({
  id: z.string().trim().min(1).max(128),
});

const CreateRentalBody = z.object({
  tenantId: z.string().trim().min(1).max(60).optional(),
  assetName: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(120),
  ownershipType: z.string().trim().min(1).max(60),
  providerName: z.string().trim().max(200).nullable().optional(),
  projectName: z.string().trim().min(1).max(200),
  hourlyRate: z.number().finite().min(0).optional(),
  minHours: z.number().finite().min(0).optional(),
  maxHours: z.number().finite().min(0).optional(),
  status: z.string().trim().min(1).max(60).optional(),
  startedAt: z.string().datetime().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

const UpdateRentalBody = z.object({
  assetName: z.string().trim().min(1).max(200).optional(),
  category: z.string().trim().min(1).max(120).optional(),
  ownershipType: z.string().trim().min(1).max(60).optional(),
  providerName: z.string().trim().max(200).nullable().optional(),
  projectName: z.string().trim().min(1).max(200).optional(),
  hourlyRate: z.number().finite().min(0).optional(),
  minHours: z.number().finite().min(0).optional(),
  maxHours: z.number().finite().min(0).optional(),
  status: z.string().trim().min(1).max(60).optional(),
  returnedAt: z.string().datetime().nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

const PurchaseItemSchema = z.object({
  name: z.string().trim().min(1).max(200),
  unit: z.string().trim().min(1).max(40).default('und'),
  expectedQty: z.number().finite().min(0),
  receivedQty: z.number().finite().min(0).default(0),
  checked: z.boolean().default(false),
});

const CreatePurchaseBody = z.object({
  tenantId: z.string().trim().min(1).max(60).optional(),
  code: z.string().trim().min(1).max(60).optional(),
  projectName: z.string().trim().min(1).max(200),
  supplierName: z.string().trim().min(1).max(200),
  deliveryMode: z.string().trim().min(1).max(60).optional(),
  buyerName: z.string().trim().min(1).max(160),
  receiverName: z.string().trim().max(160).nullable().optional(),
  status: z.string().trim().min(1).max(60).optional(),
  items: z.array(PurchaseItemSchema).max(200).optional(),
  photoUrls: z.array(z.string().trim().max(2000)).max(50).optional(),
  signatureDataUrl: z.string().trim().max(500000).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

const UpdatePurchaseBody = z.object({
  projectName: z.string().trim().min(1).max(200).optional(),
  supplierName: z.string().trim().min(1).max(200).optional(),
  deliveryMode: z.string().trim().min(1).max(60).optional(),
  buyerName: z.string().trim().min(1).max(160).optional(),
  receiverName: z.string().trim().max(160).nullable().optional(),
  status: z.string().trim().min(1).max(60).optional(),
  items: z.array(PurchaseItemSchema).max(200).optional(),
  photoUrls: z.array(z.string().trim().max(2000)).max(50).optional(),
  signatureDataUrl: z.string().trim().max(500000).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  closedAt: z.string().datetime().nullable().optional(),
});

const CreateMaterialBody = z.object({
  tenantId: z.string().trim().min(1).max(60).optional(),
  code: z.string().trim().min(1).max(60).optional(),
  name: z.string().trim().min(1).max(200),
  projectName: z.string().trim().min(1).max(200),
  containerCode: z.string().trim().min(1).max(80),
  unit: z.string().trim().min(1).max(40).optional(),
  quantity: z.number().finite().min(0),
  remainingQuantity: z.number().finite().min(0).optional(),
  manufacturedAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
  observations: z.string().trim().max(2000).nullable().optional(),
});

const UpdateMaterialBody = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  projectName: z.string().trim().min(1).max(200).optional(),
  containerCode: z.string().trim().min(1).max(80).optional(),
  unit: z.string().trim().min(1).max(40).optional(),
  quantity: z.number().finite().min(0).optional(),
  remainingQuantity: z.number().finite().min(0).optional(),
  manufacturedAt: z.string().datetime().optional(),
  expiresAt: z.string().datetime().optional(),
  observations: z.string().trim().max(2000).nullable().optional(),
});

const CreateDocumentBody = z.object({
  tenantId: z.string().trim().min(1).max(60).optional(),
  projectName: z.string().trim().min(1).max(200),
  docType: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(240),
  url: z.string().trim().max(2000).nullable().optional(),
  budgetCop: z.number().finite().min(0).optional(),
  spentCop: z.number().finite().min(0).optional(),
  progressPct: z.number().int().min(0).max(100).optional(),
  plannedDays: z.number().int().min(1).max(3650).optional(),
  elapsedDays: z.number().int().min(0).max(3650).optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const phase1Routes =
  (store: Phase1OperationsStore, notificationsStore?: NotificationsStore) =>
  async (app: FastifyInstance) => {
    // Rentals
    app.get(
      '/rentals',
      { preHandler: [authenticate, requirePermission('rental:read')] },
      async (request) => {
        const { tenantId = 'ilk' } = TenantQuery.parse(request.query);
        return { rentals: await store.listRentals(tenantId) };
      },
    );

    app.post(
      '/rentals',
      { preHandler: [authenticate, requirePermission('rental:manage')] },
      async (request, reply) => {
        const query = TenantQuery.parse(request.query);
        const body = CreateRentalBody.parse(request.body);
        const tenantId = query.tenantId ?? body.tenantId ?? 'ilk';
        const rental = await store.createRental({ ...body, tenantId });

        if (notificationsStore) {
          await notificationsStore.createNotification({
            tenantId,
            category: 'rentals',
            severity: 'info',
            title: '🏗️ Alquiler registrado',
            message: `${rental.assetName} (${rental.ownershipType}) asignado a ${rental.projectName}.`,
            targetRoles: ['admin', 'bodega', 'campo'],
            actorName: request.user.name,
            entityId: rental.id,
          });
        }

        return reply.status(201).send({ rental });
      },
    );

    app.patch(
      '/rentals/:id',
      { preHandler: [authenticate, requirePermission('rental:manage')] },
      async (request) => {
        const { id } = IdParams.parse(request.params);
        const { tenantId = 'ilk' } = TenantQuery.parse(request.query);
        const body = UpdateRentalBody.parse(request.body ?? {});
        const rental = await store.updateRental(id, tenantId, body);
        if (!rental) {
          throw new NotFoundError('Alquiler no encontrado.');
        }

        if (notificationsStore) {
          await notificationsStore.createNotification({
            tenantId,
            category: 'rentals',
            severity: rental.status === 'devuelto' ? 'success' : 'info',
            title: '🏗️ Alquiler actualizado',
            message: `${rental.assetName} en ${rental.projectName} · estado: ${rental.status}.`,
            targetRoles: ['admin', 'bodega', 'campo'],
            actorName: request.user.name,
            entityId: rental.id,
          });
        }

        return { rental };
      },
    );

    // Direct Purchases + Checklist + Signature
    app.get(
      '/purchases',
      { preHandler: [authenticate, requirePermission('purchase:read')] },
      async (request) => {
        const { tenantId = 'ilk' } = TenantQuery.parse(request.query);
        return { purchases: await store.listPurchases(tenantId) };
      },
    );

    app.post(
      '/purchases',
      { preHandler: [authenticate, requirePermission('purchase:manage')] },
      async (request, reply) => {
        const query = TenantQuery.parse(request.query);
        const body = CreatePurchaseBody.parse(request.body);
        const tenantId = query.tenantId ?? body.tenantId ?? 'ilk';
        const purchase = await store.createPurchase({ ...body, tenantId });

        if (notificationsStore) {
          const isClosed = purchase.status === 'cerrado';
          await notificationsStore.createNotification({
            tenantId,
            category: 'purchases',
            severity: isClosed ? 'success' : 'info',
            title: isClosed ? '✅ Recibido completo y firmado' : '📦 Compra directa registrada',
            message: `${purchase.code} · ${purchase.supplierName} para ${purchase.projectName} (${purchase.items.length} ítems).`,
            targetRoles: isClosed
              ? ['admin', 'bodega', 'campo', 'cliente']
              : ['admin', 'bodega', 'campo'],
            actorName: request.user.name,
            entityId: purchase.id,
          });
        }

        return reply.status(201).send({ purchase });
      },
    );

    app.patch(
      '/purchases/:id',
      { preHandler: [authenticate, requirePermission('purchase:manage')] },
      async (request) => {
        const { id } = IdParams.parse(request.params);
        const { tenantId = 'ilk' } = TenantQuery.parse(request.query);
        const body = UpdatePurchaseBody.parse(request.body ?? {});
        const purchase = await store.updatePurchase(id, tenantId, body);
        if (!purchase) {
          throw new NotFoundError('Orden de compra no encontrada.');
        }

        if (notificationsStore) {
          const isClosed = purchase.status === 'cerrado';
          await notificationsStore.createNotification({
            tenantId,
            category: 'purchases',
            severity: isClosed ? 'success' : 'info',
            title: isClosed
              ? '✅ Recibido completo y firmado'
              : '📦 Checklist de compra actualizado',
            message: `${purchase.code} · ${purchase.supplierName} en ${purchase.projectName} · estado: ${purchase.status}.`,
            targetRoles: isClosed
              ? ['admin', 'bodega', 'campo', 'cliente']
              : ['admin', 'bodega', 'campo'],
            actorName: request.user.name,
            entityId: purchase.id,
          });
        }

        return { purchase };
      },
    );

    // Materials & Expiry
    app.get(
      '/materials',
      { preHandler: [authenticate, requirePermission('material:read')] },
      async (request) => {
        const { tenantId = 'ilk' } = TenantQuery.parse(request.query);
        return { materials: await store.listMaterials(tenantId) };
      },
    );

    app.post(
      '/materials',
      { preHandler: [authenticate, requirePermission('material:manage')] },
      async (request, reply) => {
        const query = TenantQuery.parse(request.query);
        const body = CreateMaterialBody.parse(request.body);
        const tenantId = query.tenantId ?? body.tenantId ?? 'ilk';
        const material = await store.createMaterial({ ...body, tenantId });

        if (notificationsStore) {
          await notificationsStore.createNotification({
            tenantId,
            category: 'materials',
            severity: 'info',
            title: '🧪 Material / sobrante registrado',
            message: `${material.name} (${material.containerCode}) · ${material.remainingQuantity} ${material.unit} en ${material.projectName}.`,
            targetRoles: ['admin', 'bodega', 'campo'],
            actorName: request.user.name,
            entityId: material.id,
          });
        }

        return reply.status(201).send({ material });
      },
    );

    app.patch(
      '/materials/:id',
      { preHandler: [authenticate, requirePermission('material:manage')] },
      async (request) => {
        const { id } = IdParams.parse(request.params);
        const { tenantId = 'ilk' } = TenantQuery.parse(request.query);
        const body = UpdateMaterialBody.parse(request.body ?? {});
        const material = await store.updateMaterial(id, tenantId, body);
        if (!material) {
          throw new NotFoundError('Lote de material no encontrado.');
        }

        if (notificationsStore) {
          await notificationsStore.createNotification({
            tenantId,
            category: 'materials',
            severity: 'info',
            title: '🧪 Material / sobrante actualizado',
            message: `${material.name} (${material.containerCode}) · remanente: ${material.remainingQuantity} ${material.unit} en ${material.projectName}.`,
            targetRoles: ['admin', 'bodega', 'campo'],
            actorName: request.user.name,
            entityId: material.id,
          });
        }

        return { material };
      },
    );

    // Project Documents & Projection
    app.get(
      '/documents',
      { preHandler: [authenticate, requirePermission('document:read')] },
      async (request) => {
        const { tenantId = 'ilk' } = TenantQuery.parse(request.query);
        return { documents: await store.listDocuments(tenantId) };
      },
    );

    app.post(
      '/documents',
      { preHandler: [authenticate, requirePermission('document:manage')] },
      async (request, reply) => {
        const query = TenantQuery.parse(request.query);
        const body = CreateDocumentBody.parse(request.body);
        const tenantId = query.tenantId ?? body.tenantId ?? 'ilk';
        const document = await store.createDocument({ ...body, tenantId });

        if (notificationsStore) {
          await notificationsStore.createNotification({
            tenantId,
            category: 'documents',
            severity: 'info',
            title: '📄 Nuevo documento de obra registrado',
            message: `${document.title} (${document.docType}) en ${document.projectName}.`,
            targetRoles: ['admin', 'bodega', 'campo', 'cliente'],
            actorName: request.user.name,
            entityId: document.id,
          });
        }

        return reply.status(201).send({ document });
      },
    );
  };
