import { Building2, HardHat, Shield, Warehouse, type LucideIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getRolesOverview } from '@/application/use-cases/get-roles-overview';
import { canManageUsers, ROLE_DESCRIPTION, ROLE_LABEL, ROLES, type Role } from '@/domain/catalog';
import { getContainer, withSessionGuard } from '@/infrastructure/container';
import { toggleUserAction } from '@/presentation/actions/catalog-actions';
import { AuditPanel } from '@/presentation/components/audit-panel';
import { ClientProjectsButton } from '@/presentation/components/client-projects-button';
import { PageHeader } from '@/presentation/components/page-header';
import { RoleBadge } from '@/presentation/components/role-pill';
import { ToggleActiveButton } from '@/presentation/components/toggle-active-button';
import { Card } from '@/presentation/components/ui/card';
import { UserForm } from '@/presentation/components/user-form';
import { UserPermissionsButton } from '@/presentation/components/user-permissions-button';
import { ROLE_SOFT, ui } from '@/presentation/theme/tokens';

export const metadata: Metadata = { title: 'Equipo y permisos' };

const ROLE_ICON: Record<Role, LucideIcon> = {
  admin: Shield,
  bodega: Warehouse,
  campo: HardHat,
  cliente: Building2,
};

export default async function RolesPage() {
  const container = await getContainer();
  if (!canManageUsers(container.session.user)) redirect('/inventario');
  const [overview, permissionCatalog] = await withSessionGuard(() =>
    Promise.all([getRolesOverview(container), container.catalog.permissionCatalog()]),
  );

  return (
    <>
      <PageHeader
        title="Equipo y permisos"
        description={`Crea cuentas y decide qué puede hacer cada persona: el rol es la plantilla y con «Permisos» activas o quitas lo que necesites · ${overview.users.length} ${overview.users.length === 1 ? 'cuenta' : 'cuentas'}.`}
        actions={
          <Link href="/proyectos" className={`${ui.secondary} min-h-11`}>
            Ver frentes de obra
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ROLES.map((role) => {
          const Icon = ROLE_ICON[role];
          return (
            <div key={role} className={`${ui.card} p-5`}>
              <div className="flex items-center justify-between">
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl ring-1 ring-inset ${ROLE_SOFT[role]}`}
                >
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="text-2xl font-semibold text-slate-900">
                  {overview.countByRole[role]}
                </span>
              </div>
              <p className="mt-3 font-semibold text-slate-900">{ROLE_LABEL[role]}</p>
              <p className="mt-1 text-sm text-slate-500">{ROLE_DESCRIPTION[role]}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Herramientas a cargo por frente de obra" bodyClassName="p-0 pt-3">
            <p className="px-5 text-xs text-slate-500">
              Resumen de quién tiene herramientas o equipos asignados en cada frente de obra.
            </p>
            {overview.assignments.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">
                Nadie tiene herramientas asignadas en este momento.
              </p>
            ) : (
              <>
                {/* Tarjetas en celular */}
                <div className="mt-3 flex flex-col divide-y divide-slate-100 md:hidden">
                  {overview.assignments.map((a) => (
                    <div
                      key={`${a.userId}-${a.projectId}`}
                      className="flex items-center justify-between gap-3 px-5 py-3.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">{a.userName}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          <span className="font-mono text-slate-400">{a.projectCode}</span>{' '}
                          {a.projectName}
                        </p>
                        <div className="mt-1.5">
                          <RoleBadge role={a.role} />
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-lg font-bold text-slate-900">{a.assets}</p>
                        <p className="text-xs text-slate-500">
                          {a.assets === 1 ? 'equipo' : 'equipos'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Tabla en escritorio */}
                <div className="mt-2 hidden overflow-x-auto md:block">
                  <table className="min-w-full text-sm">
                    <thead className="text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
                      <tr className="border-b border-slate-100">
                        <th className="px-5 py-3">Persona</th>
                        <th className="px-4 py-3">Frente de obra</th>
                        <th className="px-4 py-3">Perfil</th>
                        <th className="px-5 py-3 text-right">Equipos</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {overview.assignments.map((a) => (
                        <tr key={`${a.userId}-${a.projectId}`}>
                          <td className="px-5 py-3 font-medium text-slate-800">{a.userName}</td>
                          <td className="px-4 py-3 text-slate-700">
                            <span className="font-mono text-xs text-slate-400">
                              {a.projectCode}
                            </span>{' '}
                            {a.projectName}
                          </td>
                          <td className="px-4 py-3">
                            <RoleBadge role={a.role} />
                          </td>
                          <td className="px-5 py-3 text-right font-semibold">{a.assets}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Card>

          <Card title="Cuentas del equipo" bodyClassName="p-0 pt-3">
            <div className="px-5 pb-4">
              <UserForm />
            </div>

            {/* Tarjetas en celular */}
            <div className="flex flex-col divide-y divide-slate-100 border-t border-slate-100 md:hidden">
              {overview.users.map((u) => (
                <div key={u.id} className="space-y-3 px-5 py-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{u.name}</p>
                      <p className="truncate text-xs text-slate-500">{u.email}</p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                        u.active
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                          : 'bg-slate-100 text-slate-500 ring-slate-500/20'
                      }`}
                    >
                      {u.active ? 'Activo' : 'Inactivo'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <RoleBadge role={u.role} />
                    <div className="flex min-h-11 flex-wrap items-center gap-2">
                      <UserPermissionsButton
                        user={u}
                        catalog={permissionCatalog}
                        isSelf={u.id === container.session.user.id}
                      />
                      {u.role === 'cliente' && (
                        <ClientProjectsButton
                          userId={u.id}
                          userName={u.name}
                          projects={overview.projects}
                        />
                      )}
                      {u.id !== container.session.user.id && (
                        <ToggleActiveButton
                          active={u.active}
                          action={toggleUserAction.bind(null, u.id, !u.active)}
                        />
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Tabla en escritorio */}
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full text-sm">
                <thead className="text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <tr className="border-y border-slate-100">
                    <th className="px-5 py-3">Nombre</th>
                    <th className="px-4 py-3">Correo</th>
                    <th className="px-4 py-3">Perfil</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-5 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {overview.users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-5 py-3 font-medium text-slate-900">{u.name}</td>
                      <td className="px-4 py-3 text-slate-600">{u.email}</td>
                      <td className="px-4 py-3">
                        <RoleBadge role={u.role} />
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                            u.active
                              ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                              : 'bg-slate-100 text-slate-500 ring-slate-500/20'
                          }`}
                        >
                          {u.active ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex min-h-11 items-center gap-1">
                          <UserPermissionsButton
                            user={u}
                            catalog={permissionCatalog}
                            isSelf={u.id === container.session.user.id}
                          />
                          {u.role === 'cliente' && (
                            <ClientProjectsButton
                              userId={u.id}
                              userName={u.name}
                              projects={overview.projects}
                            />
                          )}
                          {u.id !== container.session.user.id && (
                            <ToggleActiveButton
                              active={u.active}
                              action={toggleUserAction.bind(null, u.id, !u.active)}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
        <AuditPanel entries={overview.audit} />
      </div>
    </>
  );
}
