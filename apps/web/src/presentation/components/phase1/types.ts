export type TenantId = 'ilk' | 'cc';

export interface TenantInfo {
  id: TenantId;
  name: string;
  nit: string;
  zone: string;
  badge: string;
  accent: string;
}

export interface WorkFront {
  id: string;
  tenantId: TenantId;
  code: string;
  name: string;
  client: string;
  zone: string;
  supervisor: string;
  activeCrew: number;
  slaMinutes: number;
  status: 'operando' | 'alerta' | 'corte';
}

export interface RentalItem {
  id: string;
  tenantId: TenantId;
  code: string;
  name: string;
  category: 'andamio' | 'montacarga' | 'equipo' | 'generador';
  ownership: 'alquilado' | 'propio';
  supplier: string;
  frontId: string;
  frontName: string;
  hourlyRateCop: number;
  minHours: number;
  maxHours: number;
  elapsedHours: number;
  startedAtIso: string;
  status: 'activo' | 'alerta_tope' | 'en_devolucion' | 'pausado';
}

export type ChecklistItemStatus = 'pendiente' | 'completo' | 'parcial' | 'faltante' | 'danado';

export interface PurchaseChecklistItem {
  id: string;
  sku: string;
  description: string;
  unit: string;
  orderedQty: number;
  receivedQty: number;
  status: ChecklistItemStatus;
  notes: string;
}

export interface DirectPurchaseOrder {
  id: string;
  tenantId: TenantId;
  poNumber: string;
  remisionNumber: string;
  supplier: string;
  frontId: string;
  frontName: string;
  receiverName: string;
  etaLabel: string;
  status?: 'abierta' | 'recibida' | 'cerrada';
  signatureDataUrl?: string | null;
  signatureHash?: string | null;
  signedAt?: string | null;
  items: PurchaseChecklistItem[];
}

export type MaterialFefoStatus = 'vencido' | 'por_vencer' | 'vigente' | 'sobrante_reutilizable';

export interface SiteMaterialBatch {
  id: string;
  tenantId: TenantId;
  code: string;
  name: string;
  container: string;
  lot: string;
  frontId: string;
  frontName: string;
  quantity: number;
  unit: string;
  manufacturedDate: string;
  expiryDate: string;
  daysToExpiry: number;
  status: MaterialFefoStatus;
  reusableLeftover: boolean;
}

export type TransportType = 'camioneta_ilk' | 'cama_baja' | 'grua_tercero' | 'furgon_express';

export interface DispatchOrder {
  id: string;
  tenantId: TenantId;
  code: string;
  frontId: string;
  frontName: string;
  origin: string;
  destination: string;
  priority: 'urgente_sla' | 'programado_lunes';
  transport: TransportType;
  driverName: string;
  driverType: 'interno' | 'externo';
  plate: string;
  slaTargetMin: number;
  elapsedMin: number;
  etaMin: number;
  status: 'en_ruta' | 'cargando' | 'entregado';
  lastLat: number;
  lastLng: number;
  speedKmh: number;
  itemsSummary: string;
}

export interface WeeklyPlanItem {
  id: string;
  tenantId: TenantId;
  code: string;
  frontName: string;
  requestedAt: string;
  withinThursdayCutoff: boolean;
  assignedDispatch: string;
  transport: TransportType;
  itemsCount: number;
  weightKg: number;
  confirmed: boolean;
}

export interface OcrExtractedItem {
  sku: string;
  description: string;
  qty: number;
  unit: string;
  confidence: number;
}

export interface OcrExtractionResult {
  fileName: string;
  supplier: string;
  remisionNumber: string;
  date: string;
  frontDetected: string;
  overallConfidence: number;
  engine: string;
  items: OcrExtractedItem[];
}

export const TENANTS: readonly [TenantInfo, TenantInfo] = [
  {
    id: 'ilk',
    name: 'ILK Ingeniería S.A.S.',
    nit: 'NIT 900.482.319-4',
    zone: 'Zona Industrial Mamonal · Cartagena',
    badge: 'Tenant Principal',
    accent: 'bg-blue-600',
  },
  {
    id: 'cc',
    name: 'Empresa CC Industrial',
    nit: 'NIT 901.214.880-2',
    zone: 'Corredor Mamonal · Contratos Aliados',
    badge: 'Multitenant Demo',
    accent: 'bg-violet-600',
  },
];

