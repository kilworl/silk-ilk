'use client';

import {
  AlertTriangle,
  Building2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  FileBarChart2,
  FlaskConical,
  FolderKanban,
  HardHat,
  HelpCircle,
  ShieldCheck,
  Truck,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ROLE_LABEL, type Role } from '@/domain/catalog';
import { KpiCard } from '../ui/kpi-card';
import { LogisticsTrackingPanel } from './logistics-tracking-panel';
import { MaterialsExpiryPanel, type CreateMaterialInput } from './materials-expiry-panel';
import {
  createPhase1Item,
  fetchPhase1List,
  normalizeMaterial,
  normalizeMaterialList,
  normalizePurchase,
  normalizePurchaseList,
  normalizeRental,
  normalizeRentalList,
  normalizeSingleRecord,
  patchPhase1Item,
} from './phase1-api';
import { ProjectDocsPanel } from './project-docs-panel';
import {
  PurchasesChecklistPanel,
  type CreatePurchaseOrderInput,
  type SavePurchaseOrderInput,
} from './purchases-checklist-panel';
import { RentalsPanel, type CreateRentalInput } from './rentals-panel';
import { ReportsOcrPanel } from './reports-ocr-panel';
import {
  formatCop,
  INITIAL_DISPATCHES,
  INITIAL_FRONTS,
  INITIAL_MATERIALS,
  INITIAL_PURCHASES,
  INITIAL_RENTALS,
  INITIAL_WEEKLY_PLAN,
  TENANTS,
  type ChecklistItemStatus,
  type DirectPurchaseOrder,
  type OcrExtractionResult,
  type RentalItem,
  type SiteMaterialBatch,
  type TenantId,
  type TransportType,
  type WeeklyPlanItem,
} from './types';

type HubTab = 'alquileres' | 'compras' | 'materiales' | 'proyectos' | 'logistica' | 'informes';

const TABS: { id: HubTab; label: string; icon: LucideIcon }[] = [
  { id: 'alquileres', label: 'Alquileres', icon: Wrench },
  { id: 'compras', label: 'Compras', icon: ClipboardCheck },
  { id: 'materiales', label: 'Materiales', icon: FlaskConical },
  { id: 'proyectos', label: 'Proyectos', icon: FolderKanban },
  { id: 'logistica', label: 'Logística GPS', icon: Truck },
  { id: 'informes', label: 'Informes OCR', icon: FileBarChart2 },
];

const ROLE_BADGE_STYLE: Record<Role, string> = {
  admin: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  bodega: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  campo: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  cliente: 'bg-slate-100 text-slate-700 ring-slate-500/20',
};

interface OperationsHubProps {
  userRole?: Role;
  userName?: string;
}

