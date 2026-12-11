import { Building2, MapPin } from 'lucide-react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { canManageCatalog } from '@/domain/catalog';
import { getContainer, withSessionGuard } from '@/infrastructure/container';
import { toggleProjectAction } from '@/presentation/actions/catalog-actions';
import { PageHeader } from '@/presentation/components/page-header';
import { ProjectForm } from '@/presentation/components/project-form';
import { ToggleActiveButton } from '@/presentation/components/toggle-active-button';
import { ui } from '@/presentation/theme/tokens';

export const metadata: Metadata = { title: 'Frentes de obra' };

export default async function ProjectsPage() {
  const container = await getContainer();
  if (!canManageCatalog(container.session.user.role)) redirect('/inventario');
  const projects = await withSessionGuard(() =>
    container.catalog.projects({ includeInactive: true }),
  );

  return (
    <>
      <PageHeader
        title="Frentes de obra"
        description={`Aquí creas y administras los frentes de obra (Yara, Ecopetrol, Lamitech, etc.) · ${projects.length} ${projects.length === 1 ? 'registrado' : 'registrados'}.`}
      />

      <div className="mb-6">
        <ProjectForm />
      </div>

      {projects.length === 0 ? (
        <div className={`${ui.card} p-10 text-center text-sm text-slate-500`}>
          Todavía no hay frentes de obra registrados. Crea el primero arriba.
        </div>
      ) : (
        <>
          {/* Tarjetas apiladas en celular */}
          <div className="flex flex-col gap-3 md:hidden">
            {projects.map((p) => (
              <article key={p.id} className={`${ui.card} flex flex-col gap-3 p-4`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="inline-block rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                      {p.code}
                    </span>
                    <h2 className="mt-1 text-base font-semibold text-slate-900">{p.name}</h2>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${
                      p.active
                        ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                        : 'bg-slate-100 text-slate-600 ring-slate-500/20'
                    }`}
                  >
                    {p.active ? 'Activo' : 'Inactivo'}
                  </span>
                </div>

                <div className="space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                    <span className="truncate">Cliente: {p.client ?? 'Sin asignar'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden />
                    <span className="truncate">Ubicación: {p.location ?? 'Sin especificar'}</span>
                  </div>
                </div>

                <div className="flex min-h-11 items-center justify-end border-t border-slate-100 pt-2">
                  <ToggleActiveButton
                    active={p.active}
                    action={toggleProjectAction.bind(null, p.id, !p.active)}
                  />
                </div>
              </article>
            ))}
          </div>

          {/* Tabla en escritorio */}
          <div className={`${ui.card} hidden overflow-x-auto md:block`}>
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Frente de obra</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Ubicación</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projects.map((p) => (
                  <tr key={p.id} className="transition-colors hover:bg-blue-50/30">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                      {p.code}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{p.name}</td>
                    <td className="px-4 py-3 text-slate-700">{p.client ?? '—'}</td>
                    <td className="px-4 py-3 text-slate-700">{p.location ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                          p.active
                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                            : 'bg-slate-100 text-slate-600 ring-slate-500/20'
                        }`}
                      >
                        {p.active ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex min-h-11 items-center">
                        <ToggleActiveButton
                          active={p.active}
                          action={toggleProjectAction.bind(null, p.id, !p.active)}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
