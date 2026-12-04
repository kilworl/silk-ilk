import { parseAssetQr, type Asset } from '../../domain/asset/asset.js';
import type { MovementType } from '../../domain/movement/movement.js';
import {
  allowedMovementTypes,
  type MovementTypeDefinition,
} from '../../domain/movement/movement-type.js';
import { NotFoundError, ValidationError } from '../../domain/shared/errors.js';
import type { AssetRepository } from '../ports/repositories.js';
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
  ) {}

  async byId(actor: Actor, id: string): Promise<AssetDetail> {
    authorize(actor, 'asset:read');
    return this.toDetail(await this.assets.findById(id));
  }

  /** Resuelve el contenido escaneado de un QR (código plano o `silk://asset/...`). */
  async byQr(actor: Actor, raw: string): Promise<AssetDetail> {
    authorize(actor, 'asset:read');
    const code = parseAssetQr(raw);
    if (!code) throw new ValidationError('El QR no corresponde a un activo SILK.');
    return this.toDetail(await this.assets.findByCode(code));
  }

  private async toDetail(asset: Asset | null): Promise<AssetDetail> {
    if (!asset) throw new NotFoundError('Activo no encontrado.');
    const allowed = allowedMovementTypes(await this.types.list(), asset.status);
    return {
      asset,
      allowedMovements: allowed.map((t) => t.code),
      allowedMovementTypes: allowed,
    };
  }
}