export const INITIAL_FRONTS: WorkFront[] = [
  {
    id: 'f-yara',
    tenantId: 'ilk',
    code: 'MAM-01',
    name: 'Yara Planta Urea',
    client: 'Yara Colombia',
    zone: 'Mamonal Km 11',
    supervisor: 'Ing. Carlos Mendoza',
    activeCrew: 18,
    slaMinutes: 38,
    status: 'operando',
  },
  {
    id: 'f-eco',
    tenantId: 'ilk',
    code: 'MAM-02',
    name: 'Ecopetrol Refinería',
    client: 'Reficar / Ecopetrol',
    zone: 'Mamonal Km 10',
    supervisor: 'Ing. Laura Paternina',
    activeCrew: 26,
    slaMinutes: 54,
    status: 'alerta',
  },
  {
    id: 'f-lami',
    tenantId: 'ilk',
    code: 'MAM-03',
    name: 'Lamitech Línea 2',
    client: 'Lamitech S.A.S.',
    zone: 'Mamonal Km 7',
    supervisor: 'Ing. Andrés Barrios',
    activeCrew: 12,
    slaMinutes: 31,
    status: 'operando',
  },
  {
    id: 'f-artel',
    tenantId: 'ilk',
    code: 'MAM-04',
    name: 'Artelcol Bodega Sur',
    client: 'Artelcol',
    zone: 'Mamonal Km 6',
    supervisor: 'Téc. Jorge Salgado',
    activeCrew: 9,
    slaMinutes: 42,
    status: 'operando',
  },
  {
    id: 'f-esen',
    tenantId: 'ilk',
    code: 'MAM-05',
    name: 'Esenttia Polipropileno',
    client: 'Esenttia S.A.',
    zone: 'Mamonal Km 8',
    supervisor: 'Ing. Diana Correa',
    activeCrew: 15,
    slaMinutes: 47,
    status: 'operando',
  },
  {
    id: 'f-argos',
    tenantId: 'ilk',
    code: 'MAM-06',
    name: 'Argos Terminal',
    client: 'Cementos Argos',
    zone: 'Mamonal Km 12',
    supervisor: 'Ing. Felipe Morales',
    activeCrew: 14,
    slaMinutes: 49,
    status: 'operando',
  },
  {
    id: 'f-orbia',
    tenantId: 'ilk',
    code: 'MAM-07',
    name: 'Mexichem / Orbia',
    client: 'Orbia Polymer',
    zone: 'Mamonal Km 9',
    supervisor: 'Ing. Sofía Julio',
    activeCrew: 11,
    slaMinutes: 36,
    status: 'operando',
  },
  {
    id: 'f-ajover',
    tenantId: 'ilk',
    code: 'MAM-08',
    name: 'Ajover Planta Tanques',
    client: 'Ajover Darnel',
    zone: 'Mamonal Km 5',
    supervisor: 'Téc. Óscar Pérez',
    activeCrew: 8,
    slaMinutes: 29,
    status: 'operando',
  },
  {
    id: 'f-contecar',
    tenantId: 'ilk',
    code: 'MAM-09',
    name: 'Contecar Muelle 3',
    client: 'Puerto de Cartagena',
    zone: 'Mamonal Km 2',
    supervisor: 'Ing. Mateo Vélez',
    activeCrew: 13,
    slaMinutes: 58,
    status: 'alerta',
  },
  {
    id: 'f-abocol',
    tenantId: 'ilk',
    code: 'MAM-10',
    name: 'Abocol / Monómeros',
    client: 'Yara / Abocol',
    zone: 'Mamonal Km 11',
    supervisor: 'Ing. Valeria Gómez',
    activeCrew: 10,
    slaMinutes: 40,
    status: 'corte',
  },
  {
    id: 'f-cc-1',
    tenantId: 'cc',
    code: 'CC-01',
    name: 'CC Terminal Graneles',
    client: 'Empresa CC',
    zone: 'Mamonal Km 4',
    supervisor: 'Ing. Ricardo Blanco',
    activeCrew: 14,
    slaMinutes: 35,
    status: 'operando',
  },
  {
    id: 'f-cc-2',
    tenantId: 'cc',
    code: 'CC-02',
    name: 'CC Planta Mezclas',
    client: 'Empresa CC',
    zone: 'Mamonal Km 6',
    supervisor: 'Ing. Paola Castro',
    activeCrew: 10,
    slaMinutes: 44,
    status: 'operando',
  },
];

