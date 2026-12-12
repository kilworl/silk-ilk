'use client';

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  DollarSign,
  Loader2,
  PauseCircle,
  PlayCircle,
  PlusCircle,
  RotateCcw,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import type { Role } from '@/domain/catalog';
import { Card } from '../ui/card';
import { ScaffoldBadge } from '../ui/scaffold-icon';
import { formatCop, type RentalItem, type TenantId, type WorkFront } from './types';

export interface CreateRentalInput {
  tenantId: TenantId;
  code: string;
  name: string;
  category: RentalItem['category'];
  ownership: RentalItem['ownership'];
  supplier: string;
  frontId: string;
  frontName: string;
  hourlyRateCop: number;
  minHours: number;
  maxHours: number;
}

interface RentalsPanelProps {
  tenantId: TenantId;
  userRole: Role;
  /** Permiso de escritura del módulo; si falta se decide por rol. */
  canWrite?: boolean;
  fronts: WorkFront[];
  rentals: RentalItem[];
  apiState?: 'loading' | 'live' | 'offline';
  onTogglePause: (id: string) => Promise<void> | void;
  onRequestReturn: (id: string) => Promise<void> | void;
  onCreateRental?: (input: CreateRentalInput) => Promise<void> | void;
}

const OWNERSHIP_BADGE: Record<RentalItem['ownership'], string> = {
  alquilado: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  propio: 'bg-blue-50 text-blue-700 ring-blue-600/20',
};

const CATEGORY_LABEL: Record<RentalItem['category'], string> = {
  andamio: 'Andamio',
  montacarga: 'Montacargas',
  equipo: 'Equipo',
  generador: 'Planta / Energía',
};

