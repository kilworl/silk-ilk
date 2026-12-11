'use client';

import {
  AlertTriangle,
  Building2,
  ClipboardCheck,
  Clock,
  FileBarChart2,
  FlaskConical,
  HardHat,
  Layers,
  Truck,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { KpiCard } from '../ui/kpi-card';
import { LogisticsTrackingPanel } from './logistics-tracking-panel';
import { MaterialsExpiryPanel } from './materials-expiry-panel';
import { PurchasesChecklistPanel } from './purchases-checklist-panel';
import { RentalsPanel } from './rentals-panel';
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

type HubTab = 'alquileres' | 'compras' | 'materiales' | 'logistica' | 'informes';

const TABS: { id: HubTab; label: string; icon: LucideIcon }[] = [
  { id: 'alquileres', label: 'Alquileres y Propios', icon: Wrench },
  { id: 'compras', label: 'Compras → Frente', icon: ClipboardCheck },
  { id: 'materiales', label: 'Materiales y FEFO', icon: FlaskConical },
  { id: 'logistica', label: 'Logística y GPS', icon: Truck },
  { id: 'informes', label: 'Informes y OCR', icon: FileBarChart2 },
];

export function OperationsHub() {
  const [tenantId, setTenantId] = useState<TenantId>('ilk');
  const [selectedFrontId, setSelectedFrontId] = useState<string>('todos');
  const [activeTab, setActiveTab] = useState<HubTab>('alquileres');

  const [rentals, setRentals] = useState<RentalItem[]>(INITIAL_RENTALS);
  const [purchases, setPurchases] = useState<DirectPurchaseOrder[]>(INITIAL_PURCHASES);
  const [materials, setMaterials] = useState<SiteMaterialBatch[]>(INITIAL_MATERIALS);
  const [weeklyPlan, setWeeklyPlan] = useState<WeeklyPlanItem[]>(INITIAL_WEEKLY_PLAN);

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

  const handleToggleRentalPause = (id: string) => {
    setRentals((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, status: r.status === 'pausado' ? 'activo' : 'pausado' } : r,
      ),
    );
  };

  const handleRequestRentalReturn = (id: string) => {
    setRentals((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'en_devolucion' } : r)));
  };

  const handleUpdatePurchaseItem = (
    orderId: string,
    itemId: string,
    patch: { status?: ChecklistItemStatus; receivedQty?: number; notes?: string },
  ) => {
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

  const handleReassignLeftover = (id: string) => {
    setMaterials((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, container: `${m.container} · Traslado solicitado` } : m,
      ),
    );
  };

  const handleChangeWeeklyTransport = (id: string, transport: TransportType) => {
    setWeeklyPlan((prev) => prev.map((w) => (w.id === id ? { ...w, transport } : w)));
  };

  const handleConfirmWeeklyItem = (id: string) => {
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
  };

  return (
    <div className="space-y-6">
      {/* Header + Multitenant Switcher */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 ring-1 ring-blue-600/15">
              <Layers className="h-3.5 w-3.5" aria-hidden />
              Fase 1 · Centro de Control Operativo
            </span>
            <span className="text-xs text-slate-400">{activeTenant.zone}</span>
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
            Operaciones Mamonal — {activeTenant.name}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Alquileres en vivo, compras directas con firma electrónica, FEFO, SLA ≤ 60 min y OCR de
            remisiones.
          </p>
        </div>

        {/* Multitenant Switcher */}
        <div className="flex items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-sm print:hidden">
          <span className="hidden items-center gap-1.5 pl-2.5 pr-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400 sm:inline-flex">
            <Building2 className="h-3.5 w-3.5" aria-hidden />
            Tenant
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
                {t.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Frentes activos"
          value={kpis.activeFronts}
          hint="Corredor industrial Mamonal"
          icon={HardHat}
          accent="bg-blue-50 text-blue-600"
          index={0}
        />
        <KpiCard
          label="Alquileres hoy"
          value={formatCop(kpis.rentalToday)}
          hint="Andamios, montacargas y plantas"
          icon={Wrench}
          accent="bg-amber-50 text-amber-600"
          index={1}
        />
        <KpiCard
          label="SLA promedio Mamonal"
          value={`${kpis.avgSla} min`}
          hint="Meta operativa ≤ 60 min"
          icon={Clock}
          accent="bg-emerald-50 text-emerald-600"
          index={2}
        />
        <KpiCard
          label="Alertas FEFO"
          value={kpis.fefoAlerts}
          hint="Vencidos o próximos a vencer"
          icon={AlertTriangle}
          accent="bg-rose-50 text-rose-600"
          index={3}
        />
      </div>

      {/* Active Fronts Strip (Mamonal 9-10 fronts) */}
      <div className="rounded-2xl border border-slate-100 bg-white p-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.06)] print:hidden">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">
            Filtrar por frente activo ({tenantFronts.length} frentes en {activeTenant.name})
          </span>
          {selectedFrontId !== 'todos' && (
            <button
              type="button"
              onClick={() => setSelectedFrontId('todos')}
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Ver todos los frentes
            </button>
          )}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedFrontId('todos')}
            className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              selectedFrontId === 'todos'
                ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            Todos ({tenantFronts.length})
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
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'border-blue-300 bg-blue-50 font-semibold text-blue-800 ring-1 ring-blue-500/20'
                    : 'border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden />
                <span>{front.name}</span>
                <span className="font-mono text-[10.5px] text-slate-400">{front.slaMinutes}m</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sleek Tab Bar */}
      <div
        role="tablist"
        aria-label="Módulos Fase 1"
        className="flex gap-1.5 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white/90 p-1.5 shadow-sm backdrop-blur print:hidden"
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
              className={`relative flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors ${
                active ? 'text-blue-700' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="phase1ActiveTab"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 -z-10 rounded-xl bg-blue-50 ring-1 ring-blue-600/15"
                />
              )}
              <Icon className="h-4 w-4" aria-hidden />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Workspace Panel */}
      <div>
        {activeTab === 'alquileres' && (
          <RentalsPanel
            rentals={tenantRentals}
            onTogglePause={handleToggleRentalPause}
            onRequestReturn={handleRequestRentalReturn}
          />
        )}

        {activeTab === 'compras' && (
          <PurchasesChecklistPanel
            orders={tenantPurchases}
            onUpdateItem={handleUpdatePurchaseItem}
          />
        )}

        {activeTab === 'materiales' && (
          <MaterialsExpiryPanel
            materials={tenantMaterials}
            onReassignLeftover={handleReassignLeftover}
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
