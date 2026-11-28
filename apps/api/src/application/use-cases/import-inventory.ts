import {
  ASSET_TYPES,
  createAsset,
  formatAssetCode,
  type Asset,
  type AssetType,
} from '../../domain/asset/asset.js';
import {
  IMPORT_COLUMN_LABELS,
  IMPORT_COLUMNS,
  IMPORT_TEMPLATE_EXAMPLES,
  MAX_IMPORT_ROWS,
  assertImportHeaders,
  normalizeHeader,
  validateImportRows,
  type ImportRowError,
} from '../../domain/asset/inventory-import.js';
import type { AssetRepository } from '../ports/repositories.js';
import type { Actor, Clock, IdGenerator, SpreadsheetGateway } from '../ports/services.js';
import type { AuditTrail } from '../services/audit-trail.js';
import { authorize } from './authorize.js';

export interface ImportInventoryOptions {
  /** Solo valida y reporta; no guarda nada. Útil para la vista previa del panel. */
  dryRun?: boolean;
}

export interface ImportInventoryReport {
  dryRun: boolean;
  totalRows: number;
  validRows: number;
  created: { row: number; id: string; code: string; name: string }[];
  errors: ImportRowError[];
}

/**
 * Carga masiva desde Excel. Política "todo o nada": si alguna fila tiene errores no se
 * crea ningún activo y se devuelve el reporte por fila para que bodega corrija el archivo.
 */
export class ImportInventoryUseCase {
  constructor(
    private readonly assets: AssetRepository,
    private readonly spreadsheet: SpreadsheetGateway,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly audit: AuditTrail,
  ) {}

  async execute(
    actor: Actor,
    file: Buffer,
    options: ImportInventoryOptions = {},
  ): Promise<ImportInventoryReport> {
    authorize(actor, 'asset:import');
    const { headers, rows } = await this.spreadsheet.read(file);
    assertImportHeaders(headers);

    const serials = rows
      .flatMap(({ values }) => Object.entries(values))
      .filter(([header]) => normalizeHeader(header) === 'serial')
      .map(([, value]) => value.trim())
      .filter(Boolean);
    const existing = new Set(
      (await this.assets.findExistingSerials(serials)).map((s) => s.toUpperCase()),
    );
    const { valid, errors, totalRows } = validateImportRows(rows, existing);

    const report: ImportInventoryReport = {
      dryRun: Boolean(options.dryRun),
      totalRows,
      validRows: valid.length,
      created: [],
      errors,
    };
    if (errors.length || options.dryRun) return report;

    const now = this.clock.now();
    const nextByType = new Map<AssetType, number>();
    for (const type of ASSET_TYPES) {
      const count = valid.filter((v) => v.props.type === type).length;
      if (count) nextByType.set(type, await this.assets.reserveSequences(type, count));
    }
    const created: Asset[] = valid.map(({ props }) => {
      const sequence = nextByType.get(props.type)!;
      nextByType.set(props.type, sequence + 1);
      return createAsset(this.ids.next(), formatAssetCode(props.type, sequence), props, now);
    });

    await this.assets.createMany(created);
    await this.audit.recordMany(
      actor,
      created.map((asset) => ({
        action: 'asset.import' as const,
        entityType: 'asset' as const,
        entityId: asset.id,
        after: asset,
      })),
    );
    report.created = created.map((a, i) => ({
      row: valid[i]!.row,
      id: a.id,
      code: a.code,
      name: a.name,
    }));
    return report;
  }
}

/** Genera la plantilla .xlsx que bodega descarga, llena y vuelve a subir. */
export class GetImportTemplateUseCase {
  constructor(private readonly spreadsheet: SpreadsheetGateway) {}

  async execute(actor: Actor) {
    authorize(actor, 'asset:import');
    const body = await this.spreadsheet.buildTemplate({
      sheetName: 'Inventario',
      columns: IMPORT_COLUMNS.map((key) => ({
        key,
        header: IMPORT_COLUMN_LABELS[key],
        width: key === 'nombre' ? 36 : 20,
        ...(key === 'tipo' ? { options: [...ASSET_TYPES] } : {}),
        note: {
          tipo: 'Obligatorio. herramienta, equipo, andamio o componente.',
          nombre: 'Obligatorio. Entre 3 y 120 caracteres.',
          marca: 'Opcional.',
          serial: 'Opcional. No puede repetirse.',
          ubicacion: 'Opcional. Por defecto: Bodega.',
        }[key],
      })),
      examples: IMPORT_TEMPLATE_EXAMPLES,
      instructions: [
        'Llena una fila por activo, desde la fila 2. Borra las filas de ejemplo antes de subir.',
        'El código QR (p. ej. AND-000123) lo asigna SILK automáticamente; no lo escribas.',
        `Máximo ${MAX_IMPORT_ROWS} filas por archivo. Si una fila tiene errores no se carga nada y verás el detalle por fila.`,
        'Todos los activos quedan en estado "disponible" en la ubicación indicada.',
      ],
    });
    return {
      filename: 'silk-plantilla-inventario.xlsx',
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      body,
    };
  }
}
