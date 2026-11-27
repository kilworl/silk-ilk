export const ASSET_TYPES = ['herramienta', 'equipo', 'andamio', 'componente'] as const;
export type AssetType = (typeof ASSET_TYPES)[number];

export const ASSET_STATUSES = ['disponible', 'en_uso', 'mantenimiento', 'baja'] as const;
export type AssetStatus = (typeof ASSET_STATUSES)[number];

export interface Asset {
  id: string;
  code: string;
  type: AssetType;
  name: string;
  brand: string | null;
  serial: string | null;
  status: AssetStatus;
  currentProjectId: string | null;
  currentResponsibleId: string | null;
  location: string | null;
  expectedReturnAt: string | null;
  lastMovementAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export const ASSET_TYPE_LABEL: Record<AssetType, string> = {
  herramienta: 'Herramienta',
  equipo: 'Equipo',
  andamio: 'Andamio',
  componente: 'Componente',
};

export const ASSET_STATUS_LABEL: Record<AssetStatus, string> = {
  disponible: 'Disponible',
  en_uso: 'En uso',
  mantenimiento: 'Mantenimiento',
  baja: 'De baja',
};

export type Tone = 'success' | 'info' | 'warning' | 'danger' | 'neutral';

export const ASSET_STATUS_TONE: Record<AssetStatus, Tone> = {
  disponible: 'success',
  en_uso: 'info',
  mantenimiento: 'warning',
  baja: 'neutral',
};

export const isAssetStatus = (value: unknown): value is AssetStatus =>
  typeof value === 'string' && (ASSET_STATUSES as readonly string[]).includes(value);

export const isAssetType = (value: unknown): value is AssetType =>
  typeof value === 'string' && (ASSET_TYPES as readonly string[]).includes(value);

/** Contenido que se imprime en el QR: URI estable que la app móvil sabe resolver. */
export const assetQrPayload = (code: string): string => `silk://asset/${code}`;
