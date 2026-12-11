import type {
  ChecklistItemStatus,
  DirectPurchaseOrder,
  MaterialFefoStatus,
  PurchaseChecklistItem,
  RentalItem,
  SiteMaterialBatch,
  TenantId,
} from './types';

export type Phase1Resource = 'rentals' | 'purchases' | 'materials' | 'documents';

export type ProjectDocType = 'cotizacion' | 'contrato' | 'acta' | 'reunion';
export type ProjectDocStatus = 'vigente' | 'en_revision' | 'aprobado' | 'cerrado';

export interface ProjectDocumentRecord {
  id: string;
  tenantId: TenantId;
  docType: ProjectDocType;
  code: string;
  title: string;
  frontId: string;
  frontName: string;
  clientName: string;
  ownerName: string;
  documentDate: string;
  budgetCop: number;
  spentCop: number;
  progressPct: number;
  plannedDays: number;
  elapsedDays: number;
  status: ProjectDocStatus;
  notes: string;
  fileRef?: string;
}

export const INITIAL_PROJECT_DOCS: ProjectDocumentRecord[] = [
  {
    id: 'doc-1',
    tenantId: 'ilk',
    docType: 'contrato',
    code: 'CTR-MAM-2026-01',
    title: 'Contrato Marco Mantenimiento Mecánico Planta Urea',
    frontId: 'f-yara',
    frontName: 'Yara Planta Urea',
    clientName: 'Yara Colombia',
    ownerName: 'Ing. Carlos Mendoza',
    documentDate: '2026-02-01',
    budgetCop: 485000000,
    spentCop: 312400000,
    progressPct: 68,
    plannedDays: 120,
    elapsedDays: 74,
    status: 'vigente',
    notes: 'Incluye suministro de andamios certificados, izajes y cuadrilla mecánica 24/7.',
    fileRef: 'CTR-YARA-2026-FIRMADO.pdf',
  },
  {
    id: 'doc-2',
    tenantId: 'ilk',
    docType: 'cotizacion',
    code: 'COT-REF-2026-084',
    title: 'Cotización Parada de Planta Refinería — Línea Crudo',
    frontId: 'f-eco',
    frontName: 'Ecopetrol Refinería',
    clientName: 'Reficar / Ecopetrol',
    ownerName: 'Ing. Laura Paternina',
    documentDate: '2026-03-10',
    budgetCop: 720000000,
    spentCop: 598000000,
    progressPct: 81,
    plannedDays: 45,
    elapsedDays: 39,
    status: 'aprobado',
    notes:
      'Adicional de soldadura especializada y recubrimiento epóxico aprobado por interventoría.',
    fileRef: 'COT-REF-084-V3.pdf',
  },
  {
    id: 'doc-3',
    tenantId: 'ilk',
    docType: 'acta',
    code: 'ACT-LAM-2026-12',
    title: 'Acta de Avance Parcial #4 — Montaje Línea 2',
    frontId: 'f-lami',
    frontName: 'Lamitech Línea 2',
    clientName: 'Lamitech S.A.S.',
    ownerName: 'Ing. Andrés Barrios',
    documentDate: '2026-04-04',
    budgetCop: 215000000,
    spentCop: 118500000,
    progressPct: 56,
    plannedDays: 60,
    elapsedDays: 32,
    status: 'aprobado',
    notes: 'Corte facturable aprobado sin glosas. Próxima acta programada para el 25 de abril.',
    fileRef: 'ACTA-04-LAMITECH.pdf',
  },
  {
    id: 'doc-4',
    tenantId: 'ilk',
    docType: 'reunion',
    code: 'MIN-HSE-2026-19',
    title: 'Comité Semanal HSE, SLA Mamonal y Corte de Jueves',
    frontId: 'f-esen',
    frontName: 'Esenttia Polipropileno',
    clientName: 'Esenttia S.A.',
    ownerName: 'Ing. Diana Correa',
    documentDate: '2026-04-11',
    budgetCop: 165000000,
    spentCop: 74200000,
    progressPct: 45,
    plannedDays: 90,
    elapsedDays: 41,
    status: 'en_revision',
    notes: 'Compromisos: cerrar sobrantes FEFO antes del viernes y optimizar entregas de lunes.',
    fileRef: 'MINUTA-COMITE-SEMANA15.pdf',
  },
  {
    id: 'doc-5',
    tenantId: 'cc',
    docType: 'contrato',
    code: 'CTR-CC-2026-03',
    title: 'Contrato Mantenimiento Terminal Graneles CC',
    frontId: 'f-cc-1',
    frontName: 'CC Terminal Graneles',
    clientName: 'Empresa CC',
    ownerName: 'Ing. Ricardo Blanco',
    documentDate: '2026-02-20',
    budgetCop: 310000000,
    spentCop: 175000000,
    progressPct: 60,
    plannedDays: 75,
    elapsedDays: 43,
    status: 'vigente',
    notes: 'Operación multitenant aislada con reporte semanal de costos de alquileres.',
    fileRef: 'CTR-CC-GRANELES.pdf',
  },
];

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const readString = (value: unknown): string | null =>
  typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;

