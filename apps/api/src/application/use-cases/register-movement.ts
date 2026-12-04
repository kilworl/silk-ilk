import {
  planMovement,
  type Movement,
  type MovementRequest,
} from '../../domain/movement/movement.js';
import { assertEvidence, findMovementType } from '../../domain/movement/movement-type.js';
import { NotFoundError, ValidationError } from '../../domain/shared/errors.js';
import type {
  AssetRepository,
  MovementRepository,
  ProjectRepository,
  UserRepository,
} from '../ports/repositories.js';
import type {
  Actor,
  Clock,
  IdGenerator,
  ImageProcessor,
  ObjectStorage,
} from '../ports/services.js';
import { resolvePhotos } from './attach-photos.js';
import type { AuditTrail } from '../services/audit-trail.js';
import type { MovementTypeCatalog } from '../services/movement-type-catalog.js';
import { authorize } from './authorize.js';

export interface RegisterMovementInput extends MovementRequest {
  assetId: string;
  photoKeys?: string[];
}

export interface RegisterMovementResult {
  movement: Movement;
  /** true si el movimiento ya existía (reintento de sincronización). */
  duplicate: boolean;
}

export class RegisterMovementUseCase {
  constructor(
    private readonly assets: AssetRepository,
    private readonly movements: MovementRepository,
    private readonly projects: ProjectRepository,
    private readonly users: UserRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly audit: AuditTrail,
    private readonly types: MovementTypeCatalog,
    private readonly storage?: ObjectStorage,
    private readonly images?: ImageProcessor,
  ) {}

  async execute(actor: Actor, input: RegisterMovementInput): Promise<RegisterMovementResult> {
    authorize(actor, 'movement:create');

    // Idempotencia: el dispositivo puede reenviar la misma operación al recuperar señal.
    const existing = await this.movements.findByClientId(input.clientId);
    if (existing) return { movement: existing, duplicate: true };

    const asset = await this.assets.findById(input.assetId);
    if (!asset) throw new NotFoundError('Activo no encontrado.');

    if (input.projectId) {
      const project = await this.projects.findById(input.projectId);
      if (!project?.active) throw new ValidationError('El proyecto no existe o está inactivo.');
    }
    if (input.responsibleId) {
      const responsible = await this.users.findById(input.responsibleId);
      if (!responsible?.active)
        throw new ValidationError('El responsable no existe o está inactivo.');
    }

    const catalog = await this.types.list();
    const definition = findMovementType(catalog, input.type);
    if (definition?.active) assertEvidence(definition, input.photoKeys?.length ?? 0);

    const planned = planMovement(
      asset,
      input,
      { movementId: this.ids.next(), performedById: actor.id },
      this.clock.now(),
      catalog,
    );

    const photos =
      input.photoKeys?.length && this.storage && this.images
        ? await resolvePhotos(input.photoKeys, planned.movement.id, actor.id, {
            storage: this.storage,
            images: this.images,
            ids: this.ids,
          })
        : [];
    if (input.photoKeys?.length && (!this.storage || !this.images)) {
      throw new ValidationError('El almacenamiento de evidencias no está configurado.');
    }

    const movement = { ...planned.movement, photos };
    await this.movements.record(movement, planned.asset, asset.version, photos);
    // Un movimiento cambia dos cosas: crea el registro y muta el estado del activo.
    await this.audit.recordMany(actor, [
      {
        action: 'movement.create',
        entityType: 'movement',
        entityId: movement.id,
        after: { ...movement, photos: photos.map((p) => p.id) },
      },
      {
        action: 'movement.create',
        entityType: 'asset',
        entityId: asset.id,
        before: asset,
        after: planned.asset,
      },
    ]);
    return { movement, duplicate: false };
  }
}
