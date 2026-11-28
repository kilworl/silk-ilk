import { describe, expect, it, vi } from 'vitest';
import type { AssetGateway, CatalogGateway, QrEncoder } from '@/application/ports/gateways';
import { buildQrLabels } from '@/application/use-cases/build-qr-labels';
import { createAsset } from '@/application/use-cases/create-asset';
import { getAlertsDashboard } from '@/application/use-cases/get-alerts-dashboard';
import { getAssetDetail } from '@/application/use-cases/get-asset-detail';
import { getInventory } from '@/application/use-cases/get-inventory';
import { getAuditLog } from '@/application/use-cases/get-audit-log';
import { importInventory } from '@/application/use-cases/import-inventory';
import { validateMovement } from '@/application/use-cases/register-movement';
import { validateNewUser } from '@/application/use-cases/manage-catalog';
import type { Asset } from '@/domain/asset';
import type { Movement, MovementType } from '@/domain/movement';

const asset: Asset = {
  id: 'a1',
  code: 'AND-000001',
  type: 'andamio',
  name: 'Cuerpo de andamio',
  brand: 'Ulma',
  serial: null,
  status: 'en_uso',
  currentProjectId: 'p1',
  currentResponsibleId: 'u1',
  location: 'Torre 2',
  expectedReturnAt: null,
  lastMovementAt: '2026-12-01T10:00:00Z',
  createdAt: '2026-11-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
};

const movement: Movement = {
  id: 'm1',
  assetId: 'a1',
  type: 'salida',
  fromStatus: 'disponible',
  toStatus: 'en_uso',
  fromProjectId: null,
  toProjectId: 'p1',
  responsibleId: 'u1',
  performedById: 'u2',
  location: 'Torre 2',
  latitude: 10.39,
  longitude: -75.51,
  notes: null,
  occurredAt: '2026-12-01T10:00:00Z',
  recordedAt: '2026-12-01T13:00:00Z',
  photos: [],
};

const assets: AssetGateway = {
  list: vi.fn(async () => ({ items: [asset], total: 1 })),
  get: vi.fn(async () => ({
    asset,
    allowedMovements: ['traslado', 'devolucion'] as MovementType[],
  })),
  history: vi.fn(async () => [movement]),
  create: vi.fn(async (input) => ({
    ...asset,
    ...input,
    brand: input.brand ?? null,
    serial: input.serial ?? null,
  })),
  registerMovement: vi.fn(async () => ({ movement, duplicate: false })),
  presign: vi.fn(async () => ({
    key: 'k',
    uploadUrl: 'http://x',
    method: 'PUT' as const,
    headers: {},
    expiresAt: '',
  })),
  exportInventory: vi.fn(async () => ({
    body: new ArrayBuffer(0),
    filename: 'i.xlsx',
    contentType: 'application/vnd.ms-excel',
  })),
  exportHistory: vi.fn(async () => ({
    body: new ArrayBuffer(0),
    filename: 'h.xlsx',
    contentType: 'application/vnd.ms-excel',
  })),
  importTemplate: vi.fn(async () => ({
    body: new ArrayBuffer(0),
    filename: 'silk-plantilla-inventario.xlsx',
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })),
  importInventory: vi.fn(async (_file: ArrayBuffer, options: { dryRun: boolean }) => ({
    dryRun: options.dryRun,
    totalRows: 1,
    validRows: 1,
    created: [],
    errors: [],
  })),
  alerts: vi.fn(async () => ({
    alerts: [
      {
        type: 'uso_prolongado' as const,
        assetId: 'a1',
        assetCode: 'AND-000001',
        assetName: 'Cuerpo',
        projectId: 'p1',
        responsibleId: 'u1',
        days: 40,
        since: '2026-10-01T00:00:00Z',
      },
    ],
    summary: { disponible: 3, en_uso: 1, mantenimiento: 1, baja: 0 },
  })),
};

const catalog: CatalogGateway = {
  projects: async () => [
    { id: 'p1', code: 'OBR-001', name: 'Manga Plaza', client: null, location: null, active: true },
  ],
  users: async () => [
    { id: 'u1', name: 'Residente', email: 'r@x.co', role: 'campo', active: true },
    { id: 'u2', name: 'Bodeguero', email: 'b@x.co', role: 'bodega', active: true },
  ],
  createProject: async (input) => ({
    id: 'p2',
    active: true,
    client: null,
    location: null,
    ...input,
  }),
  updateProject: async (id, patch) => ({
    id,
    code: 'OBR-001',
    name: 'X',
    client: null,
    location: null,
    active: true,
    ...patch,
  }),
  createUser: async (input) => ({ id: 'u3', active: true, ...input }),
  updateUser: async (id, patch) => ({
    id,
    name: 'N',
    email: 'n@x.co',
    role: 'campo',
    active: true,
    ...patch,
  }),
};

