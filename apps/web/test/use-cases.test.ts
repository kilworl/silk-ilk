import { describe, expect, it, vi } from 'vitest';
import type {
  AssetGateway,
  CatalogGateway,
  MovementTypeGateway,
  QrEncoder,
} from '@/application/ports/gateways';
import { buildQrLabels } from '@/application/use-cases/build-qr-labels';
import { createAsset } from '@/application/use-cases/create-asset';
import { getAlertsDashboard } from '@/application/use-cases/get-alerts-dashboard';
import { getDashboard } from '@/application/use-cases/get-dashboard';
import {
  HISTORY_PAGE_SIZE,
  getMovementHistory,
} from '@/application/use-cases/get-movement-history';
import { buildAssignments } from '@/application/use-cases/get-roles-overview';
import { getAssetDetail } from '@/application/use-cases/get-asset-detail';
import { getInventory } from '@/application/use-cases/get-inventory';
import { getAuditLog } from '@/application/use-cases/get-audit-log';
import {
  createMovementType,
  parseMovementTypeForm,
  updateMovementType,
} from '@/application/use-cases/manage-movement-types';
import { importInventory } from '@/application/use-cases/import-inventory';
import { validateMovement } from '@/application/use-cases/register-movement';
import { validateNewUser } from '@/application/use-cases/manage-catalog';
import type { Asset } from '@/domain/asset';
import {
  fieldsFor,
  movementTypeName,
  type Movement,
  type MovementType,
  type MovementTypeDefinition,
} from '@/domain/movement';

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

const def = (
  code: string,
  name: string,
  overrides: Partial<MovementTypeDefinition> = {},
): MovementTypeDefinition => ({
  id: code,
  code,
  name,
  description: null,
  fromStatuses: ['disponible'],
  toStatus: null,
  requiresProject: false,
  requiresResponsible: false,
  requiresPhotos: false,
  system: true,
  active: true,
  ...overrides,
});

const SALIDA = def('salida', 'Salida a obra', {
  toStatus: 'en_uso',
  requiresProject: true,
  requiresResponsible: true,
});
const TRASLADO = def('traslado', 'Traslado', {
  fromStatuses: ['en_uso'],
  toStatus: 'en_uso',
  requiresProject: true,
  requiresResponsible: true,
});
const DEVOLUCION = def('devolucion', 'Devolución a bodega', {
  fromStatuses: ['en_uso', 'prestado'],
  toStatus: 'disponible',
});
const PRESTAMO = def('prestamo', 'Préstamo', { toStatus: 'prestado', requiresResponsible: true });
const DANO = def('reporte_dano', 'Reporte de daño', { toStatus: 'danado', requiresPhotos: true });
const CATALOG = [SALIDA, TRASLADO, DEVOLUCION, PRESTAMO, DANO];

const assets: AssetGateway = {
  list: vi.fn(async () => ({ items: [asset], total: 1 })),
  get: vi.fn(async () => ({
    asset,
    allowedMovements: ['traslado', 'devolucion'] as MovementType[],
    allowedMovementTypes: [TRASLADO, DEVOLUCION],
  })),
  history: vi.fn(async () => [movement]),
  create: vi.fn(async (input) => ({
    ...asset,
    ...input,
    brand: input.brand ?? null,
    serial: input.serial ?? null,
  })),
  registerMovement: vi.fn(async () => ({ movement, duplicate: false })),
  updateAlertThresholds: vi.fn(async (input) => input),
  getInspection360: vi.fn(async () => null),
  saveInspection360: vi.fn(async () => ({
    assetId: asset.id,
    frames: [],
    pins: [],
    capturedByName: 'Admin',
    capturedAt: '2026-04-12T10:00:00Z',
    updatedAt: '2026-04-12T10:00:00Z',
  })),
  updateInspection360Pins: vi.fn(async () => ({
    assetId: asset.id,
    frames: [],
    pins: [],
    capturedByName: 'Admin',
    capturedAt: '2026-04-12T10:00:00Z',
    updatedAt: '2026-04-12T10:00:00Z',
  })),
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
    summary: {
      disponible: 3,
      en_uso: 1,
      prestado: 0,
      mantenimiento: 1,
      danado: 0,
      perdido: 0,
      baja: 0,
    },
  })),
  dashboard: vi.fn(async () => ({
    generatedAt: '2026-12-09T15:00:00Z',
    timeZone: 'America/Bogota',
    totalAssets: 5,
    statusSummary: {
      disponible: 3,
      en_uso: 1,
      prestado: 0,
      mantenimiento: 1,
      danado: 0,
      perdido: 0,
      baja: 0,
    },
    movementsToday: 3,
    todayByType: [
      { type: 'salida', total: 2 },
      { type: 'calibracion', total: 1 },
    ],
    monthly: [{ month: '2026-12', total: 3 }],
    projects: [{ projectId: 'p1', code: 'OBR-001', name: 'Manga Plaza', assets: 1 }],
  })),
  movements: vi.fn(async () => ({
    items: [{ ...movement, assetCode: 'AND-000001', assetName: 'Cuerpo de andamio' }],
    total: 1,
  })),
  exportMovements: vi.fn(async () => ({
    body: new ArrayBuffer(0),
    filename: 'movimientos-silk.xlsx',
    contentType: 'application/vnd.ms-excel',
  })),
};

