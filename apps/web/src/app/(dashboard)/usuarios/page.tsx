import { Building2, HardHat, Shield, Warehouse, type LucideIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getRolesOverview } from '@/application/use-cases/get-roles-overview';
import { canManageCatalog, ROLE_DESCRIPTION, ROLE_LABEL, ROLES, type Role } from '@/domain/catalog';
import { getContainer, withSessionGuard } from '@/infrastructure/container';
import { toggleUserAction } from '@/presentation/actions/catalog-actions';
import { AuditPanel } from '@/presentation/components/audit-panel';
import { ClientProjectsButton } from '@/presentation/components/client-projects-button';
import { PageHeader } from '@/presentation/components/page-header';
import { RoleBadge } from '@/presentation/components/role-pill';
import { ToggleActiveButton } from '@/presentation/components/toggle-active-button';
import { Card } from '@/presentation/components/ui/card';
import { UserForm } from '@/presentation/components/user-form';
import { ROLE_SOFT, ui } from '@/presentation/theme/tokens';

export const metadata: Metadata = { title: 'Roles y administración' };

const ROLE_ICON: Record<Role, LucideIcon> = {
  admin: Shield,
  bodega: Warehouse,
  campo: HardHat,
  cliente: Building2,
};

export default async function RolesPage() {
  const container = await getContainer();
  if (!canManageCatalog(container.session.user.role)) redirect('/inventario');
  const overview = await withSessionGuard(() => getRolesOverview(container));

  return (
    <>
      <PageHeader
        title="Roles y administración"
        description={`${overview.users.length} cuentas · ${overview.projects.length} proyectos`}
        actions={
          <Link href="/proyectos" className={ui.secondary}>
            Gestionar proyectos
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
          <Card title="Asignación de proyectos" bodyClassName="p-0 pt-3">
            <p className="px-5 text-xs text-slate-500">
              Según el inventario actual: quién tiene activos a su cargo en cada proyecto.
            </p>
            {overview.assignments.length === 0 ? (
              <p className="p-5 text-sm text-slate-500">Nadie tiene activos asignados ahora.</p>
            ) : (
              <table className="mt-2 min-w-full text-sm">
                <thead className="text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <tr className="border-b border-slate-100">
                    <th className="px-5 py-3">Usuario</th>
                    <th className="px-4 py-3">Proyecto</th>
                    <th className="px-4 py-3">Rol</th>
                    <th className="px-5 py-3 text-right">Activos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {overview.assignments.map((a) => (
                    <tr key={`${a.userId}-${a.projectId}`}>
                      <td className="px-5 py-3 font-medium text-slate-800">{a.userName}</td>
                      <td className="px-4 py-3 text-slate-700">
                        <span className="font-mono text-xs text-slate-400">{a.projectCode}</span>{' '}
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
            )}
          </Card>

          <Card title="Usuarios" bodyClassName="p-0 pt-3">
            <div className="px-5 pb-4">
              <UserForm />
            </div>
            <table className="min-w-full text-sm">
              <thead className="text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
                <tr className="border-y border-slate-100">
                  <th className="px-5 py-3">Nombre</th>
                  <th className="px-4 py-3">Correo</th>
                  <th className="px-4 py-3">Rol</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {overview.users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3 font-medium">{u.name}</td>
                    <td className="px-4 py-3 text-slate-600">{u.email}</td>
                    <td className="px-4 py-3">
                      <RoleBadge role={u.role} />
                    </td>
                    <td className="px-4 py-3">
                      <span className={u.active ? 'text-emerald-600' : 'text-slate-400'}>
                        {u.active ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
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
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
        <AuditPanel entries={overview.audit} />
      </div>
    </>
  );
}
