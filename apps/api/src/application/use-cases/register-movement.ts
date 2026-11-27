import {
  planMovement,
  type Movement,
  type MovementRequest,
} from '../../domain/movement/movement.js';
import { NotFoundError, ValidationError } from '../../domain/shared/errors.js';
import type {
  AssetRepository,
  MovementRepository,
  ProjectRepository,
  UserRepository,
} from '../ports/repositories.js';
import type { Actor, Clock, IdGenerator } from '../ports/services.js';
import { authorize } from './authorize.js';

export interface RegisterMovementInput extends MovementRequest {
  assetId: string;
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

    const planned = planMovement(
      asset,
      input,
      { movementId: this.ids.next(), performedById: actor.id },
      this.clock.now(),
    );
    await this.movements.record(planned.movement, planned.asset, asset.version);
    return { movement: planned.movement, duplicate: false };
  }
}