export const INITIAL_RENTALS: RentalItem[] = [
  {
    id: 'r-1',
    tenantId: 'ilk',
    code: 'ALQ-AND-014',
    name: 'Andamio Certificado Multidireccional 12m (Torre A)',
    category: 'andamio',
    ownership: 'alquilado',
    supplier: 'Equipos & Andamios del Caribe',
    frontId: 'f-eco',
    frontName: 'Ecopetrol Refinería',
    hourlyRateCop: 42500,
    minHours: 8,
    maxHours: 40,
    elapsedHours: 38.4,
    startedAtIso: '2026-04-12T06:30:00-05:00',
    status: 'alerta_tope',
  },
  {
    id: 'r-2',
    tenantId: 'ilk',
    code: 'ALQ-MTC-003',
    name: 'Montacargas Diésel 5 Ton (Uñas 1.8m)',
    category: 'montacarga',
    ownership: 'alquilado',
    supplier: 'Maquinaria Mamonal S.A.S.',
    frontId: 'f-yara',
    frontName: 'Yara Planta Urea',
    hourlyRateCop: 135000,
    minHours: 4,
    maxHours: 24,
    elapsedHours: 25.2,
    startedAtIso: '2026-04-13T07:00:00-05:00',
    status: 'alerta_tope',
  },
  {
    id: 'r-3',
    tenantId: 'ilk',
    code: 'ALQ-GEN-009',
    name: 'Planta Eléctrica Insonorizada 45 kVA',
    category: 'generador',
    ownership: 'alquilado',
    supplier: 'EnerCaribe Rent',
    frontId: 'f-lami',
    frontName: 'Lamitech Línea 2',
    hourlyRateCop: 68000,
    minHours: 6,
    maxHours: 36,
    elapsedHours: 14.5,
    startedAtIso: '2026-04-14T08:00:00-05:00',
    status: 'activo',
  },
  {
    id: 'r-4',
    tenantId: 'ilk',
    code: 'PRO-SOL-021',
    name: 'Soldador Inverter Industrial 400A Miller',
    category: 'equipo',
    ownership: 'propio',
    supplier: 'Activo Propio ILK',
    frontId: 'f-artel',
    frontName: 'Artelcol Bodega Sur',
    hourlyRateCop: 14500,
    minHours: 4,
    maxHours: 60,
    elapsedHours: 22.0,
    startedAtIso: '2026-04-13T09:15:00-05:00',
    status: 'activo',
  },
  {
    id: 'r-5',
    tenantId: 'ilk',
    code: 'PRO-AND-008',
    name: 'Andamio Tubular Certificado 6m (Juego #8)',
    category: 'andamio',
    ownership: 'propio',
    supplier: 'Activo Propio ILK',
    frontId: 'f-esen',
    frontName: 'Esenttia Polipropileno',
    hourlyRateCop: 9800,
    minHours: 8,
    maxHours: 80,
    elapsedHours: 31.5,
    startedAtIso: '2026-04-11T07:00:00-05:00',
    status: 'activo',
  },
  {
    id: 'r-6',
    tenantId: 'cc',
    code: 'CC-MTC-001',
    name: 'Montacargas Eléctrico 3 Ton Pasillo Angosto',
    category: 'montacarga',
    ownership: 'alquilado',
    supplier: 'RentCaribe Industrial',
    frontId: 'f-cc-1',
    frontName: 'CC Terminal Graneles',
    hourlyRateCop: 112000,
    minHours: 4,
    maxHours: 20,
    elapsedHours: 11.2,
    startedAtIso: '2026-04-14T07:30:00-05:00',
    status: 'activo',
  },
];

