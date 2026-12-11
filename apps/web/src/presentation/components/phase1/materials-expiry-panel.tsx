'use client';

import {
  AlertOctagon,
  ArrowRightLeft,
  CalendarClock,
  CheckCircle2,
  Container,
  Recycle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Card } from '../ui/card';
import type { MaterialFefoStatus, SiteMaterialBatch } from './types';

interface MaterialsExpiryPanelProps {
  materials: SiteMaterialBatch[];
  onReassignLeftover: (id: string) => void;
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

export function MaterialsExpiryPanel({ materials, onReassignLeftover }: MaterialsExpiryPanelProps) {
  const [filter, setFilter] = useState<'todos' | MaterialFefoStatus>('todos');
  const [transferredIds, setTransferredIds] = useState<string[]>([]);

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
        }
      >
        {sorted.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Sin lotes registrados bajo este filtro FEFO.
          </p>
        ) : (
          <div className="space-y-3">
            {sorted.map((batch) => {
              const meta = FEFO_META[batch.status];
              const isTransferred = transferredIds.includes(batch.id);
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

                    {batch.status === 'vencido' ? (
                      <button
                        type="button"
                        onClick={() =>
                          toast.warning(
                            `Lote ${batch.lot} bloqueado en cuarentena para disposición ambiental`,
                          )
                        }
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
                          onReassignLeftover(batch.id);
                          toast.success(
                            `Traslado interno FEFO solicitado para ${batch.code} (${batch.quantity} ${batch.unit})`,
                          );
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
                    ) : null}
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
