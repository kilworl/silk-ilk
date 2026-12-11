import crypto from 'node:crypto';
import type pg from 'pg';

export interface Phase1Rental {
  id: string;
  tenantId: string;
  assetName: string;
  category: string;
  ownershipType: string;
  providerName: string | null;
  projectName: string;
  hourlyRate: number;
  minHours: number;
  maxHours: number;
  status: string;
  startedAt: string;
  returnedAt: string | null;
  notes: string | null;
}

export interface CreateRentalInput {
  tenantId?: string;
  assetName: string;
  category: string;
  ownershipType: string;
  providerName?: string | null;
  projectName: string;
  hourlyRate?: number;
  minHours?: number;
  maxHours?: number;
  status?: string;
  startedAt?: string;
  notes?: string | null;
}

export interface UpdateRentalInput {
  assetName?: string;
  category?: string;
  ownershipType?: string;
  providerName?: string | null;
  projectName?: string;
  hourlyRate?: number;
  minHours?: number;
  maxHours?: number;
  status?: string;
  returnedAt?: string | null;
  notes?: string | null;
}

export interface PurchaseOrderItem {
  name: string;
  unit: string;
  expectedQty: number;
  receivedQty: number;
  checked: boolean;
}

export interface Phase1PurchaseOrder {
  id: string;
  tenantId: string;
  code: string;
  projectName: string;
  supplierName: string;
  deliveryMode: string;
  buyerName: string;
  receiverName: string | null;
  status: string;
  items: PurchaseOrderItem[];
  photoUrls: string[];
  signatureDataUrl: string | null;
  notes: string | null;
  createdAt: string;
  closedAt: string | null;
}

export interface CreatePurchaseInput {
  tenantId?: string;
  code?: string;
  projectName: string;
  supplierName: string;
  deliveryMode?: string;
  buyerName: string;
  receiverName?: string | null;
  status?: string;
  items?: PurchaseOrderItem[];
  photoUrls?: string[];
  signatureDataUrl?: string | null;
  notes?: string | null;
}

export interface UpdatePurchaseInput {
  projectName?: string;
  supplierName?: string;
  deliveryMode?: string;
  buyerName?: string;
  receiverName?: string | null;
  status?: string;
  items?: PurchaseOrderItem[];
  photoUrls?: string[];
  signatureDataUrl?: string | null;
  notes?: string | null;
  closedAt?: string | null;
}

export interface Phase1MaterialBatch {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  projectName: string;
  containerCode: string;
  unit: string;
  quantity: number;
  remainingQuantity: number;
  manufacturedAt: string;
  expiresAt: string;
  observations: string | null;
  createdAt: string;
}

export interface CreateMaterialInput {
  tenantId?: string;
  code?: string;
  name: string;
  projectName: string;
  containerCode: string;
  unit?: string;
  quantity: number;
  remainingQuantity?: number;
  manufacturedAt: string;
  expiresAt: string;
  observations?: string | null;
}

export interface UpdateMaterialInput {
  name?: string;
  projectName?: string;
  containerCode?: string;
  unit?: string;
  quantity?: number;
  remainingQuantity?: number;
  manufacturedAt?: string;
  expiresAt?: string;
  observations?: string | null;
}

export interface Phase1ProjectDoc {
  id: string;
  tenantId: string;
  projectName: string;
  docType: string;
  title: string;
  url: string | null;
  budgetCop: number;
  spentCop: number;
  progressPct: number;
  plannedDays: number;
  elapsedDays: number;
  notes: string | null;
  createdAt: string;
}

export interface CreateDocumentInput {
  tenantId?: string;
  projectName: string;
  docType: string;
  title: string;
  url?: string | null;
  budgetCop?: number;
  spentCop?: number;
  progressPct?: number;
  plannedDays?: number;
  elapsedDays?: number;
  notes?: string | null;
}

interface RentalRow {
  id: string;
  tenant_id: string;
  asset_name: string;
  category: string;
  ownership_type: string;
  provider_name: string | null;
  project_name: string;
  hourly_rate: number;
  min_hours: number;
  max_hours: number;
  status: string;
  started_at: Date | string;
  returned_at: Date | string | null;
  notes: string | null;
}

interface PurchaseRow {
  id: string;
  tenant_id: string;
  code: string;
  project_name: string;
  supplier_name: string;
  delivery_mode: string;
  buyer_name: string;
  receiver_name: string | null;
  status: string;
  items: unknown;
  photo_urls: unknown;
  signature_data_url: string | null;
  notes: string | null;
  created_at: Date | string;
  closed_at: Date | string | null;
}

interface MaterialRow {
  id: string;
  tenant_id: string;
  code: string;
  name: string;
  project_name: string;
  container_code: string;
  unit: string;
  quantity: number;
  remaining_quantity: number;
  manufactured_at: Date | string;
  expires_at: Date | string;
  observations: string | null;
  created_at: Date | string;
}

interface DocumentRow {
  id: string;
  tenant_id: string;
  project_name: string;
  doc_type: string;
  title: string;
  url: string | null;
  budget_cop: number;
  spent_cop: number;
  progress_pct: number;
  planned_days: number;
  elapsed_days: number;
  notes: string | null;
  created_at: Date | string;
}

