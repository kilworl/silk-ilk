import { ValidationError } from '../shared/errors.js';
import { ASSET_CODE_PREFIX, ASSET_TYPES, type AssetType, type NewAssetProps } from './asset.js';

/**
 * Carga masiva de inventario: reglas de negocio puras (sin Excel ni base de datos).
 * Cada fila del archivo se valida de forma independiente para devolver un reporte
 * completo de errores, en vez de fallar en la primera fila mala.
 */
export const IMPORT_COLUMNS = ['tipo', 'nombre', 'marca', 'serial', 'ubicacion'] as const;
export type ImportColumn = (typeof IMPORT_COLUMNS)[number];
export const REQUIRED_IMPORT_COLUMNS: readonly ImportColumn[] = ['tipo', 'nombre'];
export const MAX_IMPORT_ROWS = 1000;

export const IMPORT_COLUMN_LABELS: Record<ImportColumn, string> = {
  tipo: 'Tipo',
  nombre: 'Nombre',
  marca: 'Marca',
  serial: 'Serial',
  ubicacion: 'Ubicación',
};

const LIMITS: Record<Exclude<ImportColumn, 'tipo'>, { min?: number; max: number }> = {
  nombre: { min: 3, max: 120 },
  marca: { max: 80 },
  serial: { max: 80 },
  ubicacion: { max: 200 },
};

/** Una fila tal como llega de la hoja: número de fila de Excel y celdas por encabezado. */
export interface SheetRow {
  row: number;
  values: Record<string, string>;
}

export interface ImportRowError {
  row: number;
  column?: ImportColumn;
  message: string;
}

export interface ValidImportRow {
  row: number;
  props: NewAssetProps;
}

export interface ImportValidation {
  valid: ValidImportRow[];
  errors: ImportRowError[];
  /** Filas con datos (las filas totalmente vacías se ignoran). */
  totalRows: number;
}

const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

/** "Ubicación", " UBICACION " y "ubicacion" apuntan a la misma columna. */
export const normalizeHeader = (header: string): ImportColumn | null => {
  const key = normalize(header).replace(/\s+/g, '_');
  return (IMPORT_COLUMNS as readonly string[]).includes(key) ? (key as ImportColumn) : null;
};

const TYPE_ALIASES: Record<string, AssetType> = Object.fromEntries([
  ...ASSET_TYPES.map((t) => [t, t] as const),
  ...ASSET_TYPES.map((t) => [ASSET_CODE_PREFIX[t].toLowerCase(), t] as const),
  ['herramientas', 'herramienta'],
  ['equipos', 'equipo'],
  ['andamios', 'andamio'],
  ['componentes', 'componente'],
]);

/** Acepta el tipo en cualquier forma razonable: "Andamio", "ANDAMIOS", "AND". */
export const parseAssetType = (raw: string): AssetType | null =>
  TYPE_ALIASES[normalize(raw)] ?? null;

/** Verifica que la hoja traiga al menos las columnas obligatorias. */
export const assertImportHeaders = (headers: string[]): void => {
  const present = new Set(headers.map(normalizeHeader).filter(Boolean));
  const missing = REQUIRED_IMPORT_COLUMNS.filter((c) => !present.has(c));
  if (missing.length) {
    throw new ValidationError(
      `Faltan columnas obligatorias en la plantilla: ${missing.map((c) => IMPORT_COLUMN_LABELS[c]).join(', ')}.`,
    );
  }
};

const readRow = (values: Record<string, string>): Partial<Record<ImportColumn, string>> => {
  const out: Partial<Record<ImportColumn, string>> = {};
  for (const [header, value] of Object.entries(values)) {
    const column = normalizeHeader(header);
    if (column) out[column] = String(value ?? '').trim();
  }
  return out;
};

/**
 * Valida todas las filas y detecta seriales repetidos dentro del archivo.
 * `existingSerials` son seriales que ya están registrados en el inventario.
 */
export const validateImportRows = (
  rows: SheetRow[],
  existingSerials: ReadonlySet<string> = new Set(),
): ImportValidation => {
  const valid: ValidImportRow[] = [];
  const errors: ImportRowError[] = [];
  const seenSerials = new Map<string, number>();
  let totalRows = 0;

  for (const { row, values } of rows) {
    const cells = readRow(values);
    if (IMPORT_COLUMNS.every((c) => !cells[c])) continue;
    totalRows += 1;
    if (totalRows > MAX_IMPORT_ROWS) {
      throw new ValidationError(`El archivo supera el máximo de ${MAX_IMPORT_ROWS} filas.`);
    }

    const rowErrors: ImportRowError[] = [];
    const type = cells.tipo ? parseAssetType(cells.tipo) : null;
    if (!cells.tipo) rowErrors.push({ row, column: 'tipo', message: 'El tipo es obligatorio.' });
    else if (!type) {
      rowErrors.push({
        row,
        column: 'tipo',
        message: `Tipo "${cells.tipo}" inválido. Usa: ${ASSET_TYPES.join(', ')}.`,
      });
    }

    for (const [column, limit] of Object.entries(LIMITS) as [
      Exclude<ImportColumn, 'tipo'>,
      { min?: number; max: number },
    ][]) {
      const value = cells[column] ?? '';
      const label = IMPORT_COLUMN_LABELS[column];
      if (limit.min && value.length < limit.min) {
        rowErrors.push({
          row,
          column,
          message: value
            ? `${label} debe tener al menos ${limit.min} caracteres.`
            : `${label} es obligatorio.`,
        });
      } else if (value.length > limit.max) {
        rowErrors.push({ row, column, message: `${label} supera ${limit.max} caracteres.` });
      }
    }

    const serial = cells.serial?.toUpperCase();
    if (serial) {
      const firstRow = seenSerials.get(serial);
      if (firstRow) {
        rowErrors.push({
          row,
          column: 'serial',
          message: `Serial ${cells.serial} repetido (ya aparece en la fila ${firstRow}).`,
        });
      } else seenSerials.set(serial, row);
      if (existingSerials.has(serial)) {
        rowErrors.push({
          row,
          column: 'serial',
          message: `Ya existe un activo con el serial ${cells.serial}.`,
        });
      }
    }

    if (rowErrors.length || !type) {
      errors.push(...rowErrors);
      continue;
    }
    valid.push({
      row,
      props: {
        type,
        name: cells.nombre!,
        brand: cells.marca || null,
        serial: cells.serial || null,
        location: cells.ubicacion || null,
      },
    });
  }

  if (totalRows === 0) throw new ValidationError('El archivo no tiene filas con datos.');
  return { valid, errors, totalRows };
};

/** Filas de ejemplo para la plantilla descargable. */
export const IMPORT_TEMPLATE_EXAMPLES: Record<ImportColumn, string>[] = [
  {
    tipo: 'andamio',
    nombre: 'Cuerpo de andamio 1.5 m',
    marca: 'Ulma',
    serial: 'UL-15-0001',
    ubicacion: 'Bodega',
  },
  {
    tipo: 'herramienta',
    nombre: 'Taladro percutor 1/2"',
    marca: 'DeWalt',
    serial: 'DW-778812',
    ubicacion: 'Bodega',
  },
  {
    tipo: 'equipo',
    nombre: 'Planta eléctrica 6.5 kVA',
    marca: 'Honda',
    serial: '',
    ubicacion: 'Bodega',
  },
];