export const INITIAL_PURCHASES: DirectPurchaseOrder[] = [
  {
    id: 'po-1',
    tenantId: 'ilk',
    poNumber: 'OC-2026-0842',
    remisionNumber: 'REM-44910',
    supplier: 'Ferretería Industrial del Caribe S.A.S.',
    frontId: 'f-yara',
    frontName: 'Yara Planta Urea',
    receiverName: 'Ing. Carlos Mendoza',
    etaLabel: 'Entregado directo en portería 3',
    items: [
      {
        id: 'pi-1',
        sku: 'DIS-COR-7',
        description: 'Disco de corte acero inoxidable 7" x 1/16" (Caja x 25)',
        unit: 'caja',
        orderedQty: 6,
        receivedQty: 6,
        status: 'completo',
        notes: 'Sellado sin novedad',
      },
      {
        id: 'pi-2',
        sku: 'ELE-7018-18',
        description: 'Electrodo E7018 1/8" West Arco (Lata 20 kg)',
        unit: 'lata',
        orderedQty: 10,
        receivedQty: 8,
        status: 'parcial',
        notes: 'Proveedor despacha 2 latas mañana 07:00',
      },
      {
        id: 'pi-3',
        sku: 'PER-ANC-58',
        description: 'Perno de anclaje químico 5/8" x 6" inox 316',
        unit: 'und',
        orderedQty: 40,
        receivedQty: 40,
        status: 'completo',
        notes: '',
      },
      {
        id: 'pi-4',
        sku: 'ARN-DIE-04',
        description: 'Eslinga con absorbedor dieléctrica certificada ANSI',
        unit: 'und',
        orderedQty: 4,
        receivedQty: 3,
        status: 'danado',
        notes: '1 unidad con costura raspada, rechazada al mensajero',
      },
    ],
  },
  {
    id: 'po-2',
    tenantId: 'ilk',
    poNumber: 'OC-2026-0849',
    remisionNumber: 'REM-88102',
    supplier: 'Sika Distribuidora Cartagena',
    frontId: 'f-eco',
    frontName: 'Ecopetrol Refinería',
    receiverName: 'Ing. Laura Paternina',
    etaLabel: 'En validación de checklist en sitio',
    items: [
      {
        id: 'pi-5',
        sku: 'SIK-32-5KG',
        description: 'Sikadur 32 Primer Epóxico (Juego A+B 5 kg)',
        unit: 'jgo',
        orderedQty: 12,
        receivedQty: 12,
        status: 'pendiente',
        notes: '',
      },
      {
        id: 'pi-6',
        sku: 'SIK-GRT-212',
        description: 'SikaGrout 212 Mortero de precisión (Saco 30 kg)',
        unit: 'saco',
        orderedQty: 30,
        receivedQty: 30,
        status: 'pendiente',
        notes: '',
      },
    ],
  },
  {
    id: 'po-3',
    tenantId: 'cc',
    poNumber: 'OC-CC-0194',
    remisionNumber: 'REM-CC-772',
    supplier: 'Suministros Bolívar',
    frontId: 'f-cc-1',
    frontName: 'CC Terminal Graneles',
    receiverName: 'Ing. Ricardo Blanco',
    etaLabel: 'Directo a muelle',
    items: [
      {
        id: 'pi-7',
        sku: 'VAL-BOL-2',
        description: 'Válvula de bola bridada 2" acero al carbón 300#',
        unit: 'und',
        orderedQty: 8,
        receivedQty: 8,
        status: 'completo',
        notes: 'Certificado de calidad adjunto',
      },
    ],
  },
];

