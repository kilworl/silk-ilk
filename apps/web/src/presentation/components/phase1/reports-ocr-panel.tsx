'use client';

import {
  CheckCircle2,
  Database,
  Download,
  FileCheck2,
  FileScan,
  FileSpreadsheet,
  Loader2,
  Printer,
  RefreshCw,
  Save,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Card } from '../ui/card';
import {
  formatCop,
  type OcrExtractedItem,
  type OcrExtractionResult,
  type RentalItem,
  type SiteMaterialBatch,
  type TenantInfo,
  type WorkFront,
} from './types';

interface ReportsOcrPanelProps {
  tenant: TenantInfo;
  fronts: WorkFront[];
  rentals: RentalItem[];
  materials: SiteMaterialBatch[];
  onImportOcrToPurchases: (result: OcrExtractionResult) => void;
  tenantId?: string;
}

interface LivePurchaseSummary {
  id: string;
  orderNumber: string;
  supplier: string;
  status: string;
  signed: boolean;
  itemsCount: number;
}

interface LiveReportData {
  source: 'live' | 'fallback';
  syncedAt: string | null;
  liveEndpoints: number;
  rentals: RentalItem[] | null;
  purchases: LivePurchaseSummary[];
  materials: SiteMaterialBatch[] | null;
  documentsCount: number;
  documentsExpiringSoon: number;
  dispatchesTotal: number;
  dispatchesActive: number;
  dispatchesDelivered: number;
  avgSlaMinutes: number | null;
}

const SAMPLE_RAW_TEXT = `FERRETERIA INDUSTRIAL DEL CARIBE S.A.S.
REMISION: REM-45102
FECHA: ${new Date().toISOString().slice(0, 10)}
FRENTE: Yara Planta Urea
20 und Disco de desbaste metal 4-1/2" x 1/4" Dewalt
12 par Guante anticorte nivel 5 palma nitrilo talla L
4 rollo Cinta demarcacion peligro amarillo/negro x 200m`;

const SAMPLE_OCR_RESULT: OcrExtractionResult = {
  fileName: 'remision_ferreteria_caribe_45102.jpg',
  supplier: 'Ferretería Industrial del Caribe S.A.S.',
  remisionNumber: 'REM-45102',
  date: new Date().toISOString().slice(0, 10),
  frontDetected: 'Yara Planta Urea',
  overallConfidence: 94.6,
  engine: 'Tesseract.js (spa · Open Source local)',
  items: [
    {
      sku: 'DIS-DES-45',
      description: 'Disco de desbaste metal 4-1/2" x 1/4" Dewalt',
      qty: 20,
      unit: 'und',
      confidence: 96,
    },
    {
      sku: 'GUA-KVL-L',
      description: 'Guante anticorte nivel 5 palma nitrilo talla L',
      qty: 12,
      unit: 'par',
      confidence: 95,
    },
    {
      sku: 'CIN-PEL-200',
      description: 'Cinta demarcación peligro amarillo/negro x 200m',
      qty: 4,
      unit: 'rollo',
      confidence: 92,
    },
  ],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function extractRecords(payload: unknown, keys: readonly string[]): Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.filter(isRecord);
  }
  if (isRecord(payload)) {
    for (const key of keys) {
      const candidate = payload[key];
      if (Array.isArray(candidate)) {
        return candidate.filter(isRecord);
      }
    }
    if (isRecord(payload.data)) {
      for (const key of keys) {
        const nested = payload.data[key];
        if (Array.isArray(nested)) {
          return nested.filter(isRecord);
        }
      }
    }
  }
  return [];
}

function readString(obj: Record<string, unknown>, keys: readonly string[], fallback = ''): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return fallback;
}

function readNumber(obj: Record<string, unknown>, keys: readonly string[], fallback = 0): number {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val;
    }
    if (typeof val === 'string' && val.trim().length > 0) {
      const parsed = Number(val);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }
  return fallback;
}

function translateTesseractStatus(status: string): string {
  const normalized = status.toLowerCase();
  if (normalized.includes('loading tesseract core')) return 'Cargando núcleo WASM de Tesseract...';
  if (normalized.includes('initializing tesseract')) return 'Inicializando motor OCR local...';
  if (normalized.includes('loading language')) return 'Descargando modelo español (spa)...';
  if (normalized.includes('initializing api')) return 'Preparando analizador de texto...';
  if (normalized.includes('recognizing text')) return 'Extrayendo texto de la imagen...';
  return 'Procesando documento con Tesseract.js...';
}