const readNumber = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
};

const readBoolean = (value: unknown): boolean | null => {
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return null;
};

const extractArray = (payload: unknown, keys: string[]): Record<string, unknown>[] => {
  if (Array.isArray(payload)) {
    return payload
      .map((item) => asRecord(item))
      .filter((item): item is Record<string, unknown> => item !== null);
  }
  const obj = asRecord(payload);
  if (!obj) return [];

  for (const key of keys) {
    const candidate = obj[key];
    if (Array.isArray(candidate)) {
      return candidate
        .map((item) => asRecord(item))
        .filter((item): item is Record<string, unknown> => item !== null);
    }
  }
  return [];
};

const extractRecord = (payload: unknown, keys: string[]): Record<string, unknown> | null => {
  const obj = asRecord(payload);
  if (!obj) return null;
  for (const key of keys) {
    const nested = asRecord(obj[key]);
    if (nested) return nested;
  }
  return obj;
};

const resolveTenant = (raw: Record<string, unknown>, fallback: TenantId): TenantId => {
  const candidate =
    readString(raw.tenantId) ?? readString(raw.tenantSlug) ?? readString(raw.tenant);
  if (candidate === 'ilk' || candidate === 'cc') return candidate;
  return fallback;
};

const normalizeRentalCategory = (raw: unknown): RentalItem['category'] => {
  const val = (readString(raw) ?? '').toLowerCase();
  if (val === 'andamio' || val === 'montacarga' || val === 'equipo' || val === 'generador') {
    return val;
  }
  if (val.includes('andam')) return 'andamio';
  if (val.includes('monta') || val.includes('grua')) return 'montacarga';
  if (val.includes('gen') || val.includes('planta')) return 'generador';
  return 'equipo';
};

const normalizeOwnership = (raw: unknown): RentalItem['ownership'] => {
  const val = (readString(raw) ?? '').toLowerCase();
  return val === 'propio' ? 'propio' : 'alquilado';
};

const normalizeRentalStatus = (raw: unknown): RentalItem['status'] => {
  const val = (readString(raw) ?? '').toLowerCase();
  if (val === 'activo' || val === 'alerta_tope' || val === 'en_devolucion' || val === 'pausado') {
    return val;
  }
  if (val === 'standby' || val === 'stand_by') return 'pausado';
  if (val === 'devuelto' || val === 'retornado' || val === 'cerrado') return 'en_devolucion';
  return 'activo';
};

export function normalizeRental(
  raw: Record<string, unknown>,
  fallbackTenant: TenantId,
): RentalItem {
  const id = readString(raw.id) ?? `r-${Math.random().toString(36).slice(2, 8)}`;
  const startedAtIso =
    readString(raw.startedAtIso) ?? readString(raw.startedAt) ?? new Date().toISOString();
  const minHours = readNumber(raw.minHours) ?? 4;
  const maxHours = readNumber(raw.maxHours) ?? 40;
  const elapsedHours = readNumber(raw.elapsedHours) ?? 0;

  return {
    id,
    tenantId: resolveTenant(raw, fallbackTenant),
    code: readString(raw.code) ?? `EQ-${id.slice(0, 6).toUpperCase()}`,
    name: readString(raw.name) ?? readString(raw.assetName) ?? 'Equipo en frente',
    category: normalizeRentalCategory(raw.category),
    ownership: normalizeOwnership(raw.ownership ?? raw.ownershipType),
    supplier: readString(raw.supplier) ?? readString(raw.providerName) ?? 'Proveedor externo',
    frontId: readString(raw.frontId) ?? readString(raw.projectId) ?? 'f-yara',
    frontName: readString(raw.frontName) ?? readString(raw.projectName) ?? 'Frente Mamonal',
    hourlyRateCop: readNumber(raw.hourlyRateCop) ?? readNumber(raw.hourlyRate) ?? 0,
    minHours,
    maxHours: Math.max(maxHours, 1),
    elapsedHours,
    startedAtIso,
    status: normalizeRentalStatus(raw.status),
  };
}