export const INITIAL_MATERIALS: SiteMaterialBatch[] = [
  {
    id: 'm-1',
    tenantId: 'ilk',
    code: 'MAT-EPO-041',
    name: 'Recubrimiento Epóxico Anticorrosivo Gris (Comp. A+B)',
    container: 'Contenedor 2 · Yara',
    lot: 'LOT-2509-A',
    frontId: 'f-yara',
    frontName: 'Yara Planta Urea',
    quantity: 6,
    unit: 'gal',
    manufacturedDate: '2025-04-18',
    expiryDate: '2026-04-10',
    daysToExpiry: -5,
    status: 'vencido',
    reusableLeftover: false,
  },
  {
    id: 'm-2',
    tenantId: 'ilk',
    code: 'MAT-SIK-018',
    name: 'Sikadur 31 Hi-Mod Gel Adhesivo Estructural',
    container: 'Contenedor 1 · Refinería',
    lot: 'LOT-2511-C',
    frontId: 'f-eco',
    frontName: 'Ecopetrol Refinería',
    quantity: 9,
    unit: 'jgo',
    manufacturedDate: '2025-05-02',
    expiryDate: '2026-04-27',
    daysToExpiry: 12,
    status: 'por_vencer',
    reusableLeftover: true,
  },
  {
    id: 'm-3',
    tenantId: 'ilk',
    code: 'MAT-GRT-077',
    name: 'SikaGrout 212 Alta Resistencia (Sobrante cerrado)',
    container: 'Estiba Techada · Lamitech',
    lot: 'LOT-2601-B',
    frontId: 'f-lami',
    frontName: 'Lamitech Línea 2',
    quantity: 14,
    unit: 'saco',
    manufacturedDate: '2026-01-12',
    expiryDate: '2026-07-12',
    daysToExpiry: 88,
    status: 'sobrante_reutilizable',
    reusableLeftover: true,
  },
  {
    id: 'm-4',
    tenantId: 'ilk',
    code: 'MAT-SEL-032',
    name: 'Sellante Poliuretano Industrial Sikaflex 1A (Salchicha)',
    container: 'Contenedor 4 · Artelcol',
    lot: 'LOT-2510-D',
    frontId: 'f-artel',
    frontName: 'Artelcol Bodega Sur',
    quantity: 22,
    unit: 'und',
    manufacturedDate: '2025-05-10',
    expiryDate: '2026-05-03',
    daysToExpiry: 18,
    status: 'por_vencer',
    reusableLeftover: true,
  },
  {
    id: 'm-5',
    tenantId: 'ilk',
    code: 'MAT-PIN-055',
    name: 'Pintura Poliuretano Alifático Amarillo Seguridad',
    container: 'Contenedor 3 · Esenttia',
    lot: 'LOT-2602-F',
    frontId: 'f-esen',
    frontName: 'Esenttia Polipropileno',
    quantity: 11,
    unit: 'gal',
    manufacturedDate: '2026-02-01',
    expiryDate: '2027-02-01',
    daysToExpiry: 292,
    status: 'vigente',
    reusableLeftover: true,
  },
  {
    id: 'm-6',
    tenantId: 'cc',
    code: 'CC-MAT-009',
    name: 'Resina Viniléster Química (Tambor sellado)',
    container: 'Bodega CC-01',
    lot: 'LOT-2511-Z',
    frontId: 'f-cc-1',
    frontName: 'CC Terminal Graneles',
    quantity: 3,
    unit: 'cuñete',
    manufacturedDate: '2025-05-15',
    expiryDate: '2026-05-01',
    daysToExpiry: 16,
    status: 'por_vencer',
    reusableLeftover: true,
  },
];

