'use client';

import {
  AlertTriangle,
  Clock,
  DollarSign,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  Wrench,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Card } from '../ui/card';
import { formatCop, type RentalItem } from './types';

interface RentalsPanelProps {
  rentals: RentalItem[];
  onTogglePause: (id: string) => void;
  onRequestReturn: (id: string) => void;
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

export function RentalsPanel({ rentals, onTogglePause, onRequestReturn }: RentalsPanelProps) {
  const [ownershipFilter, setOwnershipFilter] = useState<'todos' | 'alquilado' | 'propio'>('todos');
  const [liveSeconds, setLiveSeconds] = useState(0);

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
        }
      >
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            No hay equipos registrados para el filtro actual.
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
                        <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          {CATEGORY_LABEL[item.category]}
                        </span>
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

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onTogglePause(item.id);
                            toast.info(
                              item.status === 'pausado'
                                ? `Contador reanudado para ${item.code}`
                                : `Equipo ${item.code} puesto en stand-by`,
                            );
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
                              onRequestReturn(item.id);
                              toast.success(
                                `Corte y retiro programado para ${item.code} (${item.supplier})`,
                              );
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                            Cortar alquiler
                          </button>
                        )}
                      </div>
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
