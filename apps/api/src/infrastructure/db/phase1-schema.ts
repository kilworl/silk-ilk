import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import {
  DELIVERY_STATUSES,
  TRANSPORT_VEHICLES,
  type GpsBreadcrumb,
} from '../../domain/delivery/delivery-tracking.js';
import {
  PURCHASE_DELIVERY_MODES,
  PURCHASE_ITEM_STATUSES,
  PURCHASE_ORDER_STATUSES,
} from '../../domain/purchase/purchase-order.js';
import { OWNERSHIP_TYPES } from '../../domain/rental/rental.js';
import { assets, projects, users } from './schema.js';

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
};

export const ownershipTypeEnum = pgEnum('ownership_type', OWNERSHIP_TYPES);
export const purchaseDeliveryModeEnum = pgEnum('purchase_delivery_mode', PURCHASE_DELIVERY_MODES);
export const purchaseOrderStatusEnum = pgEnum('purchase_order_status', PURCHASE_ORDER_STATUSES);
export const purchaseItemStatusEnum = pgEnum('purchase_item_status', PURCHASE_ITEM_STATUSES);
export const transportVehicleEnum = pgEnum('transport_vehicle', TRANSPORT_VEHICLES);
export const deliveryStatusEnum = pgEnum('delivery_status', DELIVERY_STATUSES);

/** Empresas / clientes aislados en arquitectura multi-tenant. */
export const tenants = pgTable(
  'tenants',
  {
    id: uuid('id').primaryKey(),
    slug: varchar('slug', { length: 64 }).notNull().unique(),
    name: varchar('name', { length: 160 }).notNull(),
    taxId: varchar('tax_id', { length: 40 }),
    plan: varchar('plan', { length: 40 }).notNull().default('standard'),
    active: boolean('active').notNull().default(true),
    ...timestamps,
  },
  (t) => [index('tenants_active_idx').on(t.active)],
);

/** Control de equipos propios vs alquilados (andamios, herramientas, montacargas). */
export const assetRentals = pgTable(
  'asset_rentals',
  {
    id: uuid('id').primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id),
    assetId: uuid('asset_id')
      .notNull()
      .references(() => assets.id),
    ownershipType: ownershipTypeEnum('ownership_type').notNull(),
    providerName: varchar('provider_name', { length: 160 }),
    hourlyRate: numeric('hourly_rate', { precision: 12, scale: 2 }).notNull().default('0'),
    minHours: doublePrecision('min_hours').notNull().default(0),
    maxHours: doublePrecision('max_hours'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    returnedAt: timestamp('returned_at', { withTimezone: true }),
    notes: text('notes'),
    ...timestamps,
  },
  (t) => [
    index('asset_rentals_tenant_idx').on(t.tenantId),
    index('asset_rentals_asset_idx').on(t.tenantId, t.assetId),
    index('asset_rentals_active_idx').on(t.tenantId, t.returnedAt),
  ],
);

/** Órdenes de compra con flujo Compras -> Almacenista / Frente de obra. */
export const purchaseOrders = pgTable(
  'purchase_orders',
  {
    id: uuid('id').primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id),
    orderNumber: varchar('order_number', { length: 40 }).notNull(),
    projectId: uuid('project_id').references(() => projects.id),
    supplierName: varchar('supplier_name', { length: 160 }).notNull(),
    deliveryMode: purchaseDeliveryModeEnum('delivery_mode').notNull(),
    status: purchaseOrderStatusEnum('status').notNull().default('abierta'),
    createdById: uuid('created_by_id')
      .notNull()
      .references(() => users.id),
    receiverName: varchar('receiver_name', { length: 120 }),
    signatureDataUrl: text('signature_data_url'),
    photoKeys: varchar('photo_keys', { length: 240 }).array().notNull().default([]),
    receivedAt: timestamp('received_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('purchase_orders_tenant_number_uidx').on(t.tenantId, t.orderNumber),
    index('purchase_orders_tenant_status_idx').on(t.tenantId, t.status),
    index('purchase_orders_project_idx').on(t.tenantId, t.projectId),
  ],
);