export const INITIAL_DISPATCHES: DispatchOrder[] = [
  {
    id: 'd-1',
    tenantId: 'ilk',
    code: 'DSP-MAM-401',
    frontId: 'f-eco',
    frontName: 'Ecopetrol Refinería',
    origin: 'Bodega Central ILK · Mamonal Km 4',
    destination: 'Portería Industrial Reficar Km 10',
    priority: 'urgente_sla',
    transport: 'camioneta_ilk',
    driverName: 'Luis Fernando Arrieta',
    driverType: 'interno',
    plate: 'GTR-842',
    slaTargetMin: 60,
    elapsedMin: 34,
    etaMin: 14,
    status: 'en_ruta',
    lastLat: 10.3348,
    lastLng: -75.5012,
    speedKmh: 42,
    itemsSummary: '3x Taladro magnético, 2x Arnés dieléctrico, 1x Kit bloqueo LOTO',
  },
  {
    id: 'd-2',
    tenantId: 'ilk',
    code: 'DSP-MAM-402',
    frontId: 'f-yara',
    frontName: 'Yara Planta Urea',
    origin: 'Proveedor Equipos del Caribe · Bosque',
    destination: 'Yara Planta Urea Km 11',
    priority: 'urgente_sla',
    transport: 'grua_tercero',
    driverName: 'Héctor Julio Padilla (Externo)',
    driverType: 'externo',
    plate: 'WML-319',
    slaTargetMin: 60,
    elapsedMin: 49,
    etaMin: 9,
    status: 'en_ruta',
    lastLat: 10.3219,
    lastLng: -75.5044,
    speedKmh: 36,
    itemsSummary: '1x Plataforma elevadora tijera 10m + certificado inspección',
  },
  {
    id: 'd-3',
    tenantId: 'cc',
    code: 'DSP-CC-108',
    frontId: 'f-cc-1',
    frontName: 'CC Terminal Graneles',
    origin: 'Bodega CC',
    destination: 'Terminal Graneles Km 4',
    priority: 'urgente_sla',
    transport: 'furgon_express',
    driverName: 'Mario Castellanos (Externo)',
    driverType: 'externo',
    plate: 'KLP-901',
    slaTargetMin: 60,
    elapsedMin: 21,
    etaMin: 12,
    status: 'en_ruta',
    lastLat: 10.3511,
    lastLng: -75.512,
    speedKmh: 39,
    itemsSummary: 'Kit calibración válvulas + sensores presión',
  },
];

export const INITIAL_WEEKLY_PLAN: WeeklyPlanItem[] = [
  {
    id: 'wp-1',
    tenantId: 'ilk',
    code: 'REQ-LUN-112',
    frontName: 'Yara Planta Urea',
    requestedAt: 'Mié 14:20',
    withinThursdayCutoff: true,
    assignedDispatch: 'Lunes 06:30 · Ruta Sur',
    transport: 'cama_baja',
    itemsCount: 18,
    weightKg: 2450,
    confirmed: true,
  },
  {
    id: 'wp-2',
    tenantId: 'ilk',
    code: 'REQ-LUN-115',
    frontName: 'Lamitech Línea 2',
    requestedAt: 'Jue 11:05',
    withinThursdayCutoff: true,
    assignedDispatch: 'Lunes 07:00 · Ruta Norte',
    transport: 'camioneta_ilk',
    itemsCount: 9,
    weightKg: 420,
    confirmed: true,
  },
  {
    id: 'wp-3',
    tenantId: 'ilk',
    code: 'REQ-LUN-119',
    frontName: 'Contecar Muelle 3',
    requestedAt: 'Jue 17:45 (Fuera de corte)',
    withinThursdayCutoff: false,
    assignedDispatch: 'Requiere aval para Lunes / Martes',
    transport: 'furgon_express',
    itemsCount: 6,
    weightKg: 310,
    confirmed: false,
  },
  {
    id: 'wp-4',
    tenantId: 'cc',
    code: 'REQ-CC-041',
    frontName: 'CC Planta Mezclas',
    requestedAt: 'Jue 09:30',
    withinThursdayCutoff: true,
    assignedDispatch: 'Lunes 06:45 · Ruta CC',
    transport: 'camioneta_ilk',
    itemsCount: 11,
    weightKg: 580,
    confirmed: true,
  },
];

export const TRANSPORT_LABELS: Record<TransportType, string> = {
  camioneta_ilk: 'Camioneta propia ILK (4x4)',
  cama_baja: 'Cama baja / Planchón pesado',
  grua_tercero: 'Grúa / Tercero autorizado',
  furgon_express: 'Furgón express Mamonal',
};

export function formatCop(amount: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(amount);
}
