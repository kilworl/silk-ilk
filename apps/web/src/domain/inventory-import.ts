/** Carga masiva vista desde el panel: tipos del reporte y validación previa del archivo. */
export interface ImportRowError {
  row: number;
  column?: 'tipo' | 'nombre' | 'marca' | 'serial' | 'ubicacion';
  message: string;
}

export interface ImportReport {
  dryRun: boolean;
  totalRows: number;
  validRows: number;
  created: { row: number; id: string; code: string; name: string }[];
  errors: ImportRowError[];
}

export const MAX_IMPORT_BYTES = 4 * 1024 * 1024;
export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export const IMPORT_COLUMN_LABEL: Record<NonNullable<ImportRowError['column']>, string> = {
  tipo: 'Tipo',
  nombre: 'Nombre',
  marca: 'Marca',
  serial: 'Serial',
  ubicacion: 'Ubicación',
};

/** Revisión rápida antes de subir: extensión y tamaño. El contenido lo valida la API. */
export const checkImportFile = (file: { name: string; size: number } | null): string | null => {
  if (!file || file.size === 0) return 'Selecciona el archivo Excel (.xlsx) del inventario.';
  if (!/\.xlsx$/i.test(file.name)) return 'El archivo debe ser .xlsx (Excel). Usa la plantilla.';
  if (file.size > MAX_IMPORT_BYTES) return 'El archivo supera 4 MB. Divídelo en varios archivos.';
  return null;
};

/** Agrupa los errores por fila para mostrarlos como una lista legible. */
export const groupErrorsByRow = (errors: ImportRowError[]): [number, ImportRowError[]][] => {
  const byRow = new Map<number, ImportRowError[]>();
  for (const e of errors) byRow.set(e.row, [...(byRow.get(e.row) ?? []), e]);
  return [...byRow.entries()].sort(([a], [b]) => a - b);
};