/** Ítems y checklist de recepción de una orden de compra. */
export const purchaseOrderItems = pgTable(
  'purchase_order_items',
  {
    id: uuid('id').primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id),
    purchaseOrderId: uuid('purchase_order_id')
      .notNull()
      .references(() => purchaseOrders.id),
    sku: varchar('sku', { length: 60 }),
    description: varchar('description', { length: 240 }).notNull(),
    unit: varchar('unit', { length: 30 }).notNull(),
    orderedQty: doublePrecision('ordered_qty').notNull(),
    receivedQty: doublePrecision('received_qty').notNull().default(0),
    status: purchaseItemStatusEnum('status').notNull().default('pendiente'),
    notes: text('notes'),
    ...timestamps,
  },
  (t) => [
    index('purchase_order_items_tenant_idx').on(t.tenantId),
    index('purchase_order_items_order_idx').on(t.purchaseOrderId),
  ],
);

/** Lotes de materiales de obra y sobrantes por contenedor / proyecto. */
export const materialBatches = pgTable(
  'material_batches',
  {
    id: uuid('id').primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id),
    materialCode: varchar('material_code', { length: 60 }).notNull(),
    materialName: varchar('material_name', { length: 160 }).notNull(),
    lotNumber: varchar('lot_number', { length: 80 }),
    manufacturedAt: timestamp('manufactured_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    quantity: doublePrecision('quantity').notNull(),
    remainingQuantity: doublePrecision('remaining_quantity').notNull(),
    unit: varchar('unit', { length: 30 }).notNull(),
    containerCode: varchar('container_code', { length: 60 }),
    projectId: uuid('project_id').references(() => projects.id),
    observations: text('observations'),
    ...timestamps,
  },
  (t) => [
    index('material_batches_tenant_code_idx').on(t.tenantId, t.materialCode),
    index('material_batches_expires_idx').on(t.tenantId, t.expiresAt),
    index('material_batches_project_idx').on(t.tenantId, t.projectId),
    index('material_batches_container_idx').on(t.tenantId, t.containerCode),
  ],
);

/** Despachos logísticos (SLA Mamonal, corte semanal, vehículo y rastreo GPS temporal). */
export const deliveries = pgTable(
  'deliveries',
  {
    id: uuid('id').primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id),
    projectId: uuid('project_id').references(() => projects.id),
    purchaseOrderId: uuid('purchase_order_id').references(() => purchaseOrders.id),
    vehicleType: transportVehicleEnum('vehicle_type').notNull(),
    status: deliveryStatusEnum('status').notNull().default('programado'),
    driverName: varchar('driver_name', { length: 120 }),
    driverPhone: varchar('driver_phone', { length: 40 }),
    originZone: varchar('origin_zone', { length: 120 }).notNull().default('Mamonal'),
    destinationName: varchar('destination_name', { length: 160 }).notNull(),
    orderedAt: timestamp('ordered_at', { withTimezone: true }).notNull(),
    scheduledDispatchAt: timestamp('scheduled_dispatch_at', { withTimezone: true }).notNull(),
    dispatchedAt: timestamp('dispatched_at', { withTimezone: true }),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    trackingToken: varchar('tracking_token', { length: 128 }).unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    gpsBreadcrumbs: jsonb('gps_breadcrumbs').notNull().default([]).$type<GpsBreadcrumb[]>(),
    ...timestamps,
  },
  (t) => [
    index('deliveries_tenant_status_idx').on(t.tenantId, t.status),
    index('deliveries_project_idx').on(t.tenantId, t.projectId),
    index('deliveries_scheduled_idx').on(t.tenantId, t.scheduledDispatchAt),
  ],
);

/** Repositorio documental por proyecto (planos, certificados, permisos, fichas técnicas). */
export const projectDocuments = pgTable(
  'project_documents',
  {
    id: uuid('id').primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id),
    category: varchar('category', { length: 60 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    fileKey: varchar('file_key', { length: 240 }).notNull(),
    contentType: varchar('content_type', { length: 80 }).notNull(),
    byteSize: integer('byte_size').notNull(),
    uploadedById: uuid('uploaded_by_id')
      .notNull()
      .references(() => users.id),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index('project_documents_tenant_project_idx').on(t.tenantId, t.projectId),
    index('project_documents_category_idx').on(t.tenantId, t.category),
  ],
);
