import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { canManageCatalog } from '@/domain/catalog';
import { toggleProjectAction } from '@/presentation/actions/catalog-actions';
import { getContainer, withSessionGuard } from '@/infrastructure/container';
import { PageHeader } from '@/presentation/components/page-header';
import { ProjectForm } from '@/presentation/components/project-form';
import { ToggleActiveButton } from '@/presentation/components/toggle-active-button';

export const metadata: Metadata = { title: 'Proyectos' };

export default async function ProjectsPage() {
  const container = await getContainer();
  if (!canManageCatalog(container.session.user.role)) redirect('/inventario');
  const projects = await withSessionGuard(() =>
    container.catalog.projects({ includeInactive: true }),
  );

  return (
    <>
      <PageHeader title="Proyectos" description={`${projects.length} registrados`} />
      <div className="mb-6">
        <ProjectForm />
      </div>
      <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Código</th>
              <th className="px-4 py-3">Nombre</th>
              <th className="px-4 py-3">Cliente</th>
              <th className="px-4 py-3">Ubicación</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {projects.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-mono text-xs">{p.code}</td>
                <td className="px-4 py-3 font-medium">{p.name}</td>
                <td className="px-4 py-3">{p.client ?? '—'}</td>
                <td className="px-4 py-3">{p.location ?? '—'}</td>
                <td className="px-4 py-3">{p.active ? 'Activo' : 'Inactivo'}</td>
                <td className="px-4 py-3 text-right">
                  <ToggleActiveButton
                    active={p.active}
                    action={toggleProjectAction.bind(null, p.id, !p.active)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