export function normalizeRentalList(payload: unknown, fallbackTenant: TenantId): RentalItem[] {
  return extractArray(payload, ['rentals', 'items', 'data']).map((r) =>
    normalizeRental(r, fallbackTenant),
  );
}

const normalizeChecklistStatus = (raw: unknown): ChecklistItemStatus => {
  const val = (readString(raw) ?? '').toLowerCase();
  if (
    val === 'pendiente' ||
    val === 'completo' ||
    val === 'parcial' ||
    val === 'faltante' ||
    val === 'danado'
  ) {
    return val;
  }
  return 'pendiente';
};

const normalizePurchaseItem = (
  raw: Record<string, unknown>,
  idx: number,
): PurchaseChecklistItem => ({
  id: readString(raw.id) ?? `pi-${idx}-${Math.random().toString(36).slice(2, 6)}`,
  sku: readString(raw.sku) ?? `SKU-${idx + 1}`,
  description: readString(raw.description) ?? 'Ítem de orden de compra',
  unit: readString(raw.unit) ?? 'und',
  orderedQty: readNumber(raw.orderedQty) ?? 1,
  receivedQty: readNumber(raw.receivedQty) ?? 0,
  status: normalizeChecklistStatus(raw.status),
  notes: readString(raw.notes) ?? '',
});

const normalizePurchaseStatus = (raw: unknown): DirectPurchaseOrder['status'] => {
  const val = (readString(raw) ?? '').toLowerCase();
  if (val === 'cerrada' || val === 'recibida' || val === 'abierta') return val;
  return 'abierta';
};

export function normalizePurchase(
  raw: Record<string, unknown>,
  fallbackTenant: TenantId,
): DirectPurchaseOrder {
  const id = readString(raw.id) ?? `po-${Math.random().toString(36).slice(2, 8)}`;
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const items = rawItems
    .map((it) => asRecord(it))
    .filter((it): it is Record<string, unknown> => it !== null)
    .map(normalizePurchaseItem);

  return {
    id,
    tenantId: resolveTenant(raw, fallbackTenant),
    poNumber: readString(raw.poNumber) ?? readString(raw.orderNumber) ?? `OC-${id.slice(0, 6)}`,
    remisionNumber: readString(raw.remisionNumber) ?? 'REM-PENDIENTE',
    supplier: readString(raw.supplier) ?? readString(raw.supplierName) ?? 'Proveedor industrial',
    frontId: readString(raw.frontId) ?? readString(raw.projectId) ?? 'f-yara',
    frontName: readString(raw.frontName) ?? readString(raw.projectName) ?? 'Frente Mamonal',
    receiverName: readString(raw.receiverName) ?? 'Supervisor de frente',
    etaLabel: readString(raw.etaLabel) ?? 'En recepción en frente',
    status: normalizePurchaseStatus(raw.status),
    signatureDataUrl: readString(raw.signatureDataUrl),
    signatureHash: readString(raw.signatureHash),
    signedAt: readString(raw.signedAt) ?? readString(raw.receivedAt),
    items,
  };
}

export function normalizePurchaseList(
  payload: unknown,
  fallbackTenant: TenantId,
): DirectPurchaseOrder[] {
  return extractArray(payload, ['purchases', 'orders', 'items', 'data']).map((p) =>
    normalizePurchase(p, fallbackTenant),
  );
}

const computeDaysToExpiry = (expiryDate: string): number => {
  const target = new Date(expiryDate).getTime();
  if (Number.isNaN(target)) return 30;
  return Math.ceil((target - Date.now()) / (1000 * 60 * 60 * 24));
};

