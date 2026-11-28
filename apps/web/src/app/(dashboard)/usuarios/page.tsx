import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { canManageCatalog, ROLE_LABEL } from '@/domain/catalog';
import { toggleUserAction } from '@/presentation/actions/catalog-actions';
import { getContainer, withSessionGuard } from '@/infrastructure/container';
import { PageHeader } from '@/presentation/components/page-header';
import { ToggleActiveButton } from '@/presentation/components/toggle-active-button';
import { UserForm } from '@/presentation/components/user-form';

export const metadata: Metadata = { title: 'Usuarios' };

export default async function UsersPage() {
  const container = await getContainer();
  if (!canManageCatalog(container.session.user.role)) redirect('/inventario');
  const users = await withSessionGuard(() => container.catalog.users({ includeInactive: true }));

  return (
    <>
      <PageHeader title="Usuarios" description={`${users.length} cuentas`} />
      <div className="mb-6">
        <UserForm />
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Nombre</th>
              <th className="px-4 py-3">Correo</th>
              <th className="px-4 py-3">Rol</th>
              <th className="px-4 py-3">Estado</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-medium">{u.name}</td>
                <td className="px-4 py-3">{u.email}</td>
                <td className="px-4 py-3">{ROLE_LABEL[u.role]}</td>
                <td className="px-4 py-3">{u.active ? 'Activo' : 'Inactivo'}</td>
                <td className="px-4 py-3 text-right">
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
      </div>
    </>
  );
}
