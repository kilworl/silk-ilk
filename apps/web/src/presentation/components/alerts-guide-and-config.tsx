'use client';

import {
  ChevronDown,
  Clock,
  Info,
  RotateCcw,
  SlidersHorizontal,
  TriangleAlert,
  Wrench,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Drawer } from 'vaul';
import type { AlertThresholds } from '@/domain/alert';
import { updateAlertThresholdsAction } from '../actions/alert-actions';
import { ui } from '../theme/tokens';

export function AlertsGuideAndConfig({
  thresholds,
  defaults,
  canConfigure,
  defaultExpanded = false,
}: {
  thresholds: AlertThresholds;
  defaults: AlertThresholds;
  canConfigure: boolean;
  defaultExpanded?: boolean;
}) {
  const router = useRouter();
  const [guideOpen, setGuideOpen] = useState(defaultExpanded);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [prolongedUseDays, setProlongedUseDays] = useState(thresholds.prolongedUseDays);
  const [maintenanceDays, setMaintenanceDays] = useState(thresholds.maintenanceDays);
  const [pending, startTransition] = useTransition();

  const isCustom =
    thresholds.prolongedUseDays !== defaults.prolongedUseDays ||
    thresholds.maintenanceDays !== defaults.maintenanceDays;

  const openEditor = () => {
    setProlongedUseDays(thresholds.prolongedUseDays);
    setMaintenanceDays(thresholds.maintenanceDays);
    setDrawerOpen(true);
  };

  const handleSave = (next: AlertThresholds) => {
    startTransition(async () => {
      const res = await updateAlertThresholdsAction(next);
      if (!res.ok) {
        toast.error(res.error ?? 'No se pudo guardar la configuración.');
        return;
      }
      toast.success(
        `Umbrales actualizados: uso ${next.prolongedUseDays} d · mantenimiento ${next.maintenanceDays} d`,
      );
      setDrawerOpen(false);
      router.refresh();
    });
  };

  return (
    <div className={`${ui.card} mb-6 overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <button
          type="button"
          onClick={() => setGuideOpen((v) => !v)}
          className="flex items-center gap-2.5 text-left"
          aria-expanded={guideOpen}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Info className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                ¿Cómo funcionan las alertas automáticas?
              </h2>
              {isCustom && (
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                  Personalizado
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Reglas activas: uso &gt; {thresholds.prolongedUseDays} d · mantenimiento &gt;{' '}
              {thresholds.maintenanceDays} d · devoluciones vencidas
            </p>
          </div>
          <ChevronDown
            className={`ml-1 h-4 w-4 text-slate-400 transition-transform ${
              guideOpen ? 'rotate-180' : ''
            }`}
            aria-hidden
          />
        </button>

        {canConfigure && (
          <button
            type="button"
            onClick={openEditor}
            className={`${ui.secondary} text-xs font-semibold active:scale-[0.98]`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-blue-600" aria-hidden />
            Configurar umbrales
          </button>
        )}
      </div>

      <AnimatePresence initial={false}>
        {guideOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="overflow-hidden border-t border-slate-100"
          >
            <div className="space-y-4 bg-slate-50/60 px-5 py-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="rounded-xl border border-rose-100 bg-white p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                      <TriangleAlert className="h-3.5 w-3.5" aria-hidden />
                      Sin devolver
                    </span>
                    <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                      Automática
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    Se activa cuando un activo está <strong>En uso</strong> o{' '}
                    <strong>Prestado</strong> y la <strong>fecha pactada de devolución</strong> ya
                    pasó.
                  </p>
                </div>

                <div className="rounded-xl border border-orange-100 bg-white p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700">
                      <Clock className="h-3.5 w-3.5" aria-hidden />
                      Uso prolongado
                    </span>
                    <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-700">
                      &gt; {thresholds.prolongedUseDays} días
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    Se activa cuando un activo sigue <strong>En uso</strong> por más de{' '}
                    <strong>{thresholds.prolongedUseDays} días</strong> sin registrar nuevos
                    movimientos.
                  </p>
                </div>

                <div className="rounded-xl border border-amber-100 bg-white p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                      <Wrench className="h-3.5 w-3.5" aria-hidden />
                      Mantenimiento prolongado
                    </span>
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                      &gt; {thresholds.maintenanceDays} días
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    Se activa cuando un activo permanece en <strong>Mantenimiento</strong> por más
                    de <strong>{thresholds.maintenanceDays} días</strong> sin cambios.
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-500">
                <strong>¿Cómo se resuelven?</strong> No tienes que borrar alertas manualmente:
                desaparecen solas al registrar una <strong>Devolución</strong> o cualquier
                movimiento que cambie el estado del activo.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Drawer Vaul para configurar umbrales (Admin y Bodega) */}
      {canConfigure && (
        <Drawer.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
          <Drawer.Portal>
            <Drawer.Overlay className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[2px]" />
            <Drawer.Content className="pb-safe fixed inset-x-0 bottom-0 z-50 mx-auto flex max-w-lg flex-col rounded-t-3xl bg-white px-6 pt-3 shadow-2xl outline-none">
              <div className="mx-auto mb-4 h-1.5 w-12 shrink-0 rounded-full bg-slate-200" />
              <Drawer.Title className="text-lg font-semibold text-slate-900">
                Configurar umbrales de alertas
              </Drawer.Title>
              <Drawer.Description className="mt-1 text-xs text-slate-500">
                Define después de cuántos días se activan las alertas automáticas para toda la
                operación.
              </Drawer.Description>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSave({ prolongedUseDays, maintenanceDays });
                }}
                className="mt-5 space-y-4 pb-4"
              >
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">
                    Uso prolongado (días sin movimientos)
                  </span>
                  <div className="mt-1.5 flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={365}
                      required
                      value={prolongedUseDays}
                      onChange={(e) => setProlongedUseDays(Number(e.target.value))}
                      className={`${ui.input} w-28 text-center font-semibold`}
                    />
                    <span className="text-xs text-slate-500">
                      Predeterminado: {defaults.prolongedUseDays} días
                    </span>
                  </div>
                </label>

                <label className="block">
                  <span className="text-sm font-medium text-slate-700">
                    Mantenimiento prolongado (días en taller)
                  </span>
                  <div className="mt-1.5 flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={365}
                      required
                      value={maintenanceDays}
                      onChange={(e) => setMaintenanceDays(Number(e.target.value))}
                      className={`${ui.input} w-28 text-center font-semibold`}
                    />
                    <span className="text-xs text-slate-500">
                      Predeterminado: {defaults.maintenanceDays} días
                    </span>
                  </div>
                </label>

                <div className="flex flex-col gap-2 pt-2 sm:flex-row">
                  <button
                    type="submit"
                    disabled={pending}
                    className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500 disabled:opacity-60"
                  >
                    {pending ? 'Guardando…' : 'Guardar cambios'}
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => handleSave(defaults)}
                    className="flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden />
                    Predeterminados
                  </button>
                </div>
              </form>
            </Drawer.Content>
          </Drawer.Portal>
        </Drawer.Root>
      )}
    </div>
  );
}