function normalizeUnit(rawUnit: string): string {
  const cleaned = rawUnit.toLowerCase().replace(/\./g, '').trim();
  const map: Record<string, string> = {
    u: 'und',
    un: 'und',
    und: 'und',
    unds: 'und',
    unidad: 'und',
    unidades: 'und',
    pz: 'und',
    pza: 'und',
    pzas: 'und',
    par: 'par',
    pares: 'par',
    rollo: 'rollo',
    rollos: 'rollo',
    rll: 'rollo',
    kg: 'kg',
    kilo: 'kg',
    kilos: 'kg',
    lt: 'lt',
    lts: 'lt',
    litro: 'lt',
    litros: 'lt',
    gal: 'gal',
    gl: 'gal',
    galon: 'gal',
    galones: 'gal',
    m: 'm',
    mt: 'm',
    mts: 'm',
    metro: 'm',
    metros: 'm',
    caja: 'caja',
    cajas: 'caja',
    bolsa: 'bolsa',
    bolsas: 'bolsa',
    bulto: 'bulto',
    bultos: 'bulto',
    jgo: 'jgo',
    juego: 'jgo',
    kit: 'kit',
  };
  return map[cleaned] ?? (cleaned || 'und');
}

function parseOcrRawText(
  rawText: string,
  fileName: string,
  defaultFront: string,
  confidence: number,
): OcrExtractionResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 2);

  const remMatch = rawText.match(
    /(?:remisi[oó]n|rem|factura|fac|orden|oc|no\.?|nro\.?|#)\s*[:#-]?\s*([A-Z0-9-]{3,20})/i,
  );
  const remisionNumber = remMatch?.[1]
    ? remMatch[1].toUpperCase()
    : `REM-${Math.floor(40000 + Math.random() * 50000)}`;

  const dateMatch = rawText.match(/(\d{4}[-/]\d{2}[-/]\d{2}|\d{2}[-/]\d{2}[-/]\d{4})/);
  const date = dateMatch?.[1] ?? new Date().toISOString().slice(0, 10);

  const supplierLine =
    lines.find((line) =>
      /(?:s\.?a\.?s\.?|ltda|s\.a\.|ferreter|proveedor|suministr|industria|comercial|distribuid)/i.test(
        line,
      ),
    ) ??
    lines.find(
      (line) =>
        line.length >= 5 &&
        !/^(?:remisi[oó]n|fecha|frente|cant|item|sku|total|subtotal|iva|\d+)/i.test(line),
    ) ??
    'Proveedor detectado por OCR';

  const cleanedSupplier = supplierLine.replace(/^proveedor\s*[:#-]?\s*/i, '').trim();

  const frontLine = lines.find((line) => /^(?:frente|obra|proyecto|planta)\s*[:#-]/i.test(line));
  const frontDetected = frontLine
    ? frontLine.replace(/^(?:frente|obra|proyecto|planta)\s*[:#-]?\s*/i, '').trim() || defaultFront
    : defaultFront;

  const headerNoise =
    /^(?:remisi[oó]n|factura|fecha|frente|obra|proyecto|proveedor|nit|tel[eé]fono|direcci[oó]n|cliente|total|subtotal|iva|cant(?:idad)?\s+desc|item\s+desc)/i;

  const unitPattern =
    '(?:unds?|unidades?|u|pzas?|pares?|par|rollos?|rll|kgs?|kilos?|lts?|litros?|galones?|gal|gl|mts?|metros?|m|cajas?|bolsas?|bultos?|jgo|juegos?|kits?)';
  const qtyFirstRegex = new RegExp(
    `^(\\d+(?:[.,]\\d+)?)\\s*(${unitPattern})?\\.?\\s+(.{3,})$`,
    'i',
  );
  const qtyLastRegex = new RegExp(
    `^(.{3,}?)\\s*(?:x|\\*|-|\\|)?\\s*(\\d+(?:[.,]\\d+)?)\\s*(${unitPattern})?\\.?$`,
    'i',
  );
  const skuPrefixRegex = new RegExp(
    `^([A-Z]{2,5}[-_]?\\d{2,6})\\s+(.{3,}?)\\s+(\\d+(?:[.,]\\d+)?)\\s*(${unitPattern})?\\.?$`,
    'i',
  );

  const items: OcrExtractedItem[] = [];
  const itemConfidence = Math.round(Math.min(99, Math.max(55, confidence || 82)));

  for (const line of lines) {
    if (line === supplierLine || line === frontLine || headerNoise.test(line)) {
      continue;
    }

    const skuMatch = line.match(skuPrefixRegex);
    if (skuMatch?.[1] && skuMatch[2] && skuMatch[3]) {
      const qty = Math.max(1, Math.round(Number(skuMatch[3].replace(',', '.'))));
      items.push({
        sku: skuMatch[1].toUpperCase(),
        description: skuMatch[2].trim(),
        qty,
        unit: normalizeUnit(skuMatch[4] ?? 'und'),
        confidence: itemConfidence,
      });
      continue;
    }

    const firstMatch = line.match(qtyFirstRegex);
    if (firstMatch?.[1] && firstMatch[3]) {
      const qty = Math.max(1, Math.round(Number(firstMatch[1].replace(',', '.'))));
      const desc = firstMatch[3].trim();
      if (desc.length >= 3 && !/^\d+$/.test(desc)) {
        items.push({
          sku: `OCR-${String(items.length + 1).padStart(2, '0')}`,
          description: desc,
          qty,
          unit: normalizeUnit(firstMatch[2] ?? 'und'),
          confidence: itemConfidence,
        });
        continue;
      }
    }

    const lastMatch = line.match(qtyLastRegex);
    if (lastMatch?.[1] && lastMatch[2]) {
      const qty = Math.max(1, Math.round(Number(lastMatch[2].replace(',', '.'))));
      const desc = lastMatch[1].trim();
      if (desc.length >= 3 && !/^\d+$/.test(desc)) {
        items.push({
          sku: `OCR-${String(items.length + 1).padStart(2, '0')}`,
          description: desc,
          qty,
          unit: normalizeUnit(lastMatch[3] ?? 'und'),
          confidence: itemConfidence,
        });
      }
    }
  }

  if (items.length === 0) {
    const fallbackLines = lines
      .filter((line) => line !== supplierLine && line !== frontLine && !headerNoise.test(line))
      .slice(0, 6);

    fallbackLines.forEach((line, idx) => {
      items.push({
        sku: `OCR-${String(idx + 1).padStart(2, '0')}`,
        description: line,
        qty: 1,
        unit: 'und',
        confidence: itemConfidence,
      });
    });
  }

  return {
    fileName,
    supplier: cleanedSupplier,
    remisionNumber,
    date,
    frontDetected,
    overallConfidence: Number((confidence || 0).toFixed(1)),
    engine: 'Tesseract.js (spa · Open Source local)',
    items,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function ReportsOcrPanel({
  tenant,
  fronts,
  rentals,
  materials,
  onImportOcrToPurchases,
  tenantId,
}: ReportsOcrPanelProps) {
  const activeTenantId = tenantId ?? tenant.id ?? 'ilk';

  const [reportType, setReportType] = useState<'herramientas' | 'interventoria'>('herramientas');
  const [ocrPreviewUrl, setOcrPreviewUrl] = useState<string | null>(null);
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrStatusLabel, setOcrStatusLabel] = useState('');
  const [rawOcrText, setRawOcrText] = useState(SAMPLE_RAW_TEXT);
  const [ocrResult, setOcrResult] = useState<OcrExtractionResult | null>(SAMPLE_OCR_RESULT);
  const [savingToDb, setSavingToDb] = useState(false);
  const [imported, setImported] = useState(false);

  const [liveData, setLiveData] = useState<LiveReportData>({
    source: 'fallback',
    syncedAt: null,
    liveEndpoints: 0,
    rentals: null,
    purchases: [],
    materials: null,
    documentsCount: 0,
    documentsExpiringSoon: 0,
    dispatchesTotal: 0,
    dispatchesActive: 0,
    dispatchesDelivered: 0,
    avgSlaMinutes: null,
  });
  const [loadingLive, setLoadingLive] = useState(false);

  const fetchLiveReportData = useCallback(async () => {
    setLoadingLive(true);
    const qs = `?tenantId=${encodeURIComponent(activeTenantId)}`;

    const fetchJson = async (url: string): Promise<unknown | null> => {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) return null;
        return (await res.json()) as unknown;
      } catch {
        return null;
      }
    };

    const [rentalsPayload, purchasesPayload, materialsPayload, documentsPayload, trackingPayload] =
      await Promise.all([
        fetchJson(`/api/phase1/rentals${qs}`),
        fetchJson(`/api/phase1/purchases${qs}`),
        fetchJson(`/api/phase1/materials${qs}`),
        fetchJson(`/api/phase1/documents${qs}`),
        fetchJson('/api/tracking'),
      ]);

    const liveEndpoints = [
      rentalsPayload,
      purchasesPayload,
      materialsPayload,
      documentsPayload,
      trackingPayload,
    ].filter((p) => p !== null).length;

    const mappedRentalsRaw = extractRecords(rentalsPayload, ['rentals', 'data', 'items']);
    const mappedRentals: RentalItem[] | null =
      mappedRentalsRaw.length > 0
        ? mappedRentalsRaw.map((r, idx) => {
            const startedAtIso = readString(
              r,
              ['startedAtIso', 'startedAt', 'started_at'],
              new Date().toISOString(),
            );
            const fallbackElapsed = Math.max(
              0,
              (Date.now() - new Date(startedAtIso).getTime()) / 3_600_000,
            );
            const rawOwnership = readString(r, ['ownership', 'ownershipType', 'ownership_type']);
            const ownership: RentalItem['ownership'] =
              rawOwnership === 'propio' ? 'propio' : 'alquilado';
            const rawStatus = readString(r, ['status'], 'activo');
            const status: RentalItem['status'] =
              rawStatus === 'alerta_tope' ||
              rawStatus === 'en_devolucion' ||
              rawStatus === 'pausado'
                ? rawStatus
                : 'activo';

            return {
              id: readString(r, ['id'], `live-rental-${idx}`),
              tenantId: tenant.id,
              code: readString(r, ['code', 'assetCode', 'asset_code'], `EQ-${idx + 1}`),
              name: readString(r, ['name', 'assetName', 'asset_name'], 'Equipo en frente'),
              category: 'equipo',
              ownership,
              supplier: readString(r, ['supplier', 'providerName', 'provider_name'], tenant.name),
              frontId: readString(r, ['frontId', 'projectId', 'project_id'], fronts[0]?.id ?? 'f1'),
              frontName: readString(
                r,
                ['frontName', 'projectName', 'project_name'],
                fronts[0]?.name ?? 'Frente Principal',
              ),
              hourlyRateCop: readNumber(r, ['hourlyRateCop', 'hourlyRate', 'hourly_rate'], 0),
              minHours: readNumber(r, ['minHours', 'min_hours'], 0),
              maxHours: readNumber(r, ['maxHours', 'max_hours'], 24),
              elapsedHours: readNumber(
                r,
                ['elapsedHours', 'elapsed_hours', 'hours'],
                Number.isFinite(fallbackElapsed) ? fallbackElapsed : 0,
              ),
              startedAtIso,
              status,
            };
          })
        : null;

    const mappedPurchasesRaw = extractRecords(purchasesPayload, [
      'purchases',
      'orders',
      'data',
      'items',
    ]);
    const mappedPurchases: LivePurchaseSummary[] = mappedPurchasesRaw.map((p, idx) => {
      const status = readString(p, ['status'], 'abierta').toLowerCase();
      const signature = readString(p, ['signatureDataUrl', 'signature_data_url', 'signature']);
      const receivedAt = readString(p, ['receivedAt', 'received_at']);
      const signed =
        Boolean(signature) ||
        Boolean(receivedAt) ||
        status === 'recibida' ||
        status === 'completada' ||
        status === 'firmada' ||
        status === 'cerrada';
      const itemsField = p.items;
      const itemsCount = Array.isArray(itemsField)
        ? itemsField.length
        : readNumber(p, ['itemsCount', 'items_count'], 0);

      return {
        id: readString(p, ['id'], `po-${idx}`),
        orderNumber: readString(
          p,
          ['orderNumber', 'order_number', 'poNumber', 'remisionNumber'],
          `OC-${idx + 1}`,
        ),
        supplier: readString(p, ['supplier', 'supplierName', 'supplier_name'], 'Proveedor'),
        status,
        signed,
        itemsCount,
      };
    });

    const mappedMaterialsRaw = extractRecords(materialsPayload, [
      'materials',
      'batches',
      'data',
      'items',
    ]);
    const mappedMaterials: SiteMaterialBatch[] | null =
      mappedMaterialsRaw.length > 0
        ? mappedMaterialsRaw.map((m, idx) => {
            const expiryDate = readString(m, ['expiryDate', 'expiresAt', 'expires_at'], '');
            const computedDays = expiryDate
              ? Math.ceil((new Date(expiryDate).getTime() - Date.now()) / 86_400_000)
              : readNumber(m, ['daysToExpiry', 'days_to_expiry'], 90);
            const rawStatus = readString(m, ['status']);
            const status: SiteMaterialBatch['status'] =
              rawStatus === 'vencido' ||
              rawStatus === 'por_vencer' ||
              rawStatus === 'vigente' ||
              rawStatus === 'sobrante_reutilizable'
                ? rawStatus
                : computedDays < 0
                  ? 'vencido'
                  : computedDays <= 30
                    ? 'por_vencer'
                    : 'vigente';

            return {
              id: readString(m, ['id'], `mat-${idx}`),
              tenantId: tenant.id,
              code: readString(m, ['code', 'materialCode', 'material_code'], `MAT-${idx + 1}`),
              name: readString(m, ['name', 'materialName', 'material_name'], 'Material de obra'),
              container: readString(m, ['container', 'containerCode', 'container_code'], 'Bodega'),
              lot: readString(m, ['lot', 'lotNumber', 'lot_number'], 'LOTE-01'),
              frontId: readString(m, ['frontId', 'projectId', 'project_id'], fronts[0]?.id ?? 'f1'),
              frontName: readString(
                m,
                ['frontName', 'projectName', 'project_name'],
                fronts[0]?.name ?? 'Frente Principal',
              ),
              quantity: readNumber(m, ['quantity', 'remainingQuantity', 'remaining_quantity'], 0),
              unit: readString(m, ['unit'], 'und'),
              manufacturedDate: readString(m, ['manufacturedDate', 'manufacturedAt'], ''),
              expiryDate,
              daysToExpiry: computedDays,
              status,
              reusableLeftover: Boolean(m.reusableLeftover ?? m.reusable_leftover),
            };
          })
        : null;

    const mappedDocsRaw = extractRecords(documentsPayload, ['documents', 'data', 'items']);
    const documentsExpiringSoon = mappedDocsRaw.filter((d) => {
      const exp = readString(d, ['expiresAt', 'expires_at', 'expiryDate']);
      if (!exp) return false;
      const days = Math.ceil((new Date(exp).getTime() - Date.now()) / 86_400_000);
      return days <= 30;
    }).length;

    const mappedDispatchesRaw = extractRecords(trackingPayload, [
      'dispatches',
      'deliveries',
      'data',
      'items',
    ]);
    const dispatchesDelivered = mappedDispatchesRaw.filter((d) => {
      const st = readString(d, ['status']).toLowerCase();
      return st === 'entregado' || st === 'delivered';
    }).length;
    const dispatchesActive = mappedDispatchesRaw.length - dispatchesDelivered;
    const slaValues = mappedDispatchesRaw
      .map((d) => readNumber(d, ['elapsedMin', 'slaMinutes', 'etaMin', 'slaTargetMin'], -1))
      .filter((v) => v > 0);
    const avgSlaMinutes =
      slaValues.length > 0
        ? Math.round(slaValues.reduce((sum, v) => sum + v, 0) / slaValues.length)
        : null;

    setLiveData({
      source: liveEndpoints > 0 ? 'live' : 'fallback',
      syncedAt: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
      liveEndpoints,
      rentals: mappedRentals,
      purchases: mappedPurchases,
      materials: mappedMaterials,
      documentsCount: mappedDocsRaw.length,
      documentsExpiringSoon,
      dispatchesTotal: mappedDispatchesRaw.length,
      dispatchesActive,
      dispatchesDelivered,
      avgSlaMinutes,
    });
    setLoadingLive(false);
  }, [activeTenantId, fronts, tenant.id, tenant.name]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!active) return;
      await fetchLiveReportData();
    };
    void load();
    return () => {
      active = false;
    };
  }, [fetchLiveReportData]);

  const effectiveRentals = liveData.rentals ?? rentals;
  const effectiveMaterials = liveData.materials ?? materials;

  const metrics = useMemo(() => {
    const activeRentalsCount = effectiveRentals.filter((r) => r.status !== 'pausado').length;
    const totalRentalCost = effectiveRentals.reduce(
      (sum, r) => sum + Math.max(r.elapsedHours, r.minHours) * r.hourlyRateCop,
      0,
    );
    const expiredOrSoon = effectiveMaterials.filter(
      (m) => m.status === 'vencido' || m.status === 'por_vencer',
    ).length;
    const signedPurchases = liveData.purchases.filter((p) => p.signed).length;
    const totalPurchases = liveData.purchases.length;

    const frontsAvgSla =
      fronts.length > 0
        ? Math.round(fronts.reduce((acc, f) => acc + f.slaMinutes, 0) / fronts.length)
        : 0;
    const effectiveSla = liveData.avgSlaMinutes ?? frontsAvgSla;

    const operatingFrontsPct =
      fronts.length > 0
        ? Math.round((fronts.filter((f) => f.status === 'operando').length / fronts.length) * 100)
        : 100;
    const purchasesPct =
      totalPurchases > 0
        ? Math.round((signedPurchases / totalPurchases) * 100)
        : operatingFrontsPct;
    const dispatchPct =
      liveData.dispatchesTotal > 0
        ? Math.round((liveData.dispatchesDelivered / liveData.dispatchesTotal) * 100)
        : operatingFrontsPct;
    const workProgressPct = Math.round((operatingFrontsPct + purchasesPct + dispatchPct) / 3);

    return {
      activeRentalsCount,
      totalRentalCost,
      expiredOrSoon,
      signedPurchases,
      totalPurchases,
      effectiveSla,
      workProgressPct,
    };
  }, [effectiveRentals, effectiveMaterials, liveData, fronts]);

  const handleExportCsv = () => {
    const today = new Date().toISOString().slice(0, 10);
    let csvLines: string[];

    if (reportType === 'herramientas') {
      const header = [
        'Codigo',
        'Equipo',
        'Propiedad',
        'Frente',
        'Horas',
        'Tarifa_Hora_COP',
        'Total_COP',
        'Estado',
      ];
      const rows = effectiveRentals.map((r) =>
        [
          r.code,
          r.name,
          r.ownership,
          r.frontName,
          r.elapsedHours.toFixed(1),
          r.hourlyRateCop,
          Math.round(Math.max(r.elapsedHours, r.minHours) * r.hourlyRateCop),
          r.status,
        ]
          .map(escapeCsvCell)
          .join(','),
      );
      csvLines = [header.join(','), ...rows];
    } else {
      const kpiBlock = [
        ['Indicador', 'Valor'].join(','),
        ['Tenant', `${tenant.name} (${activeTenantId})`].map(escapeCsvCell).join(','),
        ['Fuente_Datos', liveData.source === 'live' ? 'Neon Postgres en vivo' : 'Caché local']
          .map(escapeCsvCell)
          .join(','),
        ['Alquileres_Activos', metrics.activeRentalsCount].map(escapeCsvCell).join(','),
        ['Costo_Alquileres_COP', Math.round(metrics.totalRentalCost)].map(escapeCsvCell).join(','),
        ['Compras_Firmadas', `${metrics.signedPurchases}/${metrics.totalPurchases}`]
          .map(escapeCsvCell)
          .join(','),
        ['Materiales_Vencidos_Por_Vencer', metrics.expiredOrSoon].map(escapeCsvCell).join(','),
        ['Documentos_Obra', liveData.documentsCount].map(escapeCsvCell).join(','),
        ['Despachos_Entregados', `${liveData.dispatchesDelivered}/${liveData.dispatchesTotal}`]
          .map(escapeCsvCell)
          .join(','),
        ['SLA_Promedio_Min', metrics.effectiveSla].map(escapeCsvCell).join(','),
        ['Avance_Obra_Pct', `${metrics.workProgressPct}%`].map(escapeCsvCell).join(','),
        '',
      ];
      const header = ['Frente', 'Cliente', 'Zona', 'Supervisor', 'Cuadrilla', 'SLA_Min', 'Estado'];
      const rows = fronts.map((f) =>
        [f.code, f.client, f.zone, f.supervisor, f.activeCrew, f.slaMinutes, f.status]
          .map(escapeCsvCell)
          .join(','),
      );
      csvLines = [...kpiBlock, header.join(','), ...rows];
    }

    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeTenantId}-informe-${reportType}-${today}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Informe de ${reportType} descargado en CSV`);
  };

  const handleOcrFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Sube una imagen (JPG, PNG, WEBP) de la remisión o planilla para ejecutar OCR.');
      return;
    }

    setImported(false);
    setOcrRunning(true);
    setOcrProgress(5);
    setOcrStatusLabel('Cargando motor Tesseract.js...');

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setOcrPreviewUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);

    try {
      const tesseract = await import('tesseract.js');
      const { data } = await tesseract.recognize(file, 'spa', {
        logger: (message) => {
          if (message.status) {
            setOcrStatusLabel(translateTesseractStatus(message.status));
          }
          if (typeof message.progress === 'number') {
            setOcrProgress(Math.round(Math.min(1, Math.max(0, message.progress)) * 100));
          }
        },
      });

      const extractedText = (data.text ?? '').trim();
      setRawOcrText(extractedText);

      const parsed = parseOcrRawText(
        extractedText,
        file.name,
        fronts[0]?.name ?? 'Yara Planta Urea',
        data.confidence ?? 0,
      );
      setOcrResult(parsed);
      setOcrProgress(100);
      toast.success(
        `OCR Tesseract.js completado (${parsed.items.length} ítems · ${parsed.overallConfidence}% conf.)`,
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Error ejecutando OCR local';
      toast.error(`No se pudo procesar la imagen con Tesseract.js: ${msg}`);
    } finally {
      setOcrRunning(false);
    }
  };

  const handleRawTextChange = (nextText: string) => {
    setRawOcrText(nextText);
    setImported(false);
    setOcrResult((prev) =>
      parseOcrRawText(
        nextText,
        prev?.fileName ?? 'remision_editada.jpg',
        prev?.frontDetected ?? fronts[0]?.name ?? 'Yara Planta Urea',
        prev?.overallConfidence ?? 90,
      ),
    );
  };

  const handleSaveOcrToDb = async () => {
    if (!ocrResult || ocrResult.items.length === 0) {
      toast.error('No hay ítems detectados para guardar como orden.');
      return;
    }

    setSavingToDb(true);
    const matchedFront =
      fronts.find((f) => f.name.toLowerCase().includes(ocrResult.frontDetected.toLowerCase())) ??
      fronts[0];

    const payload = {
      tenantId: activeTenantId,
      orderNumber: ocrResult.remisionNumber,
      remisionNumber: ocrResult.remisionNumber,
      supplierName: ocrResult.supplier,
      supplier: ocrResult.supplier,
      frontId: matchedFront?.id ?? 'front-1',
      frontName: matchedFront?.name ?? ocrResult.frontDetected,
      deliveryMode: 'directo_obra',
      receiverName: matchedFront?.supervisor ?? 'Almacenista de Frente',
      source: 'ocr_tesseract',
      rawText: rawOcrText,
      items: ocrResult.items.map((item) => ({
        sku: item.sku,
        description: item.description,
        unit: item.unit,
        orderedQty: item.qty,
        receivedQty: 0,
        status: 'pendiente',
        notes: `OCR ${item.confidence}%`,
      })),
    };

    try {
      const response = await fetch('/api/phase1/purchases', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        onImportOcrToPurchases(ocrResult);
        setImported(true);
        toast.success(
          `Orden ${ocrResult.remisionNumber} guardada en Neon Postgres (${ocrResult.items.length} ítems)`,
        );
        void fetchLiveReportData();
      } else {
        onImportOcrToPurchases(ocrResult);
        setImported(true);
        toast.warning(
          `API devolvió ${response.status}; orden ${ocrResult.remisionNumber} cargada en Compras local`,
        );
      }
    } catch {
      onImportOcrToPurchases(ocrResult);
      setImported(true);
      toast.warning(
        `Sin conexión a /api/phase1/purchases; orden ${ocrResult.remisionNumber} cargada en modo local`,
      );
    } finally {
      setSavingToDb(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left: Printable / Downloadable Reports */}
      <div className="space-y-4 xl:col-span-7 print:col-span-12">
        <Card
          title="Informes Oficiales · Herramientas e Interventoría"
          action={
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={() => void fetchLiveReportData()}
                disabled={loadingLive}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                title="Sincronizar con Neon Postgres"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingLive ? 'animate-spin' : ''}`}
                  aria-hidden
                />
                BD
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden />
                CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-500"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden />
                Imprimir / PDF
              </button>
            </div>
          }
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setReportType('herramientas')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  reportType === 'herramientas'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                <FileSpreadsheet className="h-4 w-4" aria-hidden />
                Informe de Herramientas
              </button>
              <button
                type="button"
                onClick={() => setReportType('interventoria')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  reportType === 'interventoria'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                <FileCheck2 className="h-4 w-4" aria-hidden />
                Informe de Interventoría
              </button>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                liveData.source === 'live'
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              <Database className="h-3 w-3" aria-hidden />
              {liveData.source === 'live'
                ? `Neon Postgres en vivo (${liveData.liveEndpoints}/5)${liveData.syncedAt ? ` · ${liveData.syncedAt}` : ''}`
                : 'Datos locales de respaldo'}
            </span>
          </div>

          {/* Printable paper preview */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-inner print:border-0 print:p-0 print:shadow-none">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                  {tenant.name} · {tenant.nit}
                </p>
                <h3 className="mt-0.5 text-base font-bold text-slate-900">
                  {reportType === 'herramientas'
                    ? 'Informe Ejecutivo de Herramientas y Equipos en Obra'
                    : 'Informe de Interventoría Operativa · Corredor Mamonal'}
                </h3>
                <p className="text-xs text-slate-500">
                  {tenant.zone} · Corte generado hoy ({new Date().toLocaleDateString('es-CO')})
                </p>
              </div>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-600">
                DOC-F1-{reportType === 'herramientas' ? 'HER' : 'INT'}-2026
              </span>
            </div>

            {reportType === 'herramientas' ? (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-2 gap-2.5 text-center sm:grid-cols-4">
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <p className="text-[10.5px] text-slate-500">Equipos activos</p>
                    <p className="text-lg font-bold text-slate-900">{metrics.activeRentalsCount}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <p className="text-[10.5px] text-slate-500">Costo imputado</p>
                    <p className="text-sm font-bold text-slate-900">
                      {formatCop(metrics.totalRentalCost)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <p className="text-[10.5px] text-slate-500">Alertas FEFO</p>
                    <p className="text-lg font-bold text-amber-700">{metrics.expiredOrSoon}</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <p className="text-[10.5px] text-slate-500">Docs. obra</p>
                    <p className="text-lg font-bold text-blue-700">{liveData.documentsCount}</p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[10.5px] uppercase text-slate-400">
                        <th className="pb-2">Código</th>
                        <th className="pb-2">Equipo / Andamio</th>
                        <th className="pb-2">Frente</th>
                        <th className="pb-2 text-right">Horas</th>
                        <th className="pb-2 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {effectiveRentals.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2 font-mono text-[11px] font-semibold text-slate-600">
                            {r.code}
                          </td>
                          <td className="py-2 text-slate-800">{r.name}</td>
                          <td className="py-2 text-slate-600">{r.frontName}</td>
                          <td className="py-2 text-right font-mono">
                            {r.elapsedHours.toFixed(1)} h
                          </td>
                          <td className="py-2 text-right font-semibold text-slate-900">
                            {formatCop(Math.max(r.elapsedHours, r.minHours) * r.hourlyRateCop)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <p className="text-xs leading-relaxed text-slate-600">
                  Certificación consolidada de trazabilidad documental, recepción directa con firma
                  electrónica, cumplimiento SLA logístico (≤ 60 min en zona industrial Mamonal) y
                  control de vencimientos FEFO para auditoría de interventoría.
                </p>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                  <div className="rounded-xl bg-slate-50 p-2.5 text-center">
                    <p className="text-[10px] text-slate-500">Alquileres activos</p>
                    <p className="text-base font-bold text-slate-900">
                      {metrics.activeRentalsCount}
                    </p>
                    <p className="text-[10px] font-medium text-slate-500">
                      {formatCop(metrics.totalRentalCost)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 text-center">
                    <p className="text-[10px] text-slate-500">Compras firmadas</p>
                    <p className="text-base font-bold text-emerald-700">
                      {metrics.signedPurchases}/{metrics.totalPurchases}
                    </p>
                    <p className="text-[10px] text-slate-500">Órdenes BD</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 text-center">
                    <p className="text-[10px] text-slate-500">Mat. por vencer</p>
                    <p className="text-base font-bold text-amber-700">{metrics.expiredOrSoon}</p>
                    <p className="text-[10px] text-slate-500">
                      {effectiveMaterials.length} lotes FEFO
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 text-center">
                    <p className="text-[10px] text-slate-500">SLA despachos</p>
                    <p className="text-base font-bold text-blue-700">{metrics.effectiveSla} min</p>
                    <p className="text-[10px] text-slate-500">
                      {liveData.dispatchesDelivered}/{liveData.dispatchesTotal} entregados
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 text-center">
                    <p className="text-[10px] text-slate-500">Avance de obra</p>
                    <p className="text-base font-bold text-indigo-700">
                      {metrics.workProgressPct}%
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {liveData.documentsCount} docs ({liveData.documentsExpiringSoon} alert.)
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[10.5px] uppercase text-slate-400">
                        <th className="pb-2">Frente</th>
                        <th className="pb-2">Cliente</th>
                        <th className="pb-2">Supervisor</th>
                        <th className="pb-2 text-right">Personal</th>
                        <th className="pb-2 text-right">SLA Prom.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {fronts.slice(0, 6).map((f) => (
                        <tr key={f.id}>
                          <td className="py-2 font-semibold text-slate-900">{f.name}</td>
                          <td className="py-2 text-slate-600">{f.client}</td>
                          <td className="py-2 text-slate-600">{f.supervisor}</td>
                          <td className="py-2 text-right">{f.activeCrew}</td>
                          <td className="py-2 text-right font-semibold text-emerald-700">
                            {f.slaMinutes} min
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Right: Real Open-Source Tesseract.js OCR Scanner */}
      <div className="xl:col-span-5 print:hidden">
        <Card
          title={
            <span className="flex items-center gap-2">
              <FileScan className="h-5 w-5 text-indigo-600" aria-hidden />
              OCR Remisiones (Tesseract.js)
            </span>
          }
          action={
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
              <Sparkles className="h-3 w-3" aria-hidden />
              OCR Real · spa
            </span>
          }
        >
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 px-4 py-5 text-center transition hover:border-indigo-400 hover:bg-indigo-50/70">
            <UploadCloud className="h-7 w-7 text-indigo-600" aria-hidden />
            <span className="mt-2 text-xs font-semibold text-slate-800">
              Subir foto o escaneo de remisión / planilla manual
            </span>
            <span className="mt-0.5 text-[11px] text-slate-500">
              JPG, PNG o WEBP · Extracción 100% local en tu navegador
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => void handleOcrFileChange(e)}
              disabled={ocrRunning}
              className="sr-only"
            />
          </label>

          {ocrPreviewUrl && (
            <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
              <div
                role="img"
                aria-label="Vista previa de remisión cargada"
                className="h-32 w-full bg-slate-100 bg-contain bg-center bg-no-repeat"
                style={{ backgroundImage: `url(${ocrPreviewUrl})` }}
              />
            </div>
          )}

          {ocrRunning ? (
            <div className="mt-4 space-y-2.5 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-indigo-900">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-600" aria-hidden />
                  {ocrStatusLabel || 'Procesando con Tesseract.js...'}
                </span>
                <span className="font-mono">{ocrProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-100">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all duration-200"
                  style={{ width: `${ocrProgress}%` }}
                />
              </div>
            </div>
          ) : (
            ocrResult && (
              <div className="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-indigo-700">
                      {ocrResult.remisionNumber}
                    </p>
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {ocrResult.supplier}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                    {ocrResult.overallConfidence}% conf.
                  </span>
                </div>

                <p className="text-[11px] text-slate-500">
                  Archivo: <span className="font-medium text-slate-700">{ocrResult.fileName}</span>{' '}
                  · Motor: {ocrResult.engine}
                </p>

                <div>
                  <label
                    htmlFor="ocr-raw-text"
                    className="mb-1 block text-[11px] font-semibold text-slate-600"
                  >
                    Texto extraído (editable — re-analiza ítems en vivo)
                  </label>
                  <textarea
                    id="ocr-raw-text"
                    rows={4}
                    value={rawOcrText}
                    onChange={(e) => handleRawTextChange(e.target.value)}
                    placeholder="El texto reconocido por Tesseract.js aparecerá aquí..."
                    className="w-full rounded-xl border border-slate-200 bg-white p-2.5 font-mono text-[11px] leading-relaxed text-slate-800 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-semibold text-slate-600">
                    Ítems detectados ({ocrResult.items.length})
                  </p>
                  <ul className="max-h-48 divide-y divide-slate-200/70 overflow-y-auto rounded-xl border border-slate-200 bg-white px-3">
                    {ocrResult.items.map((item, idx) => (
                      <li
                        key={`${item.sku}-${idx}`}
                        className="flex items-center justify-between gap-2 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-[10.5px] font-semibold text-slate-500">
                            {item.sku}
                          </span>
                          <p className="truncate font-medium text-slate-800">{item.description}</p>
                        </div>
                        <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                          {item.qty} {item.unit}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={savingToDb || imported || ocrResult.items.length === 0}
                  onClick={() => void handleSaveOcrToDb()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-emerald-600"
                >
                  {savingToDb ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                      Guardando orden en BD...
                    </>
                  ) : imported ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" aria-hidden />
                      Orden guardada en BD y Compras
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" aria-hidden />
                      💾 Guardar como Orden en BD
                    </>
                  )}
                </button>
              </div>
            )
          )}
        </Card>
      </div>
    </div>
  );
}