const catalog: CatalogGateway = {
  projects: async () => [
    { id: 'p1', code: 'OBR-001', name: 'Manga Plaza', client: null, location: null, active: true },
  ],
  users: async () => [
    { id: 'u1', name: 'Residente', email: 'r@x.co', role: 'campo', active: true, permissions: [] },
    { id: 'u2', name: 'Bodeguero', email: 'b@x.co', role: 'bodega', active: true, permissions: [] },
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
  createUser: async (input) => ({ id: 'u3', active: true, permissions: [], ...input }),
  updateUser: async (id, patch) => ({
    id,
    name: 'N',
    email: 'n@x.co',
    permissions: [],
    role: 'campo',
    active: true,
    ...patch,
  }),
};

const movementTypes: MovementTypeGateway = {
  list: vi.fn(async () => [
    ...CATALOG,
    def('inspeccion_altura', 'Inspección en altura', { system: false }),
  ]),
  create: vi.fn(async (input) => def(input.code, input.name, { ...input, system: false })),
  update: vi.fn(async (id, patch) => def(id, 'X', { ...patch, system: false })),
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
    const detail = await getAssetDetail({ assets, catalog, movementTypes, qr }, 'a1');
    expect(detail.qrSvg).toContain('silk://asset/AND-000001');
    expect(detail.allowedMovements.map((t) => t.code)).toEqual(['traslado', 'devolucion']);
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
    const invalid = validateMovement({ type: 'salida', assetId: 'a1' }, [SALIDA]);
    expect(invalid).toEqual({
      ok: false,
      errors: expect.objectContaining({
        projectId: expect.any(String),
        responsibleId: expect.any(String),
      }),
    });
    const ok = validateMovement(
      { type: 'salida', assetId: 'a1', projectId: 'p1', responsibleId: 'u1' },
      [SALIDA],
    );
    expect('ok' in ok).toBe(false);
  });

  it('validateMovement rechaza tipos que el servidor no permite y exige fotos si el tipo las pide', () => {
    expect(validateMovement({ type: 'baja', assetId: 'a1' }, [SALIDA])).toMatchObject({
      ok: false,
      errors: { type: expect.any(String) },
    });
    expect(validateMovement({ type: 'reporte_dano', assetId: 'a1' }, [DANO])).toMatchObject({
      ok: false,
      errors: { photoKeys: expect.any(String) },
    });
    const ok = validateMovement(
      { type: 'reporte_dano', assetId: 'a1', photoKeys: ['evidence/u/a.jpg'] },
      [DANO],
    );
    expect(ok).toMatchObject({ type: 'reporte_dano', photoKeys: ['evidence/u/a.jpg'] });
  });

  it('un préstamo pide responsable pero el proyecto es opcional', () => {
    const missing = validateMovement({ type: 'prestamo', assetId: 'a1' }, [PRESTAMO]);
    expect(missing).toMatchObject({ ok: false, errors: { responsibleId: expect.any(String) } });
    expect((missing as { errors: Record<string, string> }).errors.projectId).toBeUndefined();
    expect(
      validateMovement({ type: 'prestamo', assetId: 'a1', responsibleId: 'u1' }, [PRESTAMO]),
    ).toMatchObject({ type: 'prestamo', responsibleId: 'u1' });
  });

  it('fieldsFor decide qué campos mostrar según la definición', () => {
    expect(fieldsFor(SALIDA)).toEqual({
      project: 'required',
      responsible: 'required',
      expectedReturn: true,
    });
    expect(fieldsFor(PRESTAMO)).toEqual({
      project: 'optional',
      responsible: 'required',
      expectedReturn: true,
    });
    expect(fieldsFor(DEVOLUCION)).toEqual({
      project: 'hidden',
      responsible: 'hidden',
      expectedReturn: false,
    });
    expect(fieldsFor(def('revision', 'Revisión', { requiresResponsible: true }))).toEqual({
      project: 'hidden',
      responsible: 'required',
      expectedReturn: false,
    });
  });

  it('movementTypeName usa el catálogo y humaniza códigos desconocidos', () => {
    expect(movementTypeName(CATALOG, 'prestamo')).toBe('Préstamo');
    expect(movementTypeName(CATALOG, 'revision_vieja')).toBe('Revision vieja');
  });

  it('validateNewUser exige correo y contraseña segura', () => {
    const invalid = validateNewUser({ name: 'Ana', email: 'x', role: 'campo', password: '123' });
    expect(invalid).toEqual({
      ok: false,
      errors: expect.objectContaining({ email: expect.any(String), password: expect.any(String) }),
    });
  });
});

