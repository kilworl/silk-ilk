import { z } from 'zod';
import { ASSET_STATUSES, ASSET_TYPES } from '../../domain/asset/asset.js';
import { AUDIT_ACTIONS, AUDIT_ENTITY_TYPES } from '../../domain/audit/audit-entry.js';
import { MOVEMENT_CODE_PATTERN } from '../../domain/movement/movement-type.js';
import { ROLES } from '../../domain/user/user.js';

const optionalText = (max: number) => z.string().trim().max(max).nullish();

export const LoginBody = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const AssetQuery = z.object({
  status: z.enum(ASSET_STATUSES).optional(),
  type: z.enum(ASSET_TYPES).optional(),
  projectId: z.string().uuid().optional(),
  responsibleId: z.string().uuid().optional(),
  q: z.string().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

export const CreateAssetBody = z.object({
  type: z.enum(ASSET_TYPES),
  name: z.string().min(3).max(120),
  brand: optionalText(80),
  serial: optionalText(80),
  location: optionalText(200),
});

export const IdParams = z.object({ id: z.string().uuid() });
export const QrParams = z.object({ code: z.string().min(1).max(120) });

export const MovementBody = z.object({
  clientId: z.string().uuid(),
  assetId: z.string().uuid(),
  type: z.string().regex(MOVEMENT_CODE_PATTERN, 'Tipo de movimiento inválido.'),
  projectId: z.string().uuid().nullish(),
  responsibleId: z.string().uuid().nullish(),
  location: optionalText(200),
  latitude: z.number().min(-90).max(90).nullish(),
  longitude: z.number().min(-180).max(180).nullish(),
  notes: optionalText(500),
  expectedReturnAt: z.coerce.date().nullish(),
  occurredAt: z.coerce.date(),
  photoKeys: z.array(z.string().min(1).max(240)).max(5).optional(),
});

const StatusEnum = z.enum(ASSET_STATUSES);

export const CreateMovementTypeBody = z.object({
  code: z.string().min(3).max(40),
  name: z.string().min(3).max(60),
  description: optionalText(300),
  fromStatuses: z.array(StatusEnum).min(1),
  toStatus: StatusEnum.nullable(),
  requiresProject: z.boolean().optional(),
  requiresResponsible: z.boolean().optional(),
  requiresPhotos: z.boolean().optional(),
});

export const UpdateMovementTypeBody = z.object({
  name: z.string().min(3).max(60).optional(),
  description: optionalText(300),
  fromStatuses: z.array(StatusEnum).min(1).optional(),
  toStatus: StatusEnum.nullable().optional(),
  requiresProject: z.boolean().optional(),
  requiresResponsible: z.boolean().optional(),
  requiresPhotos: z.boolean().optional(),
  active: z.boolean().optional(),
});

export const TypeIdParams = z.object({ id: z.string().min(1).max(60) });

export const SyncBody = z.object({
  movements: z.array(MovementBody).min(1).max(200),
});

export const CreateProjectBody = z.object({
  code: z.string().min(2).max(20),
  name: z.string().min(3).max(160),
  client: optionalText(160),
  location: optionalText(200),
});

export const UsersQuery = z.object({
  role: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(',') : undefined))
    .pipe(z.array(z.enum(ROLES)).optional()),
});

export const PresignBody = z.object({
  contentType: z.string().min(1).max(40),
  byteSize: z.coerce.number().int().positive(),
});

export const SignedObjectQuery = z.object({
  key: z.string().min(1).max(240),
  expires: z.coerce.number().int().positive(),
  sig: z.string().min(1),
  contentType: z.string().min(1).max(40).optional(),
});

export const ExportQuery = z.object({
  format: z.enum(['xlsx', 'pdf']),
  status: z.enum(ASSET_STATUSES).optional(),
  type: z.enum(ASSET_TYPES).optional(),
  projectId: z.string().uuid().optional(),
  q: z.string().max(80).optional(),
});

export const HistoryQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

export const UpdateProjectBody = z.object({
  name: z.string().min(3).max(160).optional(),
  client: optionalText(160),
  location: optionalText(200),
  active: z.boolean().optional(),
});

export const CreateUserBody = z.object({
  name: z.string().min(3).max(120),
  email: z.string().email(),
  role: z.enum(ROLES),
  password: z.string().min(8).max(120),
});

export const UpdateUserBody = z.object({
  name: z.string().min(3).max(120).optional(),
  role: z.enum(ROLES).optional(),
  active: z.boolean().optional(),
  password: z.string().min(8).max(120).optional(),
});

export const AdminListQuery = z.object({
  includeInactive: z
    .enum(['1', 'true', '0', 'false'])
    .optional()
    .transform((v) => v === '1' || v === 'true'),
});

const booleanFlag = z
  .enum(['1', 'true', '0', 'false'])
  .optional()
  .transform((v) => v === '1' || v === 'true');

export const ImportQuery = z.object({ dryRun: booleanFlag });

export const AuditQuery = z.object({
  actorId: z.string().uuid().optional(),
  action: z.enum(AUDIT_ACTIONS).optional(),
  entityType: z.enum(AUDIT_ENTITY_TYPES).optional(),
  entityId: z.string().uuid().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

export const MovementsQuery = z.object({
  type: z.string().regex(MOVEMENT_CODE_PATTERN).optional(),
  assetId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

export const MovementsExportQuery = MovementsQuery.omit({ limit: true, offset: true }).extend({
  format: z.enum(['xlsx', 'pdf']),
});