export function OperationsHub({ userRole = 'admin', userName }: OperationsHubProps) {
  const canWrite = userRole !== 'cliente';

  const [tenantId, setTenantId] = useState<TenantId>('ilk');
  const [selectedFrontId, setSelectedFrontId] = useState<string>('todos');
  const [activeTab, setActiveTab] = useState<HubTab>('alquileres');
  const [showQuickGuide, setShowQuickGuide] = useState(true);

  const [rentals, setRentals] = useState<RentalItem[]>(() =>
    INITIAL_RENTALS.filter((r) => r.tenantId === 'ilk'),
  );
  const [purchases, setPurchases] = useState<DirectPurchaseOrder[]>(() =>
    INITIAL_PURCHASES.filter((p) => p.tenantId === 'ilk'),
  );
  const [materials, setMaterials] = useState<SiteMaterialBatch[]>(() =>
    INITIAL_MATERIALS.filter((m) => m.tenantId === 'ilk'),
  );
  const [weeklyPlan, setWeeklyPlan] = useState<WeeklyPlanItem[]>(INITIAL_WEEKLY_PLAN);

  const [rentalsApiState, setRentalsApiState] = useState<'loading' | 'live' | 'offline'>('loading');
  const [purchasesApiState, setPurchasesApiState] = useState<'loading' | 'live' | 'offline'>(
    'loading',
  );
  const [materialsApiState, setMaterialsApiState] = useState<'loading' | 'live' | 'offline'>(
    'loading',
  );

  const syncTenantResources = useCallback(async (targetTenant: TenantId) => {
    setRentalsApiState('loading');
    setPurchasesApiState('loading');
    setMaterialsApiState('loading');

    const [rentalsRes, purchasesRes, materialsRes] = await Promise.all([
      fetchPhase1List('rentals', targetTenant, normalizeRentalList),
      fetchPhase1List('purchases', targetTenant, normalizePurchaseList),
      fetchPhase1List('materials', targetTenant, normalizeMaterialList),
    ]);

    if (rentalsRes.ok) {
      setRentals(rentalsRes.data);
      setRentalsApiState('live');
    } else {
      setRentals(INITIAL_RENTALS.filter((r) => r.tenantId === targetTenant));
      setRentalsApiState('offline');
    }

    if (purchasesRes.ok) {
      setPurchases(purchasesRes.data);
      setPurchasesApiState('live');
    } else {
      setPurchases(INITIAL_PURCHASES.filter((p) => p.tenantId === targetTenant));
      setPurchasesApiState('offline');
    }

    if (materialsRes.ok) {
      setMaterials(materialsRes.data);
      setMaterialsApiState('live');
    } else {
      setMaterials(INITIAL_MATERIALS.filter((m) => m.tenantId === targetTenant));
      setMaterialsApiState('offline');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (!cancelled) {
        void syncTenantResources(tenantId);
      }
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [tenantId, syncTenantResources]);

  const activeTenant = TENANTS.find((t) => t.id === tenantId) ?? TENANTS[0];

  const tenantFronts = useMemo(
    () => INITIAL_FRONTS.filter((f) => f.tenantId === tenantId),
    [tenantId],
  );

  const tenantRentals = useMemo(
    () =>
      rentals.filter(
        (r) =>
          r.tenantId === tenantId && (selectedFrontId === 'todos' || r.frontId === selectedFrontId),
      ),
    [rentals, tenantId, selectedFrontId],
  );

  const tenantPurchases = useMemo(
    () =>
      purchases.filter(
        (p) =>
          p.tenantId === tenantId && (selectedFrontId === 'todos' || p.frontId === selectedFrontId),
      ),
    [purchases, tenantId, selectedFrontId],
  );

  const tenantMaterials = useMemo(
    () =>
      materials.filter(
        (m) =>
          m.tenantId === tenantId && (selectedFrontId === 'todos' || m.frontId === selectedFrontId),
      ),
    [materials, tenantId, selectedFrontId],
  );

  const tenantDispatches = useMemo(
    () =>
      INITIAL_DISPATCHES.filter(
        (d) =>
          d.tenantId === tenantId && (selectedFrontId === 'todos' || d.frontId === selectedFrontId),
      ),
    [tenantId, selectedFrontId],
  );

  const tenantWeeklyPlan = useMemo(
    () => weeklyPlan.filter((w) => w.tenantId === tenantId),
    [weeklyPlan, tenantId],
  );

  const kpis = useMemo(() => {
    const rentalToday = tenantRentals
      .filter((r) => r.ownership === 'alquilado')
      .reduce((acc, r) => acc + Math.max(r.elapsedHours, r.minHours) * r.hourlyRateCop, 0);

    const avgSla =
      tenantFronts.length > 0
        ? Math.round(tenantFronts.reduce((acc, f) => acc + f.slaMinutes, 0) / tenantFronts.length)
        : 0;

    const fefoAlerts = tenantMaterials.filter(
      (m) => m.status === 'vencido' || m.status === 'por_vencer',
    ).length;

    return {
      activeFronts: tenantFronts.length,
      rentalToday,
      avgSla,
      fefoAlerts,
    };
  }, [tenantFronts, tenantRentals, tenantMaterials]);

  const handleSwitchTenant = (nextTenant: TenantId) => {
    setTenantId(nextTenant);
    setSelectedFrontId('todos');
  };

  // --- Rentals mutations (POST & PATCH /api/phase1/rentals) ---
  const handleCreateRental = async (input: CreateRentalInput) => {
    if (!canWrite) return;
    const payload = {
      ...input,
      elapsedHours: 0,
      startedAtIso: new Date().toISOString(),
      status: 'activo',
    };
    const res = await createPhase1Item('rentals', payload);
    if (res.ok) {
      const created =
        normalizeSingleRecord(res.payload, ['rental', 'item', 'data'], normalizeRental, tenantId) ??
        normalizeRental({ ...payload, id: `r-${Date.now()}` }, tenantId);
      setRentals((prev) => [created, ...prev]);
      setRentalsApiState('live');
      toast.success(`Equipo ${created.code} guardado en Neon Postgres.`);
    } else {
      const localItem = normalizeRental({ ...payload, id: `r-local-${Date.now()}` }, tenantId);
      setRentals((prev) => [localItem, ...prev]);
      toast.warning(`API no disponible (${res.error}). Equipo agregado en vista local.`);
    }
  };

  const handleToggleRentalPause = async (id: string) => {
    if (!canWrite) return;
    const target = rentals.find((r) => r.id === id);
    if (!target) return;
    const nextStatus: RentalItem['status'] = target.status === 'pausado' ? 'activo' : 'pausado';

    setRentals((prev) => prev.map((r) => (r.id === id ? { ...r, status: nextStatus } : r)));

    const res = await patchPhase1Item('rentals', id, {
      tenantId,
      status: nextStatus,
    });
    if (res.ok) {
      setRentalsApiState('live');
      toast.info(
        nextStatus === 'activo'
          ? `Contador reanudado para ${target.code} (guardado)`
          : `Equipo ${target.code} puesto en stand-by (guardado)`,
      );
    } else {
      toast.warning(`Estado actualizado localmente para ${target.code} (${res.error}).`);
    }
  };

  const handleRequestRentalReturn = async (id: string) => {
    if (!canWrite) return;
    const target = rentals.find((r) => r.id === id);
    if (!target) return;

    setRentals((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'en_devolucion' } : r)));

    const res = await patchPhase1Item('rentals', id, {
      tenantId,
      status: 'en_devolucion',
      returnedAt: new Date().toISOString(),
    });
    if (res.ok) {
      setRentalsApiState('live');
      toast.success(`Corte y retiro programado para ${target.code} (${target.supplier})`);
    } else {
      toast.warning(`Corte registrado localmente para ${target.code} (${res.error}).`);
    }
  };

  // --- Purchases mutations (POST & PATCH /api/phase1/purchases) ---
  const handleUpdatePurchaseItem = (
    orderId: string,
    itemId: string,
    patch: { status?: ChecklistItemStatus; receivedQty?: number; notes?: string },
  ) => {
    if (!canWrite) return;
    setPurchases((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        return {
          ...order,
          items: order.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
        };
      }),
    );
  };

  const handleCreatePurchaseOrder = async (input: CreatePurchaseOrderInput) => {
    if (!canWrite) return;
    const payload = {
      tenantId: input.tenantId,
      poNumber: input.poNumber,
      remisionNumber: input.remisionNumber,
      supplier: input.supplier,
      frontId: input.frontId,
      frontName: input.frontName,
      receiverName: input.receiverName,
      etaLabel: 'En recepción en frente',
      status: 'abierta',
      items: [
        {
          id: `pi-${Date.now()}`,
          sku: input.itemSku,
          description: input.itemDescription,
          unit: input.itemUnit,
          orderedQty: input.itemQty,
          receivedQty: input.itemQty,
          status: 'pendiente',
          notes: '',
        },
      ],
    };

    const res = await createPhase1Item('purchases', payload);
    if (res.ok) {
      const created =
        normalizeSingleRecord(
          res.payload,
          ['purchase', 'order', 'item', 'data'],
          normalizePurchase,
          tenantId,
        ) ?? normalizePurchase({ ...payload, id: `po-${Date.now()}` }, tenantId);
      setPurchases((prev) => [created, ...prev]);
      setPurchasesApiState('live');
      toast.success(`Orden ${created.poNumber} creada en Neon Postgres.`);
    } else {
      const localOrder = normalizePurchase({ ...payload, id: `po-local-${Date.now()}` }, tenantId);
      setPurchases((prev) => [localOrder, ...prev]);
      toast.warning(`API no disponible (${res.error}). Orden creada en vista local.`);
    }
  };

  const handleSavePurchaseOrder = async (input: SavePurchaseOrderInput) => {
    if (!canWrite) return;
    const target = purchases.find((o) => o.id === input.orderId);

    setPurchases((prev) =>
      prev.map((order) =>
        order.id === input.orderId
          ? {
              ...order,
              items: input.items,
              status: input.status ?? order.status,
              signatureDataUrl: input.signature?.dataUrl ?? order.signatureDataUrl,
              signatureHash: input.signature?.hash ?? order.signatureHash,
              signedAt: input.signature?.signedAt ?? order.signedAt,
            }
          : order,
      ),
    );

    const res = await patchPhase1Item('purchases', input.orderId, {
      tenantId,
      items: input.items,
      status: input.status ?? 'abierta',
      signatureDataUrl: input.signature?.dataUrl ?? null,
      signatureHash: input.signature?.hash ?? null,
      signedAt: input.signature?.signedAt ?? null,
    });

    if (res.ok) {
      setPurchasesApiState('live');
      if (input.signature && input.status === 'cerrada') {
        toast.success(
          `Recepción ${target?.poNumber ?? ''} sellada y cerrada en Neon Postgres (${input.signature.hash})`,
        );
      } else {
        toast.success(`Checklist de ${target?.poNumber ?? 'orden'} guardado en servidor.`);
      }
    } else {
      toast.warning(`Cambios guardados localmente (${res.error}).`);
    }
  };

  // --- Materials mutations (POST & PATCH /api/phase1/materials) ---
  const handleCreateMaterial = async (input: CreateMaterialInput) => {
    if (!canWrite) return;
    const payload = {
      ...input,
    };
    const res = await createPhase1Item('materials', payload);
    if (res.ok) {
      const created =
        normalizeSingleRecord(
          res.payload,
          ['material', 'batch', 'item', 'data'],
          normalizeMaterial,
          tenantId,
        ) ?? normalizeMaterial({ ...payload, id: `mat-${Date.now()}` }, tenantId);
      setMaterials((prev) => [created, ...prev]);
      setMaterialsApiState('live');
      toast.success(`Lote ${created.code} registrado en Neon Postgres.`);
    } else {
      const localBatch = normalizeMaterial({ ...payload, id: `mat-local-${Date.now()}` }, tenantId);
      setMaterials((prev) => [localBatch, ...prev]);
      toast.warning(`API no disponible (${res.error}). Lote agregado localmente.`);
    }
  };

  const handleReassignLeftover = async (id: string) => {
    if (!canWrite) return;
    const target = materials.find((m) => m.id === id);
    if (!target) return;
    const nextContainer = target.container.includes('Traslado solicitado')
      ? target.container
      : `${target.container} · Traslado solicitado`;

    setMaterials((prev) => prev.map((m) => (m.id === id ? { ...m, container: nextContainer } : m)));

    const res = await patchPhase1Item('materials', id, {
      tenantId,
      container: nextContainer,
      reusableLeftover: true,
    });
    if (res.ok) {
      setMaterialsApiState('live');
      toast.success(
        `Traslado interno FEFO guardado para ${target.code} (${target.quantity} ${target.unit})`,
      );
    } else {
      toast.warning(`Traslado registrado localmente para ${target.code} (${res.error}).`);
    }
  };

  const handleQuarantineMaterial = async (id: string) => {
    if (!canWrite) return;
    const target = materials.find((m) => m.id === id);
    if (!target) return;
    const nextContainer = target.container.includes('Cuarentena')
      ? target.container
      : `${target.container} · Cuarentena ambiental`;

    setMaterials((prev) =>
      prev.map((m) =>
        m.id === id
          ? { ...m, status: 'vencido', reusableLeftover: false, container: nextContainer }
          : m,
      ),
    );

    const res = await patchPhase1Item('materials', id, {
      tenantId,
      status: 'vencido',
      reusableLeftover: false,
      container: nextContainer,
    });
    if (res.ok) {
      setMaterialsApiState('live');
      toast.warning(`Lote ${target.lot} bloqueado en cuarentena y persistido en servidor.`);
    } else {
      toast.warning(`Lote ${target.lot} bloqueado localmente (${res.error}).`);
    }
  };

  const handleChangeWeeklyTransport = (id: string, transport: TransportType) => {
    if (!canWrite) return;
    setWeeklyPlan((prev) => prev.map((w) => (w.id === id ? { ...w, transport } : w)));
  };

  const handleConfirmWeeklyItem = (id: string) => {
    if (!canWrite) return;
    setWeeklyPlan((prev) =>
      prev.map((w) =>
        w.id === id
          ? { ...w, confirmed: true, assignedDispatch: 'Lunes 07:15 · Excepción aprobada' }
          : w,
      ),
    );
  };

  const handleImportOcrToPurchases = (result: OcrExtractionResult) => {
    const targetFront = tenantFronts[0];
    const newOrder: DirectPurchaseOrder = {
      id: `po-ocr-${Date.now()}`,
      tenantId,
      poNumber: `OC-OCR-${Math.floor(1000 + Math.random() * 9000)}`,
      remisionNumber: result.remisionNumber,
      supplier: result.supplier,
      frontId: targetFront?.id ?? 'f-yara',
      frontName: targetFront?.name ?? result.frontDetected,
      receiverName: targetFront?.supervisor ?? 'Supervisor de frente',
      etaLabel: `Importada por OCR (${result.overallConfidence}% conf.)`,
      status: 'abierta',
      items: result.items.map((it, idx) => ({
        id: `ocr-it-${Date.now()}-${idx}`,
        sku: it.sku,
        description: it.description,
        unit: it.unit,
        orderedQty: it.qty,
        receivedQty: it.qty,
        status: 'pendiente',
        notes: 'Extraído por OCR local',
      })),
    };
    setPurchases((prev) => [newOrder, ...prev]);
    setActiveTab('compras');

    if (canWrite) {
      void createPhase1Item('purchases', newOrder as unknown as Record<string, unknown>).then(
        (res) => {
          if (res.ok) {
            const persisted = normalizeSingleRecord(
              res.payload,
              ['purchase', 'order', 'item', 'data'],
              normalizePurchase,
              tenantId,
            );
            if (persisted) {
              setPurchases((prev) => prev.map((o) => (o.id === newOrder.id ? persisted : o)));
            }
          }
        },
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Compact Top Bar: Title + Role Pill + Tenant Switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Operaciones Mamonal
            </h1>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${ROLE_BADGE_STYLE[userRole]}`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
              {ROLE_LABEL[userRole]}
              {userName ? ` · ${userName}` : ''}
              {!canWrite ? ' (Lectura)' : ''}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {activeTenant.name} · {activeTenant.zone}
          </p>
        </div>

        {/* Multitenant Switcher */}
        <div className="flex shrink-0 items-center gap-1 self-start rounded-2xl border border-slate-200/80 bg-white p-1 shadow-sm sm:self-auto print:hidden">
          <span className="hidden items-center gap-1 pl-2 pr-1 text-[10.5px] font-semibold uppercase tracking-wide text-slate-400 md:inline-flex">
            <Building2 className="h-3.5 w-3.5" aria-hidden />
            Empresa
          </span>
          {TENANTS.map((t) => {
            const selected = t.id === tenantId;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSwitchTenant(t.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  selected
                    ? `${t.accent} text-white shadow-sm`
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {t.id === 'ilk' ? 'ILK Ingeniería' : 'Empresa CC'}
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible Beginner-Friendly Quick Guide Strip */}
      <div className="rounded-2xl border border-blue-100 bg-blue-50/60 px-3.5 py-2.5 print:hidden">
        <button
          type="button"
          onClick={() => setShowQuickGuide((prev) => !prev)}
          className="flex w-full items-center justify-between gap-2 text-left text-xs font-semibold text-blue-900"
        >
          <span className="inline-flex items-center gap-1.5">
            <HelpCircle className="h-3.5 w-3.5 text-blue-600" aria-hidden />
            Guía rápida
          </span>
          {showQuickGuide ? (
            <ChevronUp className="h-3.5 w-3.5 text-blue-500" aria-hidden />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-blue-500" aria-hidden />
          )}
        </button>
        {showQuickGuide && (
          <p className="mt-1.5 text-xs text-blue-800/90">
            <strong>1.</strong> Elige un módulo · <strong>2.</strong> Registra o escanea ·{' '}
            <strong>3.</strong> Todo queda guardado y notificado en tiempo real.
          </p>
        )}
      </div>

      {/* Clean 4-Card KPI Grid (2x2 on mobile, 4 cols on desktop) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <KpiCard
          label="Frentes activos"
          value={kpis.activeFronts}
          hint="Corredor Mamonal"
          icon={HardHat}
          accent="bg-blue-50 text-blue-600"
          index={0}
        />
        <KpiCard
          label="Alquileres hoy"
          value={formatCop(kpis.rentalToday)}
          hint="Equipos en curso"
          icon={Wrench}
          accent="bg-amber-50 text-amber-600"
          index={1}
        />
        <KpiCard
          label="SLA promedio"
          value={`${kpis.avgSla} min`}
          hint="Meta ≤ 60 min"
          icon={Clock}
          accent="bg-emerald-50 text-emerald-600"
          index={2}
        />
        <KpiCard
          label="Alertas FEFO"
          value={kpis.fefoAlerts}
          hint="Por vencer / vencidos"
          icon={AlertTriangle}
          accent="bg-rose-50 text-rose-600"
          index={3}
        />
      </div>

      {/* Horizontally Scrollable Module Pill Tabs */}
      <div
        role="tablist"
        aria-label="Módulos operativos"
        className="no-scrollbar flex gap-1.5 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white/95 p-1.5 shadow-sm backdrop-blur print:hidden"
      >
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setActiveTab(id)}
              className={`relative flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                active ? 'text-blue-700' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="phase1ActiveTab"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 -z-10 rounded-xl bg-blue-50 ring-1 ring-blue-600/20"
                />
              )}
              <Icon className="h-3.5 w-3.5" aria-hidden />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Compact Active Fronts Filter Strip */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 print:hidden">
        <button
          type="button"
          onClick={() => setSelectedFrontId('todos')}
          className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition ${
            selectedFrontId === 'todos'
              ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          Todos los frentes ({tenantFronts.length})
        </button>
        {tenantFronts.map((front) => {
          const active = selectedFrontId === front.id;
          const dot =
            front.status === 'alerta'
              ? 'bg-rose-500'
              : front.status === 'corte'
                ? 'bg-amber-400'
                : 'bg-emerald-500';
          return (
            <button
              key={front.id}
              type="button"
              onClick={() => setSelectedFrontId(front.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                active
                  ? 'border-blue-400 bg-blue-50 font-semibold text-blue-800'
                  : 'border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden />
              <span>{front.name}</span>
            </button>
          );
        })}
      </div>

      {/* Active Workspace Panel */}
      <div>
        {activeTab === 'alquileres' && (
          <RentalsPanel
            tenantId={tenantId}
            userRole={userRole}
            fronts={tenantFronts}
            rentals={tenantRentals}
            apiState={rentalsApiState}
            onTogglePause={handleToggleRentalPause}
            onRequestReturn={handleRequestRentalReturn}
            onCreateRental={handleCreateRental}
          />
        )}

        {activeTab === 'compras' && (
          <PurchasesChecklistPanel
            tenantId={tenantId}
            userRole={userRole}
            fronts={tenantFronts}
            orders={tenantPurchases}
            apiState={purchasesApiState}
            onUpdateItem={handleUpdatePurchaseItem}
            onCreateOrder={handleCreatePurchaseOrder}
            onSaveOrder={handleSavePurchaseOrder}
          />
        )}

        {activeTab === 'materiales' && (
          <MaterialsExpiryPanel
            tenantId={tenantId}
            userRole={userRole}
            fronts={tenantFronts}
            materials={tenantMaterials}
            apiState={materialsApiState}
            onReassignLeftover={handleReassignLeftover}
            onQuarantineMaterial={handleQuarantineMaterial}
            onCreateMaterial={handleCreateMaterial}
          />
        )}

        {activeTab === 'proyectos' && (
          <ProjectDocsPanel
            tenantId={tenantId}
            userRole={userRole}
            userName={userName}
            fronts={tenantFronts}
            selectedFrontId={selectedFrontId}
          />
        )}

        {activeTab === 'logistica' && (
          <LogisticsTrackingPanel
            dispatches={tenantDispatches}
            weeklyPlan={tenantWeeklyPlan}
            onChangeWeeklyTransport={handleChangeWeeklyTransport}
            onConfirmWeeklyItem={handleConfirmWeeklyItem}
          />
        )}

        {activeTab === 'informes' && (
          <ReportsOcrPanel
            tenant={activeTenant}
            fronts={tenantFronts}
            rentals={tenantRentals}
            materials={tenantMaterials}
            onImportOcrToPurchases={handleImportOcrToPurchases}
          />
        )}
      </div>
    </div>
  );
}
