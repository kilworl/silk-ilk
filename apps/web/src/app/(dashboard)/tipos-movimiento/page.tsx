import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ASSET_STATUS_LABEL } from '@/domain/asset';
import { canManageMovementTypes } from '@/domain/catalog';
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
  if (!canManageMovementTypes(container.session.user)) redirect('/inventario');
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
        description={`Configura las acciones disponibles para tus equipos y qué datos pedir al registrarlas (${types.length - custom} incluidos · ${custom} personalizados).`}
      />
      <div className="mb-6">
        <MovementTypeForm type={editing} />
      </div>

      {/* Vista móvil en tarjetas */}
      <div className="space-y-3 md:hidden">
        {types.map((t) => {
          const needs = [
            t.requiresProject && 'Proyecto',
            t.requiresResponsible && 'Responsable',
            t.requiresPhotos && 'Fotos',
          ].filter(Boolean);
          return (
            <article
              key={t.id}
              className={`rounded-2xl border border-slate-100 bg-white p-4 shadow-sm ${
                t.active ? '' : 'opacity-65'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{t.name}</h3>
                  {t.description && (
                    <p className="mt-0.5 text-xs text-slate-500">{t.description}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={t.system ? 'neutral' : 'info'}>
                    {t.system ? 'Incluido' : 'Personalizado'}
                  </Badge>
                  <Badge tone={t.active ? 'success' : 'neutral'}>
                    {t.active ? 'Activo' : 'Inactivo'}
                  </Badge>
                </div>
              </div>

              <dl className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">Disponible cuando está</dt>
                  <dd className="text-right font-medium text-slate-700">
                    {t.fromStatuses.map((s) => ASSET_STATUS_LABEL[s]).join(', ')}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">Cambia el estado a</dt>
                  <dd className="text-right font-medium text-slate-700">
                    {t.toStatus ? ASSET_STATUS_LABEL[t.toStatus] : 'Mantiene el mismo estado'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-400">Datos obligatorios</dt>
                  <dd className="text-right font-medium text-slate-700">
                    {needs.length ? needs.join(', ') : 'Ninguno'}
                  </dd>
                </div>
              </dl>

              {!t.system && (
                <div className="mt-3 flex items-center justify-end gap-4 border-t border-slate-100 pt-2.5">
                  <Link
                    href={`/tipos-movimiento?editar=${t.id}`}
                    className="text-sm font-medium text-blue-700 hover:underline"
                  >
                    Editar
                  </Link>
                  <ToggleActiveButton
                    active={t.active}
                    action={toggleMovementTypeAction.bind(null, t.id, !t.active)}
                  />
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Vista escritorio en tabla */}
      <div className="hidden overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm md:block">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Nombre del movimiento</th>
              <th className="px-4 py-3">Disponible cuando está</th>
              <th className="px-4 py-3">Cambia el estado a</th>
              <th className="px-4 py-3">Datos obligatorios</th>
              <th className="px-4 py-3">Tipo</th>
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
                <tr key={t.id} className={t.active ? 'hover:bg-slate-50/60' : 'text-slate-400'}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{t.name}</p>
                    {t.description && <p className="text-xs text-slate-500">{t.description}</p>}
                  </td>
                  <td className="px-4 py-3">
                    {t.fromStatuses.map((s) => ASSET_STATUS_LABEL[s]).join(', ')}
                  </td>
                  <td className="px-4 py-3">
                    {t.toStatus ? ASSET_STATUS_LABEL[t.toStatus] : 'Mantiene el mismo estado'}
                  </td>
                  <td className="px-4 py-3">{needs.length ? needs.join(', ') : 'Ninguno'}</td>
                  <td className="px-4 py-3">
                    <Badge tone={t.system ? 'neutral' : 'info'}>
                      {t.system ? 'Incluido' : 'Personalizado'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={t.active ? 'success' : 'neutral'}>
                      {t.active ? 'Activo' : 'Inactivo'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    {!t.system && (
                      <div className="flex items-center justify-end gap-4">
                        <Link
                          href={`/tipos-movimiento?editar=${t.id}`}
                          className="text-sm font-medium text-blue-700 hover:underline"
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
