import type { Asset } from '../../domain/asset/asset.js';
import { ASSET_STATUS_LABEL, ASSET_TYPE_LABEL } from './asset-labels.js';
import type { MovementView } from './get-asset-history.js';
import type { Project } from '../../domain/project/project.js';
import type { PublicUser } from '../../domain/user/user.js';
import type { AssetFilter, AssetRepository, Page } from '../ports/repositories.js';
import type { Actor, ExportDocument, ExportFormat, ReportRenderer } from '../ports/services.js';
import { authorize } from './authorize.js';
import type { GetAssetHistoryUseCase } from './get-asset-history.js';

const MONTHS = 'es-CO';

const formatDate = (value: Date | string | null | undefined): string => {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat(MONTHS, {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Bogota',
  }).format(date);
};

const MOVEMENT_LABEL: Record<string, string> = {
  salida: 'Salida a obra',
  traslado: 'Traslado',
  devolucion: 'Devolución a bodega',
  envio_mantenimiento: 'Envío a mantenimiento',
  retorno_mantenimiento: 'Retorno de mantenimiento',
};

export interface ExportFile {
  filename: string;
  contentType: string;
  body: Buffer;
}

const CONTENT: Record<ExportFormat, string> = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
};

const render = async (
  renderer: ReportRenderer,
  format: ExportFormat,
  doc: ExportDocument,
  filename: string,
): Promise<ExportFile> => ({
  filename,
  contentType: CONTENT[format],
  body: format === 'pdf' ? await renderer.pdf(doc) : await renderer.excel(doc),
});

const projectName = (id: string | null, projects: Project[]) =>
  projects.find((p) => p.id === id)?.name ?? '—';
const userName = (id: string | null, users: PublicUser[]) =>
  users.find((u) => u.id === id)?.name ?? '—';

export class ExportInventoryUseCase {
  constructor(
    private readonly assets: AssetRepository,
    private readonly renderer: ReportRenderer,
    private readonly lookups: () => Promise<{ projects: Project[]; users: PublicUser[] }>,
  ) {}

  async execute(actor: Actor, format: ExportFormat, filter: AssetFilter): Promise<ExportFile> {
    authorize(actor, 'asset:export');
    const items = await this.collect(filter);
    const { projects, users } = await this.lookups();
    const doc: ExportDocument = {
      title: 'Inventario SILK',
      subtitle: `${items.length} activos`,
      generatedAt: new Date(),
      columns: [
        { header: 'Código', key: 'code', width: 16 },
        { header: 'Nombre', key: 'name', width: 28 },
        { header: 'Tipo', key: 'type', width: 14 },
        { header: 'Estado', key: 'status', width: 16 },
        { header: 'Marca', key: 'brand', width: 16 },
        { header: 'Serial', key: 'serial', width: 16 },
        { header: 'Proyecto', key: 'project', width: 24 },
        { header: 'Responsable', key: 'responsible', width: 22 },
        { header: 'Ubicación', key: 'location', width: 20 },
        { header: 'Último movimiento', key: 'lastMovement', width: 20 },
      ],
      rows: items.map((a) => ({
        code: a.code,
        name: a.name,
        type: ASSET_TYPE_LABEL[a.type],
        status: ASSET_STATUS_LABEL[a.status],
        brand: a.brand ?? '—',
        serial: a.serial ?? '—',
        project: projectName(a.currentProjectId, projects),
        responsible: userName(a.currentResponsibleId, users),
        location: a.location ?? '—',
        lastMovement: formatDate(a.lastMovementAt),
      })),
    };
    return render(this.renderer, format, doc, `inventario-silk.${format}`);
  }

  private async collect(filter: AssetFilter): Promise<Asset[]> {
    const items: Asset[] = [];
    let offset = 0;
    const limit = 100;
    for (;;) {
      const page: Page<Asset> = await this.assets.list({
        ...filter,
        search: filter.search?.trim() || undefined,
        limit,
        offset,
      });
      items.push(...page.items);
      offset += limit;
      if (offset >= page.total) break;
    }
    return items;
  }
}

export class ExportAssetHistoryUseCase {
  constructor(
    private readonly history: GetAssetHistoryUseCase,
    private readonly renderer: ReportRenderer,
    private readonly lookups: () => Promise<{
      projects: Project[];
      users: PublicUser[];
      assetCode: (id: string) => Promise<string>;
    }>,
  ) {}

  async execute(actor: Actor, assetId: string, format: ExportFormat): Promise<ExportFile> {
    authorize(actor, 'asset:export');
    const items = await this.history.listAll(actor, assetId);
    const { projects, users, assetCode } = await this.lookups();
    const code = await assetCode(assetId);
    const doc: ExportDocument = {
      title: `Historial ${code}`,
      subtitle: `${items.length} movimientos`,
      generatedAt: new Date(),
      columns: [
        { header: 'Fecha', key: 'occurredAt', width: 20 },
        { header: 'Tipo', key: 'type', width: 24 },
        { header: 'De', key: 'from', width: 14 },
        { header: 'A', key: 'to', width: 14 },
        { header: 'Proyecto', key: 'project', width: 24 },
        { header: 'Responsable', key: 'responsible', width: 22 },
        { header: 'Ubicación', key: 'location', width: 20 },
        { header: 'Notas', key: 'notes', width: 28 },
        { header: 'Evidencias', key: 'photos', width: 12 },
      ],
      rows: items.map((m: MovementView) => ({
        occurredAt: formatDate(m.occurredAt),
        type: MOVEMENT_LABEL[m.type] ?? m.type,
        from: ASSET_STATUS_LABEL[m.fromStatus],
        to: ASSET_STATUS_LABEL[m.toStatus],
        project: projectName(m.toProjectId ?? m.fromProjectId, projects),
        responsible: userName(m.responsibleId, users),
        location: m.location ?? '—',
        notes: m.notes ?? '—',
        photos: m.photos.length,
      })),
    };
    return render(this.renderer, format, doc, `historial-${code}.${format}`);
  }
}
