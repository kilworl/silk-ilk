'use client';

import {
  AlertOctagon,
  ArrowRightLeft,
  CalendarClock,
  CheckCircle2,
  Container,
  Loader2,
  PlusCircle,
  Recycle,
  WifiOff,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import type { Role } from '@/domain/catalog';
import { Card } from '../ui/card';
import type { MaterialFefoStatus, SiteMaterialBatch, TenantId, WorkFront } from './types';

export interface CreateMaterialInput {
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
  reusableLeftover: boolean;
}

interface MaterialsExpiryPanelProps {
  tenantId: TenantId;
  userRole: Role;
  /** Permiso de escritura del módulo; si falta se decide por rol. */
  canWrite?: boolean;
  fronts: WorkFront[];
  materials: SiteMaterialBatch[];
  apiState?: 'loading' | 'live' | 'offline';
  onReassignLeftover: (id: string) => Promise<void> | void;
  onQuarantineMaterial?: (id: string) => Promise<void> | void;
  onCreateMaterial?: (input: CreateMaterialInput) => Promise<void> | void;
}

const FEFO_META: Record<MaterialFefoStatus, { label: string; badge: string; rowBorder: string }> = {
  vencido: {
    label: 'Vencido',
    badge: 'bg-rose-100 text-rose-800 ring-rose-600/20',
    rowBorder: 'border-rose-200 bg-rose-50/40',
  },
  por_vencer: {
    label: 'Por vencer (FEFO)',
    badge: 'bg-amber-100 text-amber-800 ring-amber-600/20',
    rowBorder: 'border-amber-200 bg-amber-50/35',
  },
  sobrante_reutilizable: {
    label: 'Sobrante reutilizable',
    badge: 'bg-emerald-100 text-emerald-800 ring-emerald-600/20',
    rowBorder: 'border-emerald-200/80 bg-emerald-50/30',
  },
  vigente: {
    label: 'Vigente',
    badge: 'bg-slate-100 text-slate-700 ring-slate-500/20',
    rowBorder: 'border-slate-100 bg-white',
  },
};

export function MaterialsExpiryPanel({
  tenantId,
  userRole,
  canWrite: canWriteProp,
  fronts,
  materials,
  apiState = 'live',
  onReassignLeftover,
  onQuarantineMaterial,
  onCreateMaterial,
}: MaterialsExpiryPanelProps) {
  const canWrite = canWriteProp ?? userRole !== 'cliente';

  const [filter, setFilter] = useState<'todos' | MaterialFefoStatus>('todos');
  const [transferredIds, setTransferredIds] = useState<string[]>([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [container, setContainer] = useState('Contenedor 1 · Obra');
  const [lot, setLot] = useState('');
  const [frontId, setFrontId] = useState(fronts[0]?.id ?? 'f-yara');
  const [quantity, setQuantity] = useState('8');
  const [unit, setUnit] = useState('gal');
  const [manufacturedDate, setManufacturedDate] = useState('2026-01-15');
  const [expiryDate, setExpiryDate] = useState('2026-06-30');

  const effectiveFrontId = fronts.some((f) => f.id === frontId)
    ? frontId
    : (fronts[0]?.id ?? frontId);

  const sorted = useMemo(() => {
    return [...materials]
      .filter((m) => (filter === 'todos' ? true : m.status === filter))
      .sort((a, b) => a.daysToExpiry - b.daysToExpiry);
  }, [materials, filter]);

  const counts = useMemo(() => {
    return {
      vencido: materials.filter((m) => m.status === 'vencido').length,
      por_vencer: materials.filter((m) => m.status === 'por_vencer').length,
      sobrante: materials.filter((m) => m.reusableLeftover && m.status !== 'vencido').length,
    };
  }, [materials]);

  const handleCreateSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canWrite || !onCreateMaterial) return;
    if (!name.trim()) {
      toast.error('Ingresa el nombre del material o sobrante.');
      return;
    }

    const front = fronts.find((f) => f.id === effectiveFrontId) ?? fronts[0];
    setSubmitting(true);
    try {
      await onCreateMaterial({
        tenantId,
        code:
          code.trim() || `MAT-${tenantId.toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
        name: name.trim(),
        container: container.trim() || 'Contenedor Obra',
        lot: lot.trim() || `LOT-${new Date().getFullYear()}-${Math.floor(10 + Math.random() * 89)}`,
        frontId: front?.id ?? effectiveFrontId,
        frontName: front?.name ?? 'Frente Mamonal',
        quantity: Math.max(0, Number(quantity) || 1),
        unit: unit.trim() || 'und',
        manufacturedDate,
        expiryDate,
        reusableLeftover: true,
      });
      setCode('');
      setName('');
      setLot('');
      setShowCreateForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* FEFO summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-3.5 rounded-2xl border border-rose-200 bg-rose-50/60 p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white">
            <AlertOctagon className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">
              Lotes vencidos
            </p>
            <p className="text-2xl font-bold text-rose-900">{counts.vencido}</p>
            <p className="text-[11px] text-rose-700/80">Bloquear uso y gestionar disposición</p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
            <CalendarClock className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
              Por vencer (&lt; 30 días)
            </p>
            <p className="text-2xl font-bold text-amber-950">{counts.por_vencer}</p>
            <p className="text-[11px] text-amber-800/80">Prioridad absoluta de consumo FEFO</p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Recycle className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
              Sobrantes reutilizables
            </p>
            <p className="text-2xl font-bold text-emerald-950">{counts.sobrante}</p>
            <p className="text-[11px] text-emerald-800/80">Disponibles en contenedores de obra</p>
          </div>
        </div>
      </div>

      <Card
        title="Materiales de Obra, Contenedores y Control FEFO"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {apiState === 'live' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-600/15">
                <CheckCircle2 className="h-3 w-3" aria-hidden />
                Neon Live
              </span>
            )}
            {apiState === 'offline' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-600/20">
                <WifiOff className="h-3 w-3" aria-hidden />
                Respaldo local
              </span>
            )}
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
              {(
                [
                  ['todos', 'Todos'],
                  ['vencido', 'Vencidos'],
                  ['por_vencer', 'Por vencer'],
                  ['sobrante_reutilizable', 'Sobrantes'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setFilter(val)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    filter === val
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {canWrite && onCreateMaterial ? (
              <button
                type="button"
                onClick={() => setShowCreateForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-500"
              >
                <PlusCircle className="h-3.5 w-3.5" aria-hidden />
                {showCreateForm ? 'Cerrar' : 'Nuevo lote'}
              </button>
            ) : !canWrite ? (
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                Solo lectura · Cliente
              </span>
            ) : null}
          </div>
        }
      >
        {showCreateForm && canWrite && onCreateMaterial && (
          <form
            onSubmit={handleCreateSubmit}
            className="mb-5 rounded-2xl border border-blue-200/80 bg-blue-50/40 p-4"
          >
            <h3 className="text-sm font-semibold text-slate-900">
              Registrar lote de material o sobrante de obra
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Código (opcional)
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="MAT-SIK-099"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Material / Producto *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Pintura Epóxica Anticorrosiva Gris"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Frente
                </label>
                <select
                  value={effectiveFrontId}
                  onChange={(e) => setFrontId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                >
                  {fronts.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Contenedor / Ubicación
                </label>
                <input
                  type="text"
                  value={container}
                  onChange={(e) => setContainer(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">Lote</label>
                <input
                  type="text"
                  value={lot}
                  onChange={(e) => setLot(e.target.value)}
                  placeholder="LOT-2604-A"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Cantidad
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Unidad
                  </label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Fabricación
                  </label>
                  <input
                    type="date"
                    value={manufacturedDate}
                    onChange={(e) => setManufacturedDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Vencimiento
                  </label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs"
                  />
                </div>
              </div>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
                Guardar lote
              </button>
            </div>
          </form>
        )}

        {sorted.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Aún no hay materiales. Registra el primer lote.
          </p>
        ) : (
          <div className="space-y-3">
            {sorted.map((batch) => {
              const meta = FEFO_META[batch.status];
              const isTransferred =
                transferredIds.includes(batch.id) ||
                batch.container.includes('Traslado solicitado');
              return (
                <div
                  key={batch.id}
                  className={`flex flex-col gap-3 rounded-2xl border p-4 lg:flex-row lg:items-center lg:justify-between ${meta.rowBorder}`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-600">
                        {batch.code}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${meta.badge}`}
                      >
                        {meta.label}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                        <Container className="h-3 w-3 text-slate-400" aria-hidden />
                        {batch.container}
                      </span>
                    </div>

                    <h3 className="mt-1.5 text-sm font-semibold text-slate-900">{batch.name}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span>
                        Frente: <strong className="text-slate-700">{batch.frontName}</strong>
                      </span>
                      <span>Lote: {batch.lot}</span>
                      <span>Fabricado: {batch.manufacturedDate}</span>
                      <span>
                        Vence:{' '}
                        <strong
                          className={
                            batch.daysToExpiry <= 0
                              ? 'text-rose-700'
                              : batch.daysToExpiry <= 30
                                ? 'text-amber-700'
                                : 'text-slate-700'
                          }
                        >
                          {batch.expiryDate} (
                          {batch.daysToExpiry < 0
                            ? `hace ${Math.abs(batch.daysToExpiry)} días`
                            : `en ${batch.daysToExpiry} días`}
                          )
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-3 lg:border-t-0 lg:pt-0">
                    <div className="rounded-xl bg-white px-3 py-1.5 text-right ring-1 ring-slate-200/80">
                      <p className="text-[10.5px] font-medium uppercase text-slate-400">Saldo</p>
                      <p className="text-sm font-bold text-slate-900">
                        {batch.quantity} {batch.unit}
                      </p>
                    </div>

                    {canWrite &&
                      (batch.status === 'vencido' ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (onQuarantineMaterial) {
                              void onQuarantineMaterial(batch.id);
                            } else {
                              toast.warning(
                                `Lote ${batch.lot} bloqueado en cuarentena para disposición ambiental`,
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-rose-500"
                        >
                          <AlertOctagon className="h-3.5 w-3.5" aria-hidden />
                          Cuarentena
                        </button>
                      ) : batch.reusableLeftover ? (
                        <button
                          type="button"
                          disabled={isTransferred}
                          onClick={() => {
                            setTransferredIds((prev) => [...prev, batch.id]);
                            void onReassignLeftover(batch.id);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:bg-emerald-100 disabled:text-emerald-800"
                        >
                          {isTransferred ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                              Traslado en cola
                            </>
                          ) : (
                            <>
                              <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden />
                              Reasignar sobrante
                            </>
                          )}
                        </button>
                      ) : null)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