export function RentalsPanel({
  tenantId,
  userRole,
  canWrite: canWriteProp,
  fronts,
  rentals,
  apiState = 'live',
  onTogglePause,
  onRequestReturn,
  onCreateRental,
}: RentalsPanelProps) {
  const canWrite = canWriteProp ?? userRole !== 'cliente';

  const [ownershipFilter, setOwnershipFilter] = useState<'todos' | 'alquilado' | 'propio'>('todos');
  const [liveSeconds, setLiveSeconds] = useState(0);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<RentalItem['category']>('andamio');
  const [ownership, setOwnership] = useState<RentalItem['ownership']>('alquilado');
  const [supplier, setSupplier] = useState('Equipos & Andamios del Caribe');
  const [frontId, setFrontId] = useState(fronts[0]?.id ?? 'f-yara');
  const [hourlyRateCop, setHourlyRateCop] = useState('45000');
  const [minHours, setMinHours] = useState('4');
  const [maxHours, setMaxHours] = useState('40');

  const effectiveFrontId = fronts.some((f) => f.id === frontId)
    ? frontId
    : (fronts[0]?.id ?? frontId);

  useEffect(() => {
    const id = window.setInterval(() => {
      setLiveSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const filtered = useMemo(
    () =>
      rentals.filter((r) => (ownershipFilter === 'todos' ? true : r.ownership === ownershipFilter)),
    [rentals, ownershipFilter],
  );

  const totals = useMemo(() => {
    let rentedHourly = 0;
    let rentedAccumulated = 0;
    let ownedAccumulated = 0;
    let overruns = 0;

    for (const r of rentals) {
      const extraHours =
        r.status === 'pausado' || r.status === 'en_devolucion' ? 0 : liveSeconds / 3600;
      const hours = r.elapsedHours + extraHours;
      const billableHours = Math.max(hours, r.minHours);
      const cost = billableHours * r.hourlyRateCop;
      if (r.ownership === 'alquilado') {
        if (r.status !== 'pausado' && r.status !== 'en_devolucion') {
          rentedHourly += r.hourlyRateCop;
        }
        rentedAccumulated += cost;
      } else {
        ownedAccumulated += cost;
      }
      if (hours >= r.maxHours * 0.88 && r.status !== 'en_devolucion') {
        overruns += 1;
      }
    }

    return { rentedHourly, rentedAccumulated, ownedAccumulated, overruns };
  }, [rentals, liveSeconds]);

  const handleCreateSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canWrite || !onCreateRental) return;
    if (!name.trim()) {
      toast.error('Ingresa el nombre del equipo o alquiler.');
      return;
    }

    const front = fronts.find((f) => f.id === effectiveFrontId) ?? fronts[0];
    const generatedCode =
      code.trim() ||
      `${ownership === 'alquilado' ? 'ALQ' : 'PRO'}-${category.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

    setSubmitting(true);
    try {
      await onCreateRental({
        tenantId,
        code: generatedCode,
        name: name.trim(),
        category,
        ownership,
        supplier:
          ownership === 'propio'
            ? `Activo Propio ${tenantId.toUpperCase()}`
            : supplier.trim() || 'Proveedor externo',
        frontId: front?.id ?? effectiveFrontId,
        frontName: front?.name ?? 'Frente Mamonal',
        hourlyRateCop: Math.max(0, Number(hourlyRateCop) || 0),
        minHours: Math.max(1, Number(minHours) || 4),
        maxHours: Math.max(1, Number(maxHours) || 40),
      });
      setCode('');
      setName('');
      setShowCreateForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Live cost banner */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/90 to-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-amber-800">
              Alquileres acumulados (vivo)
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-600" />
              En curso
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {formatCop(totals.rentedAccumulated)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tasa activa:{' '}
            <strong className="text-slate-700">{formatCop(totals.rentedHourly)}/h</strong>
          </p>
        </div>

        <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-br from-blue-50/80 to-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-blue-800">
              Equipos propios imputados
            </span>
            <Wrench className="h-4 w-4 text-blue-600" aria-hidden />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {formatCop(totals.ownedAccumulated)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Tarifa interna por centro de costo y frente</p>
        </div>

        <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-br from-rose-50/80 to-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-rose-800">
              Alertas de tope / sobrecosto
            </span>
            <AlertTriangle className="h-4 w-4 text-rose-600" aria-hidden />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-rose-700">
            {totals.overruns} {totals.overruns === 1 ? 'equipo' : 'equipos'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Superan el 88% o exceden el máximo de horas pactadas
          </p>
        </div>
      </div>

      <Card
        title="Control de Equipos Alquilados vs Propios"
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
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
              {(['todos', 'alquilado', 'propio'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setOwnershipFilter(tab)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition ${
                    ownershipFilter === tab
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab === 'todos' ? 'Todos' : tab === 'alquilado' ? 'Alquilados' : 'Propios'}
                </button>
              ))}
            </div>
            {canWrite && onCreateRental ? (
              <button
                type="button"
                onClick={() => setShowCreateForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-500"
              >
                <PlusCircle className="h-3.5 w-3.5" aria-hidden />
                {showCreateForm ? 'Cerrar' : 'Nuevo equipo'}
              </button>
            ) : !canWrite ? (
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                Solo lectura · Cliente
              </span>
            ) : null}
          </div>
        }
      >
        {showCreateForm && canWrite && onCreateRental && (
          <form
            onSubmit={handleCreateSubmit}
            className="mb-5 rounded-2xl border border-blue-200/80 bg-blue-50/40 p-4"
          >
            <h3 className="text-sm font-semibold text-slate-900">
              Registrar equipo propio o alquiler en frente
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Propiedad
                </label>
                <select
                  value={ownership}
                  onChange={(e) => setOwnership(e.target.value as RentalItem['ownership'])}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                >
                  <option value="alquilado">Alquilado (tercero)</option>
                  <option value="propio">Propio</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Categoría
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as RentalItem['category'])}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                >
                  <option value="andamio">Andamio</option>
                  <option value="montacarga">Montacargas</option>
                  <option value="generador">Planta / Energía</option>
                  <option value="equipo">Equipo / Herramienta</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Código (opcional)
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="ALQ-AND-020"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Frente
                </label>
                <select
                  value={effectiveFrontId}
                  onChange={(e) => setFrontId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                >
                  {fronts.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Descripción del equipo *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Andamio Certificado 12m Torre B"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                  Proveedor
                </label>
                <input
                  type="text"
                  value={supplier}
                  onChange={(e) => setSupplier(e.target.value)}
                  disabled={ownership === 'propio'}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none disabled:bg-slate-100"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Tarifa/h
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={hourlyRateCop}
                    onChange={(e) => setHourlyRateCop(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Mín h
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={minHours}
                    onChange={(e) => setMinHours(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Máx h
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={maxHours}
                    onChange={(e) => setMaxHours(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-500 disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
                Guardar equipo
              </button>
            </div>
          </form>
        )}

        {filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Aún no hay alquileres. Crea el primero.
          </p>
        ) : (
          <div className="space-y-3">
            {filtered.map((item) => {
              const isTicking = item.status !== 'pausado' && item.status !== 'en_devolucion';
              const currentHours = item.elapsedHours + (isTicking ? liveSeconds / 3600 : 0);
              const billableHours = Math.max(currentHours, item.minHours);
              const liveCost = billableHours * item.hourlyRateCop;
              const pct = Math.min(100, Math.round((currentHours / item.maxHours) * 100));
              const isExceeded = currentHours > item.maxHours;
              const isNearCap = !isExceeded && currentHours >= item.maxHours * 0.88;

              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border p-4 transition ${
                    isExceeded
                      ? 'border-rose-200 bg-rose-50/40'
                      : isNearCap
                        ? 'border-amber-200 bg-amber-50/35'
                        : 'border-slate-100 bg-slate-50/50 hover:bg-white'
                  }`}
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-500">
                          {item.code}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${OWNERSHIP_BADGE[item.ownership]}`}
                        >
                          {item.ownership === 'alquilado' ? 'Alquilado' : 'Propio ILK'}
                        </span>
                        {item.category === 'andamio' ? (
                          <ScaffoldBadge label={CATEGORY_LABEL.andamio} />
                        ) : (
                          <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                            {CATEGORY_LABEL[item.category]}
                          </span>
                        )}
                        {isExceeded && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                            <AlertTriangle className="h-3 w-3" aria-hidden />
                            Tope excedido (+{(currentHours - item.maxHours).toFixed(1)} h)
                          </span>
                        )}
                        {isNearCap && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                            <Clock className="h-3 w-3" aria-hidden />
                            Próximo a tope ({pct}%)
                          </span>
                        )}
                        {item.status === 'en_devolucion' && (
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            Devolución solicitada
                          </span>
                        )}
                        {item.status === 'pausado' && (
                          <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                            Pausado / Stand-by
                          </span>
                        )}
                      </div>

                      <h3 className="mt-1.5 text-sm font-semibold text-slate-900">{item.name}</h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Frente: <strong className="text-slate-700">{item.frontName}</strong> ·{' '}
                        Proveedor: {item.supplier}
                      </p>

                      {/* Progress bar min/max hours */}
                      <div className="mt-3 max-w-xl">
                        <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
                          <span>
                            Uso:{' '}
                            <strong className="text-slate-800">{currentHours.toFixed(2)} h</strong>{' '}
                            (mín. {item.minHours} h / máx. {item.maxHours} h)
                          </span>
                          <span className="font-semibold text-slate-700">{pct}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                          <div
                            className={`h-full rounded-full transition-all ${
                              isExceeded
                                ? 'bg-rose-500'
                                : isNearCap
                                  ? 'bg-amber-500'
                                  : 'bg-blue-600'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-3 lg:flex-col lg:items-end lg:border-t-0 lg:pt-0">
                      <div className="text-left lg:text-right">
                        <div className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <DollarSign className="h-3.5 w-3.5" aria-hidden />
                          {formatCop(item.hourlyRateCop)}/h
                        </div>
                        <p className="text-lg font-bold tracking-tight text-slate-900">
                          {formatCop(liveCost)}
                        </p>
                      </div>

                      {canWrite && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              void onTogglePause(item.id);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                          >
                            {item.status === 'pausado' ? (
                              <>
                                <PlayCircle className="h-3.5 w-3.5 text-emerald-600" aria-hidden />
                                Reanudar
                              </>
                            ) : (
                              <>
                                <PauseCircle className="h-3.5 w-3.5 text-amber-600" aria-hidden />
                                Stand-by
                              </>
                            )}
                          </button>

                          {item.ownership === 'alquilado' && item.status !== 'en_devolucion' && (
                            <button
                              type="button"
                              onClick={() => {
                                void onRequestReturn(item.id);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
                            >
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                              Cortar alquiler
                            </button>
                          )}
                        </div>
                      )}
                    </div>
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
