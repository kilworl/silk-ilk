import {
  applyMovementTypePatch,
  BUILT_IN_CODES,
  createMovementType,
  type MovementTypeDefinition,
  type MovementTypePatch,
  type NewMovementTypeProps,
} from '../../domain/movement/movement-type.js';
import { ConflictError, NotFoundError, ValidationError } from '../../domain/shared/errors.js';
import type { MovementTypeRepository } from '../ports/repositories.js';
import type { Actor, IdGenerator } from '../ports/services.js';
import type { AuditTrail } from '../services/audit-trail.js';
import type { MovementTypeCatalog } from '../services/movement-type-catalog.js';
import { authorize } from './authorize.js';

/** Cualquier usuario autenticado puede leer las definiciones (las necesitan los formularios). */
export class ListMovementTypesUseCase {
  constructor(private readonly catalog: MovementTypeCatalog) {}

  execute(actor: Actor): Promise<MovementTypeDefinition[]> {
    authorize(actor, 'asset:read');
    return this.catalog.list();
  }
}

export class CreateMovementTypeUseCase {
  constructor(
    private readonly types: MovementTypeRepository,
    private readonly ids: IdGenerator,
    private readonly audit: AuditTrail,
  ) {}

  async execute(actor: Actor, props: NewMovementTypeProps): Promise<MovementTypeDefinition> {
    authorize(actor, 'movementType:manage');
    const type = createMovementType(this.ids.next(), props);
    if (await this.types.findByCode(type.code)) {
      throw new ConflictError(`Ya existe un tipo de movimiento con código ${type.code}.`);
    }
    await this.types.create(type);
    await this.audit.record(actor, {
      action: 'movement_type.create',
      entityType: 'movement_type',
      entityId: type.id,
      after: type,
    });
    return type;
  }
}

export class UpdateMovementTypeUseCase {
  constructor(
    private readonly types: MovementTypeRepository,
    private readonly audit: AuditTrail,
  ) {}

  async execute(
    actor: Actor,
    id: string,
    patch: MovementTypePatch,
  ): Promise<MovementTypeDefinition> {
    authorize(actor, 'movementType:manage');
    if (BUILT_IN_CODES.includes(id)) {
      throw new ValidationError('Los tipos del sistema no se pueden modificar.');
    }
    const current = await this.types.findById(id);
    if (!current) throw new NotFoundError('Tipo de movimiento no encontrado.');
    const updated = applyMovementTypePatch(current, patch);
    await this.types.update(updated);
    await this.audit.record(actor, {
      action: 'movement_type.update',
      entityType: 'movement_type',
      entityId: id,
      before: current,
      after: updated,
    });
    return updated;
  }
}
