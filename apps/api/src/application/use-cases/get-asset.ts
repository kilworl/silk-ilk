import { parseAssetQr, type Asset } from '../../domain/asset/asset.js';
import type { MovementType } from '../../domain/movement/movement.js';
import {
  allowedMovementTypes,
  type MovementTypeDefinition,
} from '../../domain/movement/movement-type.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../../domain/shared/errors.js';
import type { AssetRepository, UserProjectsRepository } from '../ports/repositories.js';
import type { Actor } from '../ports/services.js';
import type { MovementTypeCatalog } from '../services/movement-type-catalog.js';
import { authorize } from './authorize.js';

export interface AssetDetail {
  asset: Asset;
  /** Códigos permitidos (compatibles con clientes anteriores). */
  allowedMovements: MovementType[];
  /** Definiciones completas: nombre y requisitos, para armar el formulario. */
  allowedMovementTypes: MovementTypeDefinition[];
}

export class GetAssetUseCase {
  constructor(
    private readonly assets: AssetRepository,
    private readonly types: MovementTypeCatalog,
    private readonly userProjects?: UserProjectsRepository,
  ) {}

  async byId(actor: Actor, id: string): Promise<AssetDetail> {
    authorize(actor, 'asset:read');
    return this.toDetail(actor, await this.assets.findById(id));
  }

  /** Resuelve el contenido escaneado de un QR (código plano o `silk://asset/...`). */
  async byQr(actor: Actor, raw: string): Promise<AssetDetail> {
    authorize(actor, 'asset:read');
    const code = parseAssetQr(raw);
    if (!code) throw new ValidationError('El QR no corresponde a un activo SILK.');
    return this.toDetail(actor, await this.assets.findByCode(code));
  }

  private async toDetail(actor: Actor, asset: Asset | null): Promise<AssetDetail> {
    if (!asset) throw new NotFoundError('Activo no encontrado.');
    if (actor.role === 'cliente' && this.userProjects) {
      const assigned = await this.userProjects.listProjectIds(actor.id);
      if (
        assigned.length > 0 &&
        (!asset.currentProjectId || !assigned.includes(asset.currentProjectId))
      ) {
        throw new ForbiddenError('No tienes acceso a los activos de este proyecto.');
      }
    }
    const allowed = allowedMovementTypes(await this.types.list(), asset.status);
    return {
      asset,
      allowedMovements: allowed.map((t) => t.code),
      allowedMovementTypes: allowed,
    };
  }
}