const CREATE_TABLES_SQL = `
CREATE TABLE IF NOT EXISTS p1_rentals (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ilk',
  asset_name TEXT NOT NULL,
  category TEXT NOT NULL,
  ownership_type TEXT NOT NULL,
  provider_name TEXT,
  project_name TEXT NOT NULL,
  hourly_rate DOUBLE PRECISION NOT NULL DEFAULT 0,
  min_hours DOUBLE PRECISION NOT NULL DEFAULT 0,
  max_hours DOUBLE PRECISION NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'activo',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  returned_at TIMESTAMPTZ,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS p1_purchase_orders (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ilk',
  code TEXT NOT NULL,
  project_name TEXT NOT NULL,
  supplier_name TEXT NOT NULL,
  delivery_mode TEXT NOT NULL DEFAULT 'directo_frente',
  buyer_name TEXT NOT NULL,
  receiver_name TEXT,
  status TEXT NOT NULL DEFAULT 'en_transito',
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  photo_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  signature_data_url TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS p1_material_batches (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ilk',
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  project_name TEXT NOT NULL,
  container_code TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'und',
  quantity DOUBLE PRECISION NOT NULL DEFAULT 0,
  remaining_quantity DOUBLE PRECISION NOT NULL DEFAULT 0,
  manufactured_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  observations TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS p1_project_docs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL DEFAULT 'ilk',
  project_name TEXT NOT NULL,
  doc_type TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT,
  budget_cop DOUBLE PRECISION NOT NULL DEFAULT 0,
  spent_cop DOUBLE PRECISION NOT NULL DEFAULT 0,
  progress_pct INTEGER NOT NULL DEFAULT 0,
  planned_days INTEGER NOT NULL DEFAULT 30,
  elapsed_days INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

const toIso = (value: Date | string | null | undefined): string | null => {
  if (value == null) return null;
  return value instanceof Date ? value.toISOString() : String(value);
};

const parseJsonArray = <T>(raw: unknown): T[] => {
  if (Array.isArray(raw)) {
    return raw as T[];
  }
  if (typeof raw === 'string') {
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
};

const mapRentalRow = (row: RentalRow): Phase1Rental => ({
  id: row.id,
  tenantId: row.tenant_id,
  assetName: row.asset_name,
  category: row.category,
  ownershipType: row.ownership_type,
  providerName: row.provider_name ?? null,
  projectName: row.project_name,
  hourlyRate: Number(row.hourly_rate),
  minHours: Number(row.min_hours),
  maxHours: Number(row.max_hours),
  status: row.status,
  startedAt: toIso(row.started_at) ?? new Date().toISOString(),
  returnedAt: toIso(row.returned_at),
  notes: row.notes ?? null,
});

const mapPurchaseRow = (row: PurchaseRow): Phase1PurchaseOrder => ({
  id: row.id,
  tenantId: row.tenant_id,
  code: row.code,
  projectName: row.project_name,
  supplierName: row.supplier_name,
  deliveryMode: row.delivery_mode,
  buyerName: row.buyer_name,
  receiverName: row.receiver_name ?? null,
  status: row.status,
  items: parseJsonArray<PurchaseOrderItem>(row.items),
  photoUrls: parseJsonArray<string>(row.photo_urls),
  signatureDataUrl: row.signature_data_url ?? null,
  notes: row.notes ?? null,
  createdAt: toIso(row.created_at) ?? new Date().toISOString(),
  closedAt: toIso(row.closed_at),
});

const mapMaterialRow = (row: MaterialRow): Phase1MaterialBatch => ({
  id: row.id,
  tenantId: row.tenant_id,
  code: row.code,
  name: row.name,
  projectName: row.project_name,
  containerCode: row.container_code,
  unit: row.unit,
  quantity: Number(row.quantity),
  remainingQuantity: Number(row.remaining_quantity),
  manufacturedAt: toIso(row.manufactured_at) ?? new Date().toISOString(),
  expiresAt: toIso(row.expires_at) ?? new Date().toISOString(),
  observations: row.observations ?? null,
  createdAt: toIso(row.created_at) ?? new Date().toISOString(),
});

const mapDocumentRow = (row: DocumentRow): Phase1ProjectDoc => ({
  id: row.id,
  tenantId: row.tenant_id,
  projectName: row.project_name,
  docType: row.doc_type,
  title: row.title,
  url: row.url ?? null,
  budgetCop: Number(row.budget_cop),
  spentCop: Number(row.spent_cop),
  progressPct: Number(row.progress_pct),
  plannedDays: Number(row.planned_days),
  elapsedDays: Number(row.elapsed_days),
  notes: row.notes ?? null,
  createdAt: toIso(row.created_at) ?? new Date().toISOString(),
});

const daysFromNowIso = (days: number): string =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

const buildSeedRentals = (): Phase1Rental[] => [
  {
    id: 'seed-rental-ilk-1',
    tenantId: 'ilk',
    assetName: 'Planta Eléctrica Caterpillar 150 kVA',
    category: 'Generación',
    ownershipType: 'alquilado',
    providerName: 'Equipos Industriales Mamonal S.A.S.',
    projectName: 'Yara - Parada Planta Amoniaco',
    hourlyRate: 185000,
    minHours: 8,
    maxHours: 240,
    status: 'activo',
    startedAt: daysFromNowIso(-6),
    returnedAt: null,
    notes: 'Operando en frente de soldadura zona norte. Revisión aceite cada 100h.',
  },
  {
    id: 'seed-rental-ilk-2',
    tenantId: 'ilk',
    assetName: 'Manlift Articulado Genie Z-45/25',
    category: 'Trabajo en Alturas',
    ownershipType: 'alquilado',
    providerName: 'Alturas del Caribe Ltda.',
    projectName: 'Ecopetrol Reficar - Mantenimiento Tubería',
    hourlyRate: 145000,
    minHours: 4,
    maxHours: 160,
    status: 'activo',
    startedAt: daysFromNowIso(-4),
    returnedAt: null,
    notes: 'Certificado ONAC vigente hasta diciembre. Operador asignado: M. Julio.',
  },
  {
    id: 'seed-rental-ilk-3',
    tenantId: 'ilk',
    assetName: 'Compresor Atlas Copco XAS 185',
    category: 'Aire Comprimido',
    ownershipType: 'propio',
    providerName: null,
    projectName: 'Lamitech - Línea Prensado 2',
    hourlyRate: 78000,
    minHours: 4,
    maxHours: 180,
    status: 'activo',
    startedAt: daysFromNowIso(-9),
    returnedAt: null,
    notes: 'Equipo propio ILK asignado a sandblasting y limpieza industrial.',
  },
  {
    id: 'seed-rental-ilk-4',
    tenantId: 'ilk',
    assetName: 'Andamio Certificado Multidireccional 18m',
    category: 'Andamiaje',
    ownershipType: 'alquilado',
    providerName: 'Layher Costa Caribe',
    projectName: 'Artelcol - Bodega Resinas',
    hourlyRate: 42000,
    minHours: 24,
    maxHours: 360,
    status: 'devuelto',
    startedAt: daysFromNowIso(-20),
    returnedAt: daysFromNowIso(-2),
    notes: 'Devuelto completo con acta firmada sin novedades.',
  },
  {
    id: 'seed-rental-cc-1',
    tenantId: 'cc',
    assetName: 'Vibrocompactador Wacker Neuson DPU 6555',
    category: 'Compactación',
    ownershipType: 'alquilado',
    providerName: 'RentaMaq Cartagena',
    projectName: 'CC - Torre Residencial Bocagrande',
    hourlyRate: 95000,
    minHours: 8,
    maxHours: 120,
    status: 'activo',
    startedAt: daysFromNowIso(-3),
    returnedAt: null,
    notes: 'Compactación de sub-base parqueadero sótano 1.',
  },
];

const buildSeedPurchases = (): Phase1PurchaseOrder[] => [
  {
    id: 'seed-po-ilk-1',
    tenantId: 'ilk',
    code: 'OC-ILK-2041',
    projectName: 'Yara - Parada Planta Amoniaco',
    supplierName: 'Ferretería Industrial Mamonal',
    deliveryMode: 'directo_frente',
    buyerName: 'Andrea Morales',
    receiverName: 'Carlos Pájaro',
    status: 'en_transito',
    items: [
      {
        name: 'Disco de corte 7" inoxidable',
        unit: 'und',
        expectedQty: 120,
        receivedQty: 0,
        checked: false,
      },
      {
        name: 'Electrodo E7018 1/8" x 5kg',
        unit: 'caja',
        expectedQty: 25,
        receivedQty: 0,
        checked: false,
      },
      {
        name: 'Guante vaqueta reforzado',
        unit: 'par',
        expectedQty: 40,
        receivedQty: 0,
        checked: false,
      },
    ],
    photoUrls: [],
    signatureDataUrl: null,
    notes: 'Entrega directa en portería 2 de Yara antes de las 14:00.',
    createdAt: daysFromNowIso(-1),
    closedAt: null,
  },
  {
    id: 'seed-po-ilk-2',
    tenantId: 'ilk',
    code: 'OC-ILK-2038',
    projectName: 'Ecopetrol Reficar - Mantenimiento Tubería',
    supplierName: 'Suministros Petroquímicos S.A.',
    deliveryMode: 'directo_frente',
    buyerName: 'Andrea Morales',
    receiverName: 'Luis Fernando Díaz',
    status: 'cerrado',
    items: [
      {
        name: 'Espárrago B7 3/4" x 6" con tuercas',
        unit: 'und',
        expectedQty: 200,
        receivedQty: 200,
        checked: true,
      },
      {
        name: 'Empaque espirometálico 6" 300#',
        unit: 'und',
        expectedQty: 30,
        receivedQty: 30,
        checked: true,
      },
    ],
    photoUrls: ['https://cdn.ilk.example/evidencias/oc-2038-remision.jpg'],
    signatureDataUrl:
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    notes: 'Recibido conforme en frente de obra Reficar con remisión #8841.',
    createdAt: daysFromNowIso(-5),
    closedAt: daysFromNowIso(-4),
  },
  {
    id: 'seed-po-ilk-3',
    tenantId: 'ilk',
    code: 'OC-ILK-2044',
    projectName: 'Lamitech - Línea Prensado 2',
    supplierName: 'Pinturas y Recubrimientos del Norte',
    deliveryMode: 'bodega_central',
    buyerName: 'Jorge Sierra',
    receiverName: 'Pedro Castellón',
    status: 'recibido_parcial',
    items: [
      {
        name: 'Epóxico Anticorrosivo Gris Galón',
        unit: 'gal',
        expectedQty: 40,
        receivedQty: 28,
        checked: true,
      },
      {
        name: 'Thinner Epóxico Industrial',
        unit: 'gal',
        expectedQty: 15,
        receivedQty: 15,
        checked: true,
      },
    ],
    photoUrls: [],
    signatureDataUrl: null,
    notes: 'Faltan 12 galones de epóxico comprometidos para entrega mañana.',
    createdAt: daysFromNowIso(-2),
    closedAt: null,
  },
  {
    id: 'seed-po-cc-1',
    tenantId: 'cc',
    code: 'OC-CC-1012',
    projectName: 'CC - Torre Residencial Bocagrande',
    supplierName: 'Distribuidora Eléctrica Bolívar',
    deliveryMode: 'directo_frente',
    buyerName: 'Sofía Mendoza',
    receiverName: 'Andrés Salgado',
    status: 'en_transito',
    items: [
      {
        name: 'Cable THHN #12 AWG Rojo (Rollo 100m)',
        unit: 'rollo',
        expectedQty: 18,
        receivedQty: 0,
        checked: false,
      },
      {
        name: 'Tubería EMT 3/4" x 3m',
        unit: 'und',
        expectedQty: 90,
        receivedQty: 0,
        checked: false,
      },
    ],
    photoUrls: [],
    signatureDataUrl: null,
    notes: 'Descargar en zona de acopio piso 1.',
    createdAt: daysFromNowIso(-1),
    closedAt: null,
  },
];

const buildSeedMaterials = (): Phase1MaterialBatch[] => [
  {
    id: 'seed-mat-ilk-1',
    tenantId: 'ilk',
    code: 'LOT-EPX-901',
    name: 'Recubrimiento Epóxico Marina High-Build Comp A+B',
    projectName: 'Yara - Parada Planta Amoniaco',
    containerCode: 'CONT-MAM-01',
    unit: 'gal',
    quantity: 60,
    remainingQuantity: 18,
    manufacturedAt: daysFromNowIso(-320),
    expiresAt: daysFromNowIso(12),
    observations: 'Priorizar consumo esta semana; próximo a vencer.',
    createdAt: daysFromNowIso(-30),
  },
  {
    id: 'seed-mat-ilk-2',
    tenantId: 'ilk',
    code: 'LOT-SIK-442',
    name: 'Sikadur 31 Hi-Mod Gel Adhesivo Epóxico',
    projectName: 'Ecopetrol Reficar - Mantenimiento Tubería',
    containerCode: 'CONT-REF-03',
    unit: 'kg',
    quantity: 120,
    remainingQuantity: 74,
    manufacturedAt: daysFromNowIso(-180),
    expiresAt: daysFromNowIso(95),
    observations: 'Almacenado en contenedor climatizado a 22°C.',
    createdAt: daysFromNowIso(-20),
  },
  {
    id: 'seed-mat-ilk-3',
    tenantId: 'ilk',
    code: 'LOT-CAT-118',
    name: 'Catalizador Poliuretano Alifático B',
    projectName: 'Artelcol - Bodega Resinas',
    containerCode: 'CONT-ART-02',
    unit: 'lt',
    quantity: 45,
    remainingQuantity: 9,
    manufacturedAt: daysFromNowIso(-380),
    expiresAt: daysFromNowIso(-3),
    observations: 'Lote vencido — segregado en cuarentena para disposición final.',
    createdAt: daysFromNowIso(-45),
  },
  {
    id: 'seed-mat-ilk-4',
    tenantId: 'ilk',
    code: 'LOT-SOL-774',
    name: 'Sellador Elastómero Poliuretano Gris',
    projectName: 'Lamitech - Línea Prensado 2',
    containerCode: 'CONT-LAM-01',
    unit: 'salchicha',
    quantity: 150,
    remainingQuantity: 112,
    manufacturedAt: daysFromNowIso(-90),
    expiresAt: daysFromNowIso(210),
    observations: 'Stock óptimo para cierre de juntas piso industrial.',
    createdAt: daysFromNowIso(-12),
  },
  {
    id: 'seed-mat-cc-1',
    tenantId: 'cc',
    code: 'LOT-CC-305',
    name: 'Aditivo Impermeabilizante Sika-1',
    projectName: 'CC - Torre Residencial Bocagrande',
    containerCode: 'BOD-BOC-01',
    unit: 'gal',
    quantity: 80,
    remainingQuantity: 52,
    manufacturedAt: daysFromNowIso(-120),
    expiresAt: daysFromNowIso(140),
    observations: 'Uso en tanque de reserva subterráneo.',
    createdAt: daysFromNowIso(-15),
  },
];

const buildSeedDocuments = (): Phase1ProjectDoc[] => [
  {
    id: 'seed-doc-ilk-1',
    tenantId: 'ilk',
    projectName: 'Yara - Parada Planta Amoniaco',
    docType: 'proyeccion',
    title: 'Curva S y Proyección Presupuestal Parada Yara Q4',
    url: 'https://docs.ilk.example/yara/curva-s-parada-q4.xlsx',
    budgetCop: 485000000,
    spentCop: 312000000,
    progressPct: 68,
    plannedDays: 45,
    elapsedDays: 29,
    notes: 'Avance 3% por encima de línea base; alquileres bajo control.',
    createdAt: daysFromNowIso(-10),
  },
  {
    id: 'seed-doc-ilk-2',
    tenantId: 'ilk',
    projectName: 'Ecopetrol Reficar - Mantenimiento Tubería',
    docType: 'planilla_excel',
    title: 'Control de Materiales, Juntas y Soldaduras Reficar',
    url: 'https://docs.ilk.example/reficar/control-materiales-v5.xlsx',
    budgetCop: 720000000,
    spentCop: 590000000,
    progressPct: 79,
    plannedDays: 60,
    elapsedDays: 51,
    notes: 'Pendiente cierre de 2 órdenes de compra directas en frente.',
    createdAt: daysFromNowIso(-8),
  },
  {
    id: 'seed-doc-ilk-3',
    tenantId: 'ilk',
    projectName: 'Lamitech - Línea Prensado 2',
    docType: 'plano',
    title: 'Planos Isométricos y Rutas de Contenedores Mamonal',
    url: 'https://docs.ilk.example/lamitech/isometricos-linea2.pdf',
    budgetCop: 260000000,
    spentCop: 145000000,
    progressPct: 54,
    plannedDays: 40,
    elapsedDays: 21,
    notes: 'Revisión Rev. C aprobada por interventoría Lamitech.',
    createdAt: daysFromNowIso(-6),
  },
  {
    id: 'seed-doc-ilk-4',
    tenantId: 'ilk',
    projectName: 'Artelcol - Bodega Resinas',
    docType: 'acta',
    title: 'Acta de Corte #2 y Balance de Consumibles',
    url: 'https://docs.ilk.example/artelcol/acta-corte-02.pdf',
    budgetCop: 195000000,
    spentCop: 171000000,
    progressPct: 88,
    plannedDays: 35,
    elapsedDays: 31,
    notes: 'Andamios devueltos; cierre técnico programado próxima semana.',
    createdAt: daysFromNowIso(-3),
  },
  {
    id: 'seed-doc-cc-1',
    tenantId: 'cc',
    projectName: 'CC - Torre Residencial Bocagrande',
    docType: 'proyeccion',
    title: 'Presupuesto Obra Gris y Flujo de Caja Torre Bocagrande',
    url: 'https://docs.cc.example/bocagrande/flujo-caja-v3.xlsx',
    budgetCop: 950000000,
    spentCop: 410000000,
    progressPct: 44,
    plannedDays: 120,
    elapsedDays: 52,
    notes: 'Ritmo de vaciado de losas acorde al cronograma contractual.',
    createdAt: daysFromNowIso(-5),
  },
];

export class Phase1OperationsStore {
  private readonly rentalsMem = new Map<string, Phase1Rental>();
  private readonly purchasesMem = new Map<string, Phase1PurchaseOrder>();
  private readonly materialsMem = new Map<string, Phase1MaterialBatch>();
  private readonly documentsMem = new Map<string, Phase1ProjectDoc>();
  private tablesReady: Promise<void> | null = null;

  constructor(private readonly pool?: pg.Pool) {
    if (!this.pool) {
      for (const item of buildSeedRentals()) this.rentalsMem.set(item.id, item);
      for (const item of buildSeedPurchases()) this.purchasesMem.set(item.id, item);
      for (const item of buildSeedMaterials()) this.materialsMem.set(item.id, item);
      for (const item of buildSeedDocuments()) this.documentsMem.set(item.id, item);
    }
  }

  private async ensureTables(): Promise<void> {
    if (!this.pool) return;
    if (!this.tablesReady) {
      this.tablesReady = (async () => {
        await this.pool!.query(CREATE_TABLES_SQL);
        await this.seedIfEmpty();
      })().catch((err) => {
        this.tablesReady = null;
        throw err;
      });
    }
    await this.tablesReady;
  }

  private async seedIfEmpty(): Promise<void> {
    if (!this.pool) return;

    const rentalsCount = await this.pool.query<{ count: number }>(
      'SELECT COUNT(*)::int AS count FROM p1_rentals',
    );
    if ((rentalsCount.rows[0]?.count ?? 0) === 0) {
      for (const r of buildSeedRentals()) {
        await this.pool.query(
          `INSERT INTO p1_rentals (
            id, tenant_id, asset_name, category, ownership_type, provider_name,
            project_name, hourly_rate, min_hours, max_hours, status, started_at, returned_at, notes
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::timestamptz,$13::timestamptz,$14)
          ON CONFLICT (id) DO NOTHING`,
          [
            r.id,
            r.tenantId,
            r.assetName,
            r.category,
            r.ownershipType,
            r.providerName,
            r.projectName,
            r.hourlyRate,
            r.minHours,
            r.maxHours,
            r.status,
            r.startedAt,
            r.returnedAt,
            r.notes,
          ],
        );
      }
    }

    const purchasesCount = await this.pool.query<{ count: number }>(
      'SELECT COUNT(*)::int AS count FROM p1_purchase_orders',
    );
    if ((purchasesCount.rows[0]?.count ?? 0) === 0) {
      for (const p of buildSeedPurchases()) {
        await this.pool.query(
          `INSERT INTO p1_purchase_orders (
            id, tenant_id, code, project_name, supplier_name, delivery_mode, buyer_name,
            receiver_name, status, items, photo_urls, signature_data_url, notes, created_at, closed_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12,$13,$14::timestamptz,$15::timestamptz)
          ON CONFLICT (id) DO NOTHING`,
          [
            p.id,
            p.tenantId,
            p.code,
            p.projectName,
            p.supplierName,
            p.deliveryMode,
            p.buyerName,
            p.receiverName,
            p.status,
            JSON.stringify(p.items),
            JSON.stringify(p.photoUrls),
            p.signatureDataUrl,
            p.notes,
            p.createdAt,
            p.closedAt,
          ],
        );
      }
    }

    const materialsCount = await this.pool.query<{ count: number }>(
      'SELECT COUNT(*)::int AS count FROM p1_material_batches',
    );
    if ((materialsCount.rows[0]?.count ?? 0) === 0) {
      for (const m of buildSeedMaterials()) {
        await this.pool.query(
          `INSERT INTO p1_material_batches (
            id, tenant_id, code, name, project_name, container_code, unit,
            quantity, remaining_quantity, manufactured_at, expires_at, observations, created_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::timestamptz,$11::timestamptz,$12,$13::timestamptz)
          ON CONFLICT (id) DO NOTHING`,
          [
            m.id,
            m.tenantId,
            m.code,
            m.name,
            m.projectName,
            m.containerCode,
            m.unit,
            m.quantity,
            m.remainingQuantity,
            m.manufacturedAt,
            m.expiresAt,
            m.observations,
            m.createdAt,
          ],
        );
      }
    }

    const docsCount = await this.pool.query<{ count: number }>(
      'SELECT COUNT(*)::int AS count FROM p1_project_docs',
    );
    if ((docsCount.rows[0]?.count ?? 0) === 0) {
      for (const d of buildSeedDocuments()) {
        await this.pool.query(
          `INSERT INTO p1_project_docs (
            id, tenant_id, project_name, doc_type, title, url,
            budget_cop, spent_cop, progress_pct, planned_days, elapsed_days, notes, created_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::timestamptz)
          ON CONFLICT (id) DO NOTHING`,
          [
            d.id,
            d.tenantId,
            d.projectName,
            d.docType,
            d.title,
            d.url,
            d.budgetCop,
            d.spentCop,
            d.progressPct,
            d.plannedDays,
            d.elapsedDays,
            d.notes,
            d.createdAt,
          ],
        );
      }
    }
  }

  // ==================== RENTALS ====================

  async listRentals(tenantId = 'ilk'): Promise<Phase1Rental[]> {
    if (!this.pool) {
      return [...this.rentalsMem.values()]
        .filter((r) => r.tenantId === tenantId)
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    }

    await this.ensureTables();
    const { rows } = await this.pool.query<RentalRow>(
      'SELECT * FROM p1_rentals WHERE tenant_id = $1 ORDER BY started_at DESC',
      [tenantId],
    );
    return rows.map(mapRentalRow);
  }

  async createRental(input: CreateRentalInput): Promise<Phase1Rental> {
    const id = crypto.randomUUID();
    const tenantId = input.tenantId ?? 'ilk';
    const startedAt = input.startedAt ?? new Date().toISOString();
    const status = input.status ?? 'activo';
    const hourlyRate = input.hourlyRate ?? 0;
    const minHours = input.minHours ?? 0;
    const maxHours = input.maxHours ?? 0;
    const providerName = input.providerName ?? null;
    const notes = input.notes ?? null;

    if (!this.pool) {
      const rental: Phase1Rental = {
        id,
        tenantId,
        assetName: input.assetName,
        category: input.category,
        ownershipType: input.ownershipType,
        providerName,
        projectName: input.projectName,
        hourlyRate,
        minHours,
        maxHours,
        status,
        startedAt,
        returnedAt: status === 'devuelto' ? startedAt : null,
        notes,
      };
      this.rentalsMem.set(id, rental);
      return rental;
    }

    await this.ensureTables();
    const returnedAt = status === 'devuelto' ? startedAt : null;
    const { rows } = await this.pool.query<RentalRow>(
      `INSERT INTO p1_rentals (
        id, tenant_id, asset_name, category, ownership_type, provider_name,
        project_name, hourly_rate, min_hours, max_hours, status, started_at, returned_at, notes
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::timestamptz,$13::timestamptz,$14)
      RETURNING *`,
      [
        id,
        tenantId,
        input.assetName,
        input.category,
        input.ownershipType,
        providerName,
        input.projectName,
        hourlyRate,
        minHours,
        maxHours,
        status,
        startedAt,
        returnedAt,
        notes,
      ],
    );
    return mapRentalRow(rows[0]!);
  }

  async updateRental(
    id: string,
    tenantId: string,
    patch: UpdateRentalInput,
  ): Promise<Phase1Rental | null> {
    const nowIso = new Date().toISOString();

    if (!this.pool) {
      const existing = this.rentalsMem.get(id);
      if (!existing || existing.tenantId !== tenantId) return null;
      const nextStatus = patch.status ?? existing.status;
      const nextReturnedAt =
        patch.returnedAt !== undefined
          ? patch.returnedAt
          : nextStatus === 'devuelto'
            ? (existing.returnedAt ?? nowIso)
            : existing.returnedAt;
      const updated: Phase1Rental = {
        ...existing,
        assetName: patch.assetName ?? existing.assetName,
        category: patch.category ?? existing.category,
        ownershipType: patch.ownershipType ?? existing.ownershipType,
        providerName: patch.providerName !== undefined ? patch.providerName : existing.providerName,
        projectName: patch.projectName ?? existing.projectName,
        hourlyRate: patch.hourlyRate ?? existing.hourlyRate,
        minHours: patch.minHours ?? existing.minHours,
        maxHours: patch.maxHours ?? existing.maxHours,
        status: nextStatus,
        returnedAt: nextReturnedAt,
        notes: patch.notes !== undefined ? patch.notes : existing.notes,
      };
      this.rentalsMem.set(id, updated);
      return updated;
    }

    await this.ensureTables();
    const existingRes = await this.pool.query<RentalRow>(
      'SELECT * FROM p1_rentals WHERE id = $1 AND tenant_id = $2 LIMIT 1',
      [id, tenantId],
    );
    if (!existingRes.rows[0]) return null;
    const existing = mapRentalRow(existingRes.rows[0]);

    const nextStatus = patch.status ?? existing.status;
    const nextReturnedAt =
      patch.returnedAt !== undefined
        ? patch.returnedAt
        : nextStatus === 'devuelto'
          ? (existing.returnedAt ?? nowIso)
          : existing.returnedAt;

    const { rows } = await this.pool.query<RentalRow>(
      `UPDATE p1_rentals
       SET asset_name = $3,
           category = $4,
           ownership_type = $5,
           provider_name = $6,
           project_name = $7,
           hourly_rate = $8,
           min_hours = $9,
           max_hours = $10,
           status = $11,
           returned_at = $12::timestamptz,
           notes = $13
       WHERE id = $1 AND tenant_id = $2
       RETURNING *`,
      [
        id,
        tenantId,
        patch.assetName ?? existing.assetName,
        patch.category ?? existing.category,
        patch.ownershipType ?? existing.ownershipType,
        patch.providerName !== undefined ? patch.providerName : existing.providerName,
        patch.projectName ?? existing.projectName,
        patch.hourlyRate ?? existing.hourlyRate,
        patch.minHours ?? existing.minHours,
        patch.maxHours ?? existing.maxHours,
        nextStatus,
        nextReturnedAt,
        patch.notes !== undefined ? patch.notes : existing.notes,
      ],
    );
    return rows[0] ? mapRentalRow(rows[0]) : null;
  }

  // ==================== PURCHASES ====================

  async listPurchases(tenantId = 'ilk'): Promise<Phase1PurchaseOrder[]> {
    if (!this.pool) {
      return [...this.purchasesMem.values()]
        .filter((p) => p.tenantId === tenantId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    await this.ensureTables();
    const { rows } = await this.pool.query<PurchaseRow>(
      'SELECT * FROM p1_purchase_orders WHERE tenant_id = $1 ORDER BY created_at DESC',
      [tenantId],
    );
    return rows.map(mapPurchaseRow);
  }

  async createPurchase(input: CreatePurchaseInput): Promise<Phase1PurchaseOrder> {
    const id = crypto.randomUUID();
    const tenantId = input.tenantId ?? 'ilk';
    const code = input.code ?? `OC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const deliveryMode = input.deliveryMode ?? 'directo_frente';
    const receiverName = input.receiverName ?? null;
    const status = input.status ?? 'en_transito';
    const items = input.items ?? [];
    const photoUrls = input.photoUrls ?? [];
    const signatureDataUrl = input.signatureDataUrl ?? null;
    const notes = input.notes ?? null;
    const nowIso = new Date().toISOString();
    const closedAt = status === 'cerrado' ? nowIso : null;

    if (!this.pool) {
      const po: Phase1PurchaseOrder = {
        id,
        tenantId,
        code,
        projectName: input.projectName,
        supplierName: input.supplierName,
        deliveryMode,
        buyerName: input.buyerName,
        receiverName,
        status,
        items,
        photoUrls,
        signatureDataUrl,
        notes,
        createdAt: nowIso,
        closedAt,
      };
      this.purchasesMem.set(id, po);
      return po;
    }

    await this.ensureTables();
    const { rows } = await this.pool.query<PurchaseRow>(
      `INSERT INTO p1_purchase_orders (
        id, tenant_id, code, project_name, supplier_name, delivery_mode, buyer_name,
        receiver_name, status, items, photo_urls, signature_data_url, notes, created_at, closed_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12,$13,$14::timestamptz,$15::timestamptz)
      RETURNING *`,
      [
        id,
        tenantId,
        code,
        input.projectName,
        input.supplierName,
        deliveryMode,
        input.buyerName,
        receiverName,
        status,
        JSON.stringify(items),
        JSON.stringify(photoUrls),
        signatureDataUrl,
        notes,
        nowIso,
        closedAt,
      ],
    );
    return mapPurchaseRow(rows[0]!);
  }

  async updatePurchase(
    id: string,
    tenantId: string,
    patch: UpdatePurchaseInput,
  ): Promise<Phase1PurchaseOrder | null> {
    const nowIso = new Date().toISOString();

    if (!this.pool) {
      const existing = this.purchasesMem.get(id);
      if (!existing || existing.tenantId !== tenantId) return null;
      const nextStatus = patch.status ?? existing.status;
      const nextClosedAt =
        patch.closedAt !== undefined
          ? patch.closedAt
          : nextStatus === 'cerrado'
            ? (existing.closedAt ?? nowIso)
            : existing.closedAt;
      const updated: Phase1PurchaseOrder = {
        ...existing,
        projectName: patch.projectName ?? existing.projectName,
        supplierName: patch.supplierName ?? existing.supplierName,
        deliveryMode: patch.deliveryMode ?? existing.deliveryMode,
        buyerName: patch.buyerName ?? existing.buyerName,
        receiverName: patch.receiverName !== undefined ? patch.receiverName : existing.receiverName,
        status: nextStatus,
        items: patch.items ?? existing.items,
        photoUrls: patch.photoUrls ?? existing.photoUrls,
        signatureDataUrl:
          patch.signatureDataUrl !== undefined ? patch.signatureDataUrl : existing.signatureDataUrl,
        notes: patch.notes !== undefined ? patch.notes : existing.notes,
        closedAt: nextClosedAt,
      };
      this.purchasesMem.set(id, updated);
      return updated;
    }

    await this.ensureTables();
    const existingRes = await this.pool.query<PurchaseRow>(
      'SELECT * FROM p1_purchase_orders WHERE id = $1 AND tenant_id = $2 LIMIT 1',
      [id, tenantId],
    );
    if (!existingRes.rows[0]) return null;
    const existing = mapPurchaseRow(existingRes.rows[0]);

    const nextStatus = patch.status ?? existing.status;
    const nextClosedAt =
      patch.closedAt !== undefined
        ? patch.closedAt
        : nextStatus === 'cerrado'
          ? (existing.closedAt ?? nowIso)
          : existing.closedAt;

    const { rows } = await this.pool.query<PurchaseRow>(
      `UPDATE p1_purchase_orders
       SET project_name = $3,
           supplier_name = $4,
           delivery_mode = $5,
           buyer_name = $6,
           receiver_name = $7,
           status = $8,
           items = $9::jsonb,
           photo_urls = $10::jsonb,
           signature_data_url = $11,
           notes = $12,
           closed_at = $13::timestamptz
       WHERE id = $1 AND tenant_id = $2
       RETURNING *`,
      [
        id,
        tenantId,
        patch.projectName ?? existing.projectName,
        patch.supplierName ?? existing.supplierName,
        patch.deliveryMode ?? existing.deliveryMode,
        patch.buyerName ?? existing.buyerName,
        patch.receiverName !== undefined ? patch.receiverName : existing.receiverName,
        nextStatus,
        JSON.stringify(patch.items ?? existing.items),
        JSON.stringify(patch.photoUrls ?? existing.photoUrls),
        patch.signatureDataUrl !== undefined ? patch.signatureDataUrl : existing.signatureDataUrl,
        patch.notes !== undefined ? patch.notes : existing.notes,
        nextClosedAt,
      ],
    );
    return rows[0] ? mapPurchaseRow(rows[0]) : null;
  }

  // ==================== MATERIALS ====================

  async listMaterials(tenantId = 'ilk'): Promise<Phase1MaterialBatch[]> {
    if (!this.pool) {
      return [...this.materialsMem.values()]
        .filter((m) => m.tenantId === tenantId)
        .sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
    }

    await this.ensureTables();
    const { rows } = await this.pool.query<MaterialRow>(
      'SELECT * FROM p1_material_batches WHERE tenant_id = $1 ORDER BY expires_at ASC',
      [tenantId],
    );
    return rows.map(mapMaterialRow);
  }

  async createMaterial(input: CreateMaterialInput): Promise<Phase1MaterialBatch> {
    const id = crypto.randomUUID();
    const tenantId = input.tenantId ?? 'ilk';
    const code = input.code ?? `LOT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const unit = input.unit ?? 'und';
    const remainingQuantity = input.remainingQuantity ?? input.quantity;
    const observations = input.observations ?? null;
    const nowIso = new Date().toISOString();

    if (!this.pool) {
      const material: Phase1MaterialBatch = {
        id,
        tenantId,
        code,
        name: input.name,
        projectName: input.projectName,
        containerCode: input.containerCode,
        unit,
        quantity: input.quantity,
        remainingQuantity,
        manufacturedAt: input.manufacturedAt,
        expiresAt: input.expiresAt,
        observations,
        createdAt: nowIso,
      };
      this.materialsMem.set(id, material);
      return material;
    }

    await this.ensureTables();
    const { rows } = await this.pool.query<MaterialRow>(
      `INSERT INTO p1_material_batches (
        id, tenant_id, code, name, project_name, container_code, unit,
        quantity, remaining_quantity, manufactured_at, expires_at, observations, created_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::timestamptz,$11::timestamptz,$12,$13::timestamptz)
      RETURNING *`,
      [
        id,
        tenantId,
        code,
        input.name,
        input.projectName,
        input.containerCode,
        unit,
        input.quantity,
        remainingQuantity,
        input.manufacturedAt,
        input.expiresAt,
        observations,
        nowIso,
      ],
    );
    return mapMaterialRow(rows[0]!);
  }

  async updateMaterial(
    id: string,
    tenantId: string,
    patch: UpdateMaterialInput,
  ): Promise<Phase1MaterialBatch | null> {
    if (!this.pool) {
      const existing = this.materialsMem.get(id);
      if (!existing || existing.tenantId !== tenantId) return null;
      const updated: Phase1MaterialBatch = {
        ...existing,
        name: patch.name ?? existing.name,
        projectName: patch.projectName ?? existing.projectName,
        containerCode: patch.containerCode ?? existing.containerCode,
        unit: patch.unit ?? existing.unit,
        quantity: patch.quantity ?? existing.quantity,
        remainingQuantity: patch.remainingQuantity ?? existing.remainingQuantity,
        manufacturedAt: patch.manufacturedAt ?? existing.manufacturedAt,
        expiresAt: patch.expiresAt ?? existing.expiresAt,
        observations: patch.observations !== undefined ? patch.observations : existing.observations,
      };
      this.materialsMem.set(id, updated);
      return updated;
    }

    await this.ensureTables();
    const existingRes = await this.pool.query<MaterialRow>(
      'SELECT * FROM p1_material_batches WHERE id = $1 AND tenant_id = $2 LIMIT 1',
      [id, tenantId],
    );
    if (!existingRes.rows[0]) return null;
    const existing = mapMaterialRow(existingRes.rows[0]);

    const { rows } = await this.pool.query<MaterialRow>(
      `UPDATE p1_material_batches
       SET name = $3,
           project_name = $4,
           container_code = $5,
           unit = $6,
           quantity = $7,
           remaining_quantity = $8,
           manufactured_at = $9::timestamptz,
           expires_at = $10::timestamptz,
           observations = $11
       WHERE id = $1 AND tenant_id = $2
       RETURNING *`,
      [
        id,
        tenantId,
        patch.name ?? existing.name,
        patch.projectName ?? existing.projectName,
        patch.containerCode ?? existing.containerCode,
        patch.unit ?? existing.unit,
        patch.quantity ?? existing.quantity,
        patch.remainingQuantity ?? existing.remainingQuantity,
        patch.manufacturedAt ?? existing.manufacturedAt,
        patch.expiresAt ?? existing.expiresAt,
        patch.observations !== undefined ? patch.observations : existing.observations,
      ],
    );
    return rows[0] ? mapMaterialRow(rows[0]) : null;
  }

  // ==================== DOCUMENTS ====================

  async listDocuments(tenantId = 'ilk'): Promise<Phase1ProjectDoc[]> {
    if (!this.pool) {
      return [...this.documentsMem.values()]
        .filter((d) => d.tenantId === tenantId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    await this.ensureTables();
    const { rows } = await this.pool.query<DocumentRow>(
      'SELECT * FROM p1_project_docs WHERE tenant_id = $1 ORDER BY created_at DESC',
      [tenantId],
    );
    return rows.map(mapDocumentRow);
  }

  async createDocument(input: CreateDocumentInput): Promise<Phase1ProjectDoc> {
    const id = crypto.randomUUID();
    const tenantId = input.tenantId ?? 'ilk';
    const url = input.url ?? null;
    const budgetCop = input.budgetCop ?? 0;
    const spentCop = input.spentCop ?? 0;
    const progressPct = input.progressPct ?? 0;
    const plannedDays = input.plannedDays ?? 30;
    const elapsedDays = input.elapsedDays ?? 0;
    const notes = input.notes ?? null;
    const nowIso = new Date().toISOString();

    if (!this.pool) {
      const doc: Phase1ProjectDoc = {
        id,
        tenantId,
        projectName: input.projectName,
        docType: input.docType,
        title: input.title,
        url,
        budgetCop,
        spentCop,
        progressPct,
        plannedDays,
        elapsedDays,
        notes,
        createdAt: nowIso,
      };
      this.documentsMem.set(id, doc);
      return doc;
    }

    await this.ensureTables();
    const { rows } = await this.pool.query<DocumentRow>(
      `INSERT INTO p1_project_docs (
        id, tenant_id, project_name, doc_type, title, url,
        budget_cop, spent_cop, progress_pct, planned_days, elapsed_days, notes, created_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::timestamptz)
      RETURNING *`,
      [
        id,
        tenantId,
        input.projectName,
        input.docType,
        input.title,
        url,
        budgetCop,
        spentCop,
        progressPct,
        plannedDays,
        elapsedDays,
        notes,
        nowIso,
      ],
    );
    return mapDocumentRow(rows[0]!);
  }
}
