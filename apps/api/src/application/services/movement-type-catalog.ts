import {
  BUILT_IN_MOVEMENT_TYPES,
  findMovementType,
  type MovementTypeDefinition,
} from '../../domain/movement/movement-type.js';
import type { MovementTypeRepository } from '../ports/repositories.js';

/**
 * Catálogo unificado: tipos del sistema (código) + tipos personalizados (base de datos).
 * Es lo que consume la máquina de estados para validar cada movimiento.
 */
export class MovementTypeCatalog {
  constructor(private readonly custom: MovementTypeRepository) {}

  async list(): Promise<MovementTypeDefinition[]> {
    return [...BUILT_IN_MOVEMENT_TYPES, ...(await this.custom.listCustom())];
  }

  async get(code: string): Promise<MovementTypeDefinition | undefined> {
    return findMovementType(await this.list(), code);
  }
}