describe('rediseño v2: tablero, historial y roles', () => {
  const audit = {
    list: vi.fn(async () => ({ items: [], total: 0 })),
  };

  it('getDashboard muestra alertas solo a roles con permiso y clasifica los tipos', async () => {
    const admin = await getDashboard(
      { assets, catalog, movementTypes },
      { permissions: ['alert:read'] },
    );
    expect(admin.alerts?.byType.uso_prolongado).toBe(1);
    expect(admin.alerts?.top[0]?.responsibleName).toBe('Residente');
    expect(admin.today.find((t) => t.type === 'salida')?.category).toBe('salida');
    expect(admin.today.find((t) => t.type === 'calibracion')?.category).toBe('otro');

    vi.mocked(assets.alerts).mockClear();
    const cliente = await getDashboard(
      { assets, catalog, movementTypes },
      { permissions: ['asset:read'] },
    );
    expect(cliente.alerts).toBeNull();
    expect(assets.alerts).not.toHaveBeenCalled();
  });

  it('getMovementHistory pagina, resuelve nombres y solo trae bitácora al admin', async () => {
    const forCampo = await getMovementHistory(
      { assets, catalog, movementTypes, audit },
      { permissions: [] },
      {
        type: 'salida',
        page: 2,
      },
    );
    expect(assets.movements).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'salida',
        limit: HISTORY_PAGE_SIZE,
        offset: HISTORY_PAGE_SIZE,
      }),
    );
    expect(forCampo.entries[0]).toMatchObject({
      assetCode: 'AND-000001',
      responsible: 'Residente',
      performedBy: 'Bodeguero',
      category: 'salida',
      offline: true,
    });
    expect(forCampo.audit).toBeNull();
    expect(audit.list).not.toHaveBeenCalled();
    const forAdmin = await getMovementHistory(
      { assets, catalog, movementTypes, audit },
      { permissions: ['audit:read'] },
      {},
    );
    expect(forAdmin.audit).toEqual([]);
  });

  it('buildAssignments agrupa activos por responsable y proyecto', async () => {
    const users = await catalog.users();
    const projects = await catalog.projects();
    const rows = buildAssignments(
      [
        { currentProjectId: 'p1', currentResponsibleId: 'u1' },
        { currentProjectId: 'p1', currentResponsibleId: 'u1' },
        { currentProjectId: null, currentResponsibleId: 'u2' },
      ],
      users,
      projects,
    );
    expect(rows).toEqual([
      expect.objectContaining({
        userName: 'Residente',
        projectCode: 'OBR-001',
        role: 'campo',
        assets: 2,
      }),
    ]);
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

describe('gestión de tipos de movimiento (admin)', () => {
  const valid = {
    code: ' Inspeccion_Altura ',
    name: ' Inspección en altura ',
    description: ' Antes de subir ',
    fromStatuses: ['disponible', 'en_uso', 'volando'],
    toStatus: '',
    requiresResponsible: 'on',
    requiresPhotos: 'on',
  };

  it('parseMovementTypeForm normaliza y convierte "sin cambio" en null', () => {
    const parsed = parseMovementTypeForm(valid, { requireCode: true });
    expect(parsed).toEqual({
      ok: true,
      value: {
        code: 'inspeccion_altura',
        name: 'Inspección en altura',
        description: 'Antes de subir',
        fromStatuses: ['disponible', 'en_uso'],
        toStatus: null,
        requiresProject: false,
        requiresResponsible: true,
        requiresPhotos: true,
      },
    });
  });

  it.each([
    ['código inválido', { code: 'Mi Tipo' }, 'code'],
    ['nombre corto', { name: 'ab' }, 'name'],
    ['sin estados', { fromStatuses: [] }, 'fromStatuses'],
    ['resultado "en uso" sin proyecto y responsable', { toStatus: 'en_uso' }, 'toStatus'],
    [
      'resultado "prestado" sin responsable',
      { toStatus: 'prestado', requiresResponsible: '' },
      'toStatus',
    ],
    [
      'proyecto en un resultado sin dueño',
      { toStatus: 'disponible', requiresProject: 'on' },
      'requiresProject',
    ],
  ])('valida %s', (_label, override, field) => {
    const parsed = parseMovementTypeForm({ ...valid, ...override }, { requireCode: true });
    expect(parsed).toMatchObject({ ok: false, errors: { [field]: expect.any(String) } });
  });

  it('crea y edita llamando a la API solo si el formulario es válido', async () => {
    const bad = await createMovementType({ movementTypes }, { ...valid, name: '' });
    expect(bad.ok).toBe(false);
    expect(movementTypes.create).not.toHaveBeenCalled();

    expect(await createMovementType({ movementTypes }, valid)).toEqual({ ok: true });
    expect(movementTypes.create).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'inspeccion_altura', toStatus: null }),
    );

    expect(
      await updateMovementType({ movementTypes }, 'id-1', { ...valid, code: 'ignorado' }),
    ).toEqual({
      ok: true,
    });
    const [id, patch] = vi.mocked(movementTypes.update).mock.calls[0]!;
    expect(id).toBe('id-1');
    expect(patch).not.toHaveProperty('code');
    expect(patch).toMatchObject({ name: 'Inspección en altura', requiresPhotos: true });
  });
});
