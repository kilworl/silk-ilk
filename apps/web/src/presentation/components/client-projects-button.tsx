'use client';

import { Check, FolderKanban } from 'lucide-react';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Drawer } from 'vaul';
import type { Project } from '@/domain/catalog';
import { getUserProjectsAction, setUserProjectsAction } from '../actions/catalog-actions';

export function ClientProjectsButton({
  userId,
  userName,
  projects,
}: {
  userId: string;
  userName: string;
  projects: Project[];
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [pending, startTransition] = useTransition();

  const handleOpen = async () => {
    setOpen(true);
    setLoading(true);
    const res = await getUserProjectsAction(userId);
    setLoading(false);
    if (!res.ok) {
      toast.error(res.error ?? 'Error al cargar proyectos del cliente.');
      return;
    }
    setSelected(res.projectIds ?? []);
  };

  const toggle = (projectId: string) => {
    setSelected((prev) =>
      prev.includes(projectId) ? prev.filter((id) => id !== projectId) : [...prev, projectId],
    );
  };

  const handleSave = () => {
    startTransition(async () => {
      const res = await setUserProjectsAction(userId, selected);
      if (!res.ok) {
        toast.error(res.error ?? 'No se pudieron guardar los proyectos.');
        return;
      }
      toast.success(
        selected.length > 0
          ? `${userName} ahora solo ve ${selected.length} ${selected.length === 1 ? 'proyecto' : 'proyectos'}`
          : `${userName} sin restricción específica (ve todos los proyectos)`,
      );
      setOpen(false);
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="mr-2 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
      >
        <FolderKanban className="h-3.5 w-3.5" aria-hidden />
        Proyectos
      </button>

      <Drawer.Root open={open} onOpenChange={setOpen}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[2px]" />
          <Drawer.Content className="pb-safe fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[85vh] max-w-lg flex-col rounded-t-3xl bg-white px-6 pt-3 shadow-2xl outline-none">
            <div className="mx-auto mb-4 h-1.5 w-12 shrink-0 rounded-full bg-slate-200" />
            <Drawer.Title className="text-lg font-semibold text-slate-900">
              Proyectos visibles para {userName}
            </Drawer.Title>
            <Drawer.Description className="mt-1 text-xs text-slate-500">
              Selecciona los proyectos asignados a este cliente. Solo podrá consultar activos y
              reportes de los proyectos marcados.
            </Drawer.Description>

            <div className="mt-4 flex-1 space-y-2 overflow-y-auto pb-4">
              {loading ? (
                <p className="py-6 text-center text-sm text-slate-400">Cargando asignaciones…</p>
              ) : projects.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  No hay proyectos registrados.
                </p>
              ) : (
                projects.map((p) => {
                  const active = selected.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggle(p.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                        active
                          ? 'border-blue-300 bg-blue-50/70 text-blue-900'
                          : 'border-slate-100 bg-slate-50/60 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">
                          <span className="font-mono text-xs text-slate-400">{p.code}</span>{' '}
                          {p.name}
                        </p>
                        {p.client && <p className="truncate text-xs text-slate-500">{p.client}</p>}
                      </div>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          active
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {active && <Check className="h-3.5 w-3.5" aria-hidden />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="flex gap-2 border-t border-slate-100 py-3">
              <button
                type="button"
                disabled={pending || loading}
                onClick={handleSave}
                className="flex-1 rounded-2xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 disabled:opacity-60"
              >
                {pending ? 'Guardando…' : 'Guardar asignación'}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </>
  );
}
