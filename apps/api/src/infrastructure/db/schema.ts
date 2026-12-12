import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { ASSET_STATUSES, ASSET_TYPES, type AssetStatus } from '../../domain/asset/asset.js';
import type { DefectPin, Inspection360Frame } from '../../domain/asset/inspection-360.js';
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITY_TYPES,
  type AuditSnapshot,
} from '../../domain/audit/audit-entry.js';
import { ROLES } from '../../domain/user/user.js';

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
};

export const roleEnum = pgEnum('role', ROLES);
export const assetTypeEnum = pgEnum('asset_type', ASSET_TYPES);
export const assetStatusEnum = pgEnum('asset_status', ASSET_STATUSES);
export const auditActionEnum = pgEnum('audit_action', AUDIT_ACTIONS);
export const auditEntityEnum = pgEnum('audit_entity', AUDIT_ENTITY_TYPES);

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey(),
    name: varchar('name', { length: 120 }).notNull(),
    email: varchar('email', { length: 160 }).notNull().unique(),
    role: roleEnum('role').notNull(),
    passwordHash: text('password_hash').notNull(),
    active: boolean('active').notNull().default(true),
    permissions: text('permissions').array(),
    ...timestamps,
  },
  (t) => [index('users_role_active_idx').on(t.role, t.active)],
);

export const projects = pgTable(
  'projects',
  {
    id: uuid('id').primaryKey(),
    code: varchar('code', { length: 20 }).notNull().unique(),
    name: varchar('name', { length: 160 }).notNull(),
    client: varchar('client', { length: 160 }),
    location: varchar('location', { length: 200 }),
    active: boolean('active').notNull().default(true),
    ...timestamps,
  },
  (t) => [index('projects_active_idx').on(t.active)],
);

export const assetSequences = pgTable('asset_sequences', {
  type: assetTypeEnum('type').primaryKey(),
  value: integer('value').notNull(),
});

export const assets = pgTable(
  'assets',
  {
    id: uuid('id').primaryKey(),
    code: varchar('code', { length: 20 }).notNull().unique(),
    type: assetTypeEnum('type').notNull(),
    name: varchar('name', { length: 120 }).notNull(),
    brand: varchar('brand', { length: 80 }),
    serial: varchar('serial', { length: 80 }),
    status: assetStatusEnum('status').notNull(),
    currentProjectId: uuid('current_project_id').references(() => projects.id),
    currentResponsibleId: uuid('current_responsible_id').references(() => users.id),
    location: varchar('location', { length: 200 }),
    expectedReturnAt: timestamp('expected_return_at', { withTimezone: true }),
    lastMovementAt: timestamp('last_movement_at', { withTimezone: true }),
    version: integer('version').notNull().default(0),
    ...timestamps,
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('assets_status_idx').on(t.status),
    index('assets_project_idx').on(t.currentProjectId),
    index('assets_responsible_idx').on(t.currentResponsibleId),
    index('assets_type_status_idx').on(t.type, t.status),
    index('assets_updated_at_idx').on(t.updatedAt),
    index('assets_serial_upper_idx').on(sql`upper(${t.serial})`),
  ],
);

export const movements = pgTable(
  'movements',
  {
    id: uuid('id').primaryKey(),
    clientId: uuid('client_id').notNull().unique(),
    assetId: uuid('asset_id')
      .notNull()
      .references(() => assets.id),
    /** Código del tipo (del sistema o personalizado); sin enum para admitir tipos nuevos. */
    type: varchar('type', { length: 40 }).notNull(),
    fromStatus: assetStatusEnum('from_status').notNull(),
    toStatus: assetStatusEnum('to_status').notNull(),
    fromProjectId: uuid('from_project_id').references(() => projects.id),
    toProjectId: uuid('to_project_id').references(() => projects.id),
    responsibleId: uuid('responsible_id').references(() => users.id),
    performedById: uuid('performed_by_id')
      .notNull()
      .references(() => users.id),
    location: varchar('location', { length: 200 }),
    latitude: doublePrecision('latitude'),
    longitude: doublePrecision('longitude'),
    notes: text('notes'),
    expectedReturnAt: timestamp('expected_return_at', { withTimezone: true }),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('movements_asset_idx').on(t.assetId, t.occurredAt),
    index('movements_occurred_at_idx').on(t.occurredAt),
    index('movements_type_idx').on(t.type),
    index('movements_performed_by_idx').on(t.performedById),
  ],
);

/** Tipos de movimiento definidos por el administrador. Los del sistema viven en el dominio. */
export const movementTypes = pgTable(
  'movement_types',
  {
    id: uuid('id').primaryKey(),
    code: varchar('code', { length: 40 }).notNull().unique(),
    name: varchar('name', { length: 60 }).notNull(),
    description: varchar('description', { length: 300 }),
    fromStatuses: varchar('from_statuses', { length: 20 }).array().notNull().$type<AssetStatus[]>(),
    /** null = "sin cambio de estado". */
    toStatus: varchar('to_status', { length: 20 }).$type<AssetStatus>(),
    requiresProject: boolean('requires_project').notNull().default(false),
    requiresResponsible: boolean('requires_responsible').notNull().default(false),
    requiresPhotos: boolean('requires_photos').notNull().default(false),
    active: boolean('active').notNull().default(true),
    ...timestamps,
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('movement_types_active_idx').on(t.active)],
);

export const movementPhotos = pgTable(
  'movement_photos',
  {
    id: uuid('id').primaryKey(),
    movementId: uuid('movement_id')
      .notNull()
      .references(() => movements.id),
    objectKey: varchar('object_key', { length: 240 }).notNull(),
    thumbKey: varchar('thumb_key', { length: 240 }).notNull(),
    contentType: varchar('content_type', { length: 40 }).notNull(),
    byteSize: integer('byte_size').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('movement_photos_movement_idx').on(t.movementId)],
);

/** Bitácora de auditoría append-only: quién hizo qué, sobre qué entidad, antes/después. */
export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey(),
    actorId: uuid('actor_id')
      .notNull()
      .references(() => users.id),
    actorRole: roleEnum('actor_role').notNull(),
    action: auditActionEnum('action').notNull(),
    entityType: auditEntityEnum('entity_type').notNull(),
    entityId: uuid('entity_id').notNull(),
    before: jsonb('before').$type<AuditSnapshot>(),
    after: jsonb('after').$type<AuditSnapshot>(),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('audit_log_occurred_at_idx').on(t.occurredAt),
    index('audit_log_entity_idx').on(t.entityType, t.entityId, t.occurredAt),
    index('audit_log_actor_idx').on(t.actorId, t.occurredAt),
  ],
);

/** Configuración global de umbrales de alertas (editable por admin y bodega). */
export const alertSettings = pgTable('alert_settings', {
  id: varchar('id', { length: 24 }).primaryKey(),
  prolongedUseDays: integer('prolonged_use_days').notNull(),
  maintenanceDays: integer('maintenance_days').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** Inspección visual 360° (frames reales + pines de defectos) por activo. */
export const assetInspections360 = pgTable('asset_inspections_360', {
  assetId: uuid('asset_id')
    .primaryKey()
    .references(() => assets.id),
  frames: jsonb('frames').notNull().$type<Inspection360Frame[]>(),
  pins: jsonb('pins').notNull().$type<DefectPin[]>(),
  capturedById: uuid('captured_by_id').notNull(),
  capturedByName: varchar('captured_by_name', { length: 120 }).notNull(),
  capturedAt: timestamp('captured_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
