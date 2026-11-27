import { parseAssetQr, type Asset } from '../../domain/asset/asset.js';
import { allowedMovements, type MovementType } from '../../domain/movement/movement.js';
import { NotFoundError, ValidationError } from '../../domain/shared/errors.js';
import type { AssetRepository } from '../ports/repositories.js';
import type { Actor } from '../ports/services.js';
import { authorize } from './authorize.js';

export interface AssetDetail {
  asset: Asset;
  allowedMovements: MovementType[];
}

export class GetAssetUseCase {
  constructor(private readonly assets: AssetRepository) {}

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

  private toDetail(asset: Asset | null): AssetDetail {
    if (!asset) throw new NotFoundError('Activo no encontrado.');
    return { asset, allowedMovements: allowedMovements(asset.status) };
  }
}
