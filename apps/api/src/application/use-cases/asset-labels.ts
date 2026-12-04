import type { AssetStatus, AssetType } from '../../domain/asset/asset.js';

export const ASSET_TYPE_LABEL: Record<AssetType, string> = {
  herramienta: 'Herramienta',
  equipo: 'Equipo',
  andamio: 'Andamio',
  componente: 'Componente',
};

export const ASSET_STATUS_LABEL: Record<AssetStatus, string> = {
  disponible: 'Disponible',
  en_uso: 'En uso',
  prestado: 'Prestado',
  mantenimiento: 'Mantenimiento',
  danado: 'Dañado',
  perdido: 'Perdido',
  baja: 'De baja',
};