const qr: QrEncoder = { toSvg: async (payload) => `<svg data-payload="${payload}"/>` };

describe('casos de uso web', () => {
  it('getInventory enriquece filas con nombres de proyecto y responsable', async () => {
    const result = await getInventory({ assets, catalog }, { status: 'en_uso' });
    expect(assets.list).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'en_uso', limit: 25 }),
    );
    expect(result.rows[0]).toMatchObject({
      projectName: 'Manga Plaza',
      responsibleName: 'Residente',
    });
  });

  it('getAssetDetail arma la línea de tiempo y el QR', async () => {
    const detail = await getAssetDetail({ assets, catalog, qr }, 'a1');
    expect(detail.qrSvg).toContain('silk://asset/AND-000001');
    expect(detail.timeline[0]).toMatchObject({
      label: 'Salida a obra',
      project: 'Manga Plaza',
      performedBy: 'Bodeguero',
      offline: true,
      coordinates: { lat: 10.39, lng: -75.51 },
    });
  });

  it('createAsset valida antes de llamar a la API', async () => {
    const invalid = await createAsset({ assets }, { type: 'nave', name: 'x' });
    expect(invalid).toEqual({
      ok: false,
      errors: expect.objectContaining({ type: expect.any(String), name: expect.any(String) }),
    });
    expect(assets.create).not.toHaveBeenCalled();

    const ok = await createAsset({ assets }, { type: 'herramienta', name: ' Taladro ', brand: '' });
    expect(ok.ok).toBe(true);
    expect(assets.create).toHaveBeenCalledWith({
      type: 'herramienta',
      name: 'Taladro',
      brand: undefined,
      serial: undefined,
      location: undefined,
    });
  });

  it('buildQrLabels genera una etiqueta por activo', async () => {
    const labels = await buildQrLabels({ qr }, [asset]);
    expect(labels).toEqual([
      expect.objectContaining({ code: 'AND-000001', subtitle: 'Andamio · Ulma' }),
    ]);
  });

  it('getAlertsDashboard calcula el total y resuelve nombres', async () => {
    const dashboard = await getAlertsDashboard({ assets, catalog });
    expect(dashboard.totalAssets).toBe(5);
    expect(dashboard.rows[0]?.projectName).toBe('Manga Plaza');
  });

  it('validateMovement exige proyecto y responsable en una salida', () => {
    const invalid = validateMovement({ type: 'salida', assetId: 'a1' }, ['salida']);
    expect(invalid).toEqual({
      ok: false,
      errors: expect.objectContaining({
        projectId: expect.any(String),
        responsibleId: expect.any(String),
      }),
    });
    const ok = validateMovement(
      { type: 'salida', assetId: 'a1', projectId: 'p1', responsibleId: 'u1' },
      ['salida'],
    );
    expect('ok' in ok).toBe(false);
  });

  it('validateNewUser exige correo y contraseña segura', () => {
    const invalid = validateNewUser({ name: 'Ana', email: 'x', role: 'campo', password: '123' });
    expect(invalid).toEqual({
      ok: false,
      errors: expect.objectContaining({ email: expect.any(String), password: expect.any(String) }),
    });
  });
});

describe('carga masiva y bitácora (panel)', () => {
  const file = (name: string, size = 10) => ({
    name,
    size,
    arrayBuffer: async () => new ArrayBuffer(size),
  });

  it('valida el archivo antes de subirlo', async () => {
    expect(await importInventory({ assets }, null, { dryRun: true })).toMatchObject({ ok: false });
    expect(
      await importInventory({ assets }, file('inventario.csv'), { dryRun: true }),
    ).toMatchObject({ ok: false, message: expect.stringMatching(/xlsx/) });
    expect(
      await importInventory({ assets }, file('i.xlsx', 5 * 1024 * 1024), { dryRun: true }),
    ).toMatchObject({ ok: false, message: expect.stringMatching(/4 MB/) });
  });

  it('envía el Excel a la API en modo vista previa o definitivo', async () => {
    const result = await importInventory({ assets }, file('Inventario.XLSX'), { dryRun: false });
    expect(result).toMatchObject({ ok: true, report: { dryRun: false } });
    expect(assets.importInventory).toHaveBeenCalledWith(expect.any(ArrayBuffer), {
      dryRun: false,
    });
  });

  it('pagina la bitácora', async () => {
    const list = vi.fn(async () => ({ items: [], total: 61 }));
    const log = await getAuditLog({ audit: { list } }, { action: 'asset.import', page: 3 });
    expect(list).toHaveBeenCalledWith({ action: 'asset.import', limit: 30, offset: 60 });
    expect(log).toMatchObject({ page: 3, pages: 3 });
  });
});