const normalizeMaterialStatus = (
  raw: unknown,
  daysToExpiry: number,
  reusableLeftover: boolean,
): MaterialFefoStatus => {
  const val = (readString(raw) ?? '').toLowerCase();
  if (
    val === 'vencido' ||
    val === 'por_vencer' ||
    val === 'vigente' ||
    val === 'sobrante_reutilizable'
  ) {
    return val;
  }
  if (daysToExpiry <= 0) return 'vencido';
  if (daysToExpiry <= 30) return 'por_vencer';
  if (reusableLeftover) return 'sobrante_reutilizable';
  return 'vigente';
};

export function normalizeMaterial(
  raw: Record<string, unknown>,
  fallbackTenant: TenantId,
): SiteMaterialBatch {
  const id = readString(raw.id) ?? `mat-${Math.random().toString(36).slice(2, 8)}`;
  const expiryDate =
    readString(raw.expiryDate) ??
    readString(raw.expiresAt)?.slice(0, 10) ??
    new Date(Date.now() + 45 * 86_400_000).toISOString().slice(0, 10);
  const manufacturedDate =
    readString(raw.manufacturedDate) ??
    readString(raw.manufacturedAt)?.slice(0, 10) ??
    new Date().toISOString().slice(0, 10);
  const daysToExpiry = readNumber(raw.daysToExpiry) ?? computeDaysToExpiry(expiryDate);
  const reusableLeftover = readBoolean(raw.reusableLeftover) ?? daysToExpiry > 0;

  return {
    id,
    tenantId: resolveTenant(raw, fallbackTenant),
    code: readString(raw.code) ?? readString(raw.materialCode) ?? `MAT-${id.slice(0, 5)}`,
    name: readString(raw.name) ?? readString(raw.materialName) ?? 'Material de obra',
    container: readString(raw.container) ?? readString(raw.containerCode) ?? 'Contenedor Obra',
    lot: readString(raw.lot) ?? readString(raw.lotNumber) ?? 'LOT-001',
    frontId: readString(raw.frontId) ?? readString(raw.projectId) ?? 'f-yara',
    frontName: readString(raw.frontName) ?? readString(raw.projectName) ?? 'Frente Mamonal',
    quantity: readNumber(raw.quantity) ?? readNumber(raw.remainingQuantity) ?? 0,
    unit: readString(raw.unit) ?? 'und',
    manufacturedDate,
    expiryDate,
    daysToExpiry,
    status: normalizeMaterialStatus(raw.status, daysToExpiry, reusableLeftover),
    reusableLeftover,
  };
}

export function normalizeMaterialList(
  payload: unknown,
  fallbackTenant: TenantId,
): SiteMaterialBatch[] {
  return extractArray(payload, ['materials', 'batches', 'items', 'data']).map((m) =>
    normalizeMaterial(m, fallbackTenant),
  );
}

const normalizeDocType = (raw: unknown): ProjectDocType => {
  const val = (readString(raw) ?? '').toLowerCase();
  if (val === 'cotizacion' || val === 'contrato' || val === 'acta' || val === 'reunion') {
    return val;
  }
  return 'acta';
};

const normalizeDocStatus = (raw: unknown): ProjectDocStatus => {
  const val = (readString(raw) ?? '').toLowerCase();
  if (val === 'vigente' || val === 'en_revision' || val === 'aprobado' || val === 'cerrado') {
    return val;
  }
  return 'vigente';
};

