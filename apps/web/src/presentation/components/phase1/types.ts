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
    badge: 'Multiempresa',
    accent: 'bg-violet-600',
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
