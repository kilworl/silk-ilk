import { isAssetType } from '@/domain/asset';
import type { Asset } from '@/domain/asset';
import type { AssetGateway, NewAsset } from '../ports/gateways';

export type CreateAssetResult =
  { ok: true; asset: Asset } | { ok: false; errors: Partial<Record<keyof NewAsset, string>> };

const clean = (value: unknown): string | undefined => {
  const text = typeof value === 'string' ? value.trim() : '';
  return text.length ? text : undefined;
};

/** Valida en el cliente lo mínimo para dar feedback inmediato; la API es la fuente de verdad. */
export const validateNewAsset = (raw: Record<string, unknown>): CreateAssetResult | NewAsset => {
  const errors: Partial<Record<keyof NewAsset, string>> = {};
  const name = clean(raw.name);
  if (!isAssetType(raw.type)) errors.type = 'Selecciona un tipo de activo.';
  if (!name || name.length < 3) errors.name = 'Escribe un nombre de al menos 3 caracteres.';
  if (Object.keys(errors).length || !isAssetType(raw.type) || !name) return { ok: false, errors };
  return {
    type: raw.type,
    name,
    brand: clean(raw.brand),
    serial: clean(raw.serial),
    location: clean(raw.location),
  };
};

export const createAsset = async (
  deps: { assets: AssetGateway },
  raw: Record<string, unknown>,
): Promise<CreateAssetResult> => {
  const validated = validateNewAsset(raw);
  if ('ok' in validated) return validated;
  return { ok: true, asset: await deps.assets.create(validated) };
};
