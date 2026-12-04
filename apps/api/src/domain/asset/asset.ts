import { ValidationError } from '../shared/errors.js';

export const ASSET_TYPES = ['herramienta', 'equipo', 'andamio', 'componente'] as const;
export type AssetType = (typeof ASSET_TYPES)[number];

export const ASSET_STATUSES = [
  'disponible',
  'en_uso',
  'prestado',
  'mantenimiento',
  'danado',
  'perdido',
  'baja',
] as const;
export type AssetStatus = (typeof ASSET_STATUSES)[number];

/** Estados en los que el activo está "en manos de alguien" (proyecto y/o responsable). */
export const ASSIGNED_STATUSES: readonly AssetStatus[] = ['en_uso', 'prestado'];
export const isAssignedStatus = (status: AssetStatus): boolean =>
  ASSIGNED_STATUSES.includes(status);

/** Prefijo del código legible impreso en la etiqueta QR. */
export const ASSET_CODE_PREFIX: Record<AssetType, string> = {
  herramienta: 'HER',
  equipo: 'EQP',
  andamio: 'AND',
  componente: 'COM',
};

export interface Asset {
  id: string;
  /** Código único legible (p. ej. AND-000123). Es el contenido del QR. */
  code: string;
  type: AssetType;
  name: string;
  brand: string | null;
  serial: string | null;
  status: AssetStatus;
  currentProjectId: string | null;
  currentResponsibleId: string | null;
  location: string | null;
  expectedReturnAt: Date | null;
  lastMovementAt: Date | null;
  /** Control de concurrencia optimista: se incrementa en cada movimiento. */
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewAssetProps {
  type: AssetType;
  name: string;
  brand?: string | null;
  serial?: string | null;
  location?: string | null;
}

export const formatAssetCode = (type: AssetType, sequence: number): string => {
  if (!Number.isInteger(sequence) || sequence < 1) {
    throw new ValidationError('La secuencia del código debe ser un entero positivo.');
  }
  return `${ASSET_CODE_PREFIX[type]}-${String(sequence).padStart(6, '0')}`;
};

/**
 * Normaliza el contenido leído de un QR. Acepta el código plano (`AND-000123`)
 * o la URI `silk://asset/AND-000123` para dejar abierta la puerta a deep links.
 */
export const parseAssetQr = (raw: string): string | null => {
  const value = raw
    .trim()
    .replace(/^silk:\/\/asset\//i, '')
    .toUpperCase();
  return /^(HER|EQP|AND|COM)-\d{6}$/.test(value) ? value : null;
};

export const createAsset = (id: string, code: string, props: NewAssetProps, now: Date): Asset => {
  const name = props.name.trim();
  if (!ASSET_TYPES.includes(props.type)) throw new ValidationError('Tipo de activo inválido.');
  if (name.length < 3) throw new ValidationError('El nombre del activo es muy corto.');
  if (name.length > 120) throw new ValidationError('El nombre del activo es muy largo.');

  return {
    id,
    code,
    type: props.type,
    name,
    brand: props.brand?.trim() || null,
    serial: props.serial?.trim() || null,
    status: 'disponible',
    currentProjectId: null,
    currentResponsibleId: null,
    location: props.location?.trim() || 'Bodega',
    expectedReturnAt: null,
    lastMovementAt: null,
    version: 0,
    createdAt: now,
    updatedAt: now,
  };
};
