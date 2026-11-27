import { ASSET_TYPE_LABEL, assetQrPayload, type Asset } from '@/domain/asset';
import type { QrEncoder } from '../ports/gateways';

export interface QrLabel {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  svg: string;
}

/** Genera las etiquetas QR (una por activo) listas para imprimir en lote. */
export const buildQrLabels = async (deps: { qr: QrEncoder }, assets: Asset[]): Promise<QrLabel[]> =>
  Promise.all(
    assets.map(async (asset) => ({
      id: asset.id,
      code: asset.code,
      title: asset.name,
      subtitle: [ASSET_TYPE_LABEL[asset.type], asset.brand, asset.serial]
        .filter(Boolean)
        .join(' · '),
      svg: await deps.qr.toSvg(assetQrPayload(asset.code)),
    })),
  );
