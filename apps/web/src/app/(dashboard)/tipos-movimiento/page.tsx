import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ASSET_STATUS_LABEL } from '@/domain/asset';
import { canManageCatalog } from '@/domain/catalog';
import { getContainer, withSessionGuard } from '@/infrastructure/container';
import { toggleMovementTypeAction } from '@/presentation/actions/movement-type-actions';
import { Badge } from '@/presentation/components/badge';
import { MovementTypeForm } from '@/presentation/components/movement-type-form';
import { PageHeader } from '@/presentation/components/page-header';
import { ToggleActiveButton } from '@/presentation/components/toggle-active-button';

export const metadata: Metadata = { title: 'Tipos de movimiento' };

export default async function MovementTypesPage({ searchParams }: PageProps<'/tipos-movimiento'>) {
  const params = await searchParams;
  const container = await getContainer();
  if (!canManageCatalog(container.session.user.role)) redirect('/inventario');
  const types = await withSessionGuard(() => container.movementTypes.list());
  const editing =
    typeof params.editar === 'string'
      ? types.find((t) => t.id === params.editar && !t.system)
      : undefined;
  const custom = types.filter((t) => !t.system).length;

  return (
    <>
      <PageHeader
        title="Tipos de movimiento"
        description={`${types.length - custom} del sistema · ${custom} personalizados. Los tipos definen qué se puede registrar según el estado del activo.`}
      />
      <div className="mb-6">
        <MovementTypeForm type={editing} />
      </div>
      <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Tipo</th>
              <th className="px-4 py-3">Desde</th>
              <th className="px-4 py-3">Resultado</th>
              <th className="px-4 py-3">Exige</th>
              <th className="px-4 py-3">Origen</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {types.map((t) => {
              const needs = [
                t.requiresProject && 'Proyecto',
                t.requiresResponsible && 'Responsable',
                t.requiresPhotos && 'Fotos',
              ].filter(Boolean);
              return (
                <tr key={t.id} className={t.active ? '' : 'text-slate-400'}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{t.name}</p>
                    <p className="font-mono text-xs text-slate-500">{t.code}</p>
                  </td>
                  <td className="px-4 py-3">
                    {t.fromStatuses.map((s) => ASSET_STATUS_LABEL[s]).join(', ')}
                  </td>
                  <td className="px-4 py-3">
                    {t.toStatus ? ASSET_STATUS_LABEL[t.toStatus] : 'Sin cambio'}
                  </td>
                  <td className="px-4 py-3">{needs.length ? needs.join(', ') : '—'}</td>
                  <td className="px-4 py-3">
                    <Badge tone={t.system ? 'neutral' : 'info'}>
                      {t.system ? 'Sistema' : 'Personalizado'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">{t.active ? 'Activo' : 'Inactivo'}</td>
                  <td className="px-4 py-3">
                    {!t.system && (
                      <div className="flex items-center justify-end gap-4">
                        <Link
                          href={`/tipos-movimiento?editar=${t.id}`}
                          className="text-sm text-blue-700 hover:underline"
                        >
                          Editar
                        </Link>
                        <ToggleActiveButton
                          active={t.active}
                          action={toggleMovementTypeAction.bind(null, t.id, !t.active)}
                        />
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