export function normalizeDocument(
  raw: Record<string, unknown>,
  fallbackTenant: TenantId,
): ProjectDocumentRecord {
  const id = readString(raw.id) ?? `doc-${Math.random().toString(36).slice(2, 8)}`;
  const plannedDays = Math.max(1, readNumber(raw.plannedDays) ?? 30);
  const elapsedDays = Math.max(0, readNumber(raw.elapsedDays) ?? 0);
  const progressPct = Math.min(100, Math.max(0, readNumber(raw.progressPct) ?? 0));

  return {
    id,
    tenantId: resolveTenant(raw, fallbackTenant),
    docType: normalizeDocType(raw.docType ?? raw.category),
    code: readString(raw.code) ?? `DOC-${id.slice(0, 6).toUpperCase()}`,
    title: readString(raw.title) ?? 'Documento de proyecto',
    frontId: readString(raw.frontId) ?? readString(raw.projectId) ?? 'f-yara',
    frontName: readString(raw.frontName) ?? readString(raw.projectName) ?? 'Frente Mamonal',
    clientName: readString(raw.clientName) ?? readString(raw.client) ?? 'Cliente Mamonal',
    ownerName: readString(raw.ownerName) ?? readString(raw.uploadedBy) ?? 'Director de Obra',
    documentDate:
      readString(raw.documentDate) ??
      readString(raw.createdAt)?.slice(0, 10) ??
      new Date().toISOString().slice(0, 10),
    budgetCop: Math.max(0, readNumber(raw.budgetCop) ?? readNumber(raw.budget) ?? 0),
    spentCop: Math.max(0, readNumber(raw.spentCop) ?? readNumber(raw.spent) ?? 0),
    progressPct,
    plannedDays,
    elapsedDays,
    status: normalizeDocStatus(raw.status),
    notes: readString(raw.notes) ?? '',
    fileRef: readString(raw.fileRef) ?? readString(raw.fileKey) ?? undefined,
  };
}

export function normalizeDocumentList(
  payload: unknown,
  fallbackTenant: TenantId,
): ProjectDocumentRecord[] {
  return extractArray(payload, ['documents', 'items', 'data']).map((d) =>
    normalizeDocument(d, fallbackTenant),
  );
}

export function normalizeSingleRecord<T>(
  payload: unknown,
  keys: string[],
  normalizer: (raw: Record<string, unknown>, tenantId: TenantId) => T,
  tenantId: TenantId,
): T | null {
  const rec = extractRecord(payload, keys);
  return rec ? normalizer(rec, tenantId) : null;
}

const extractErrorMessage = (payload: unknown, fallback: string): string => {
  const obj = asRecord(payload);
  if (!obj) return fallback;
  const nestedError = asRecord(obj.error);
  return readString(nestedError?.message) ?? readString(obj.message) ?? fallback;
};

export async function fetchPhase1List<T>(
  resource: Phase1Resource,
  tenantId: TenantId,
  normalizer: (payload: unknown, tenantId: TenantId) => T[],
): Promise<{ ok: true; data: T[] } | { ok: false; error: string }> {
  try {
    const response = await fetch(
      `/api/phase1/${resource}?tenantId=${encodeURIComponent(tenantId)}`,
      { cache: 'no-store' },
    );
    const payload = (await response.json().catch(() => null)) as unknown;
    if (!response.ok) {
      return {
        ok: false,
        error: extractErrorMessage(payload, `Error ${response.status} consultando ${resource}`),
      };
    }
    return { ok: true, data: normalizer(payload, tenantId) };
  } catch {
    return { ok: false, error: `Sin conexión con /api/phase1/${resource}` };
  }
}

export async function createPhase1Item(
  resource: Phase1Resource,
  body: Record<string, unknown>,
): Promise<{ ok: true; payload: unknown } | { ok: false; error: string }> {
  try {
    const response = await fetch(`/api/phase1/${resource}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
    const payload = (await response.json().catch(() => null)) as unknown;
    if (!response.ok) {
      return {
        ok: false,
        error: extractErrorMessage(payload, `Error ${response.status} creando registro`),
      };
    }
    return { ok: true, payload };
  } catch {
    return { ok: false, error: `No se pudo conectar con /api/phase1/${resource}` };
  }
}

export async function patchPhase1Item(
  resource: Phase1Resource,
  id: string,
  body: Record<string, unknown>,
): Promise<{ ok: true; payload: unknown } | { ok: false; error: string }> {
  try {
    const response = await fetch(`/api/phase1/${resource}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
    const payload = (await response.json().catch(() => null)) as unknown;
    if (!response.ok) {
      return {
        ok: false,
        error: extractErrorMessage(payload, `Error ${response.status} actualizando registro`),
      };
    }
    return { ok: true, payload };
  } catch {
    return { ok: false, error: `No se pudo conectar con /api/phase1/${resource}/${id}` };
  }
}
