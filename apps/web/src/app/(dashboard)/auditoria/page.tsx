import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getAuditLog } from '@/application/use-cases/get-audit-log';
import {
  AUDIT_ACTION_LABEL,
  AUDIT_ACTIONS,
  AUDIT_ENTITIES,
  AUDIT_ENTITY_LABEL,
  canViewAudit,
  changesOf,
  describeEntity,
  isAuditAction,
  isAuditEntity,
} from '@/domain/audit';
import { ROLE_LABEL } from '@/domain/catalog';
import { getContainer, withSessionGuard } from '@/infrastructure/container';
import { formatDateTime } from '@/presentation/components/format';
import { PageHeader } from '@/presentation/components/page-header';

export const metadata: Metadata = { title: 'Bitácora de auditoría' };

const select =
  'rounded-md border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-blue-500 focus:outline-none';

export default async function AuditPage({ searchParams }: PageProps<'/auditoria'>) {
  const params = await searchParams;
  const container = await getContainer();
  if (!canViewAudit(container.session.user.role)) redirect('/inventario');

  const filters = {
    action: isAuditAction(params.action) ? params.action : undefined,
    entityType: isAuditEntity(params.entityType) ? params.entityType : undefined,
    entityId: typeof params.entityId === 'string' && params.entityId ? params.entityId : undefined,
  };
  const log = await withSessionGuard(() =>
    getAuditLog(container, { ...filters, page: Number(params.page) || 1 }),
  );
  const pageHref = (n: number) =>
    `/auditoria?${new URLSearchParams({
      ...(Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) as Record<
        string,
        string
      >),
      page: String(n),
    })}`;

  return (
    <>
      <PageHeader
        title="Bitácora de auditoría"
        description={`${log.total} operaciones registradas: quién, qué, cuándo y qué cambió.`}
      />
      <form className="mb-4 flex flex-wrap gap-2">
        <select name="action" defaultValue={filters.action ?? ''} className={select}>
          <option value="">Todas las acciones</option>
          {AUDIT_ACTIONS.map((a) => (
            <option key={a} value={a}>
              {AUDIT_ACTION_LABEL[a]}
            </option>
          ))}
        </select>
        <select name="entityType" defaultValue={filters.entityType ?? ''} className={select}>
          <option value="">Todas las entidades</option>
          {AUDIT_ENTITIES.map((e) => (
            <option key={e} value={e}>
              {AUDIT_ENTITY_LABEL[e]}
            </option>
          ))}
        </select>
        <button className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white">
          Filtrar
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Fecha (Colombia)</th>
              <th className="px-4 py-3">Quién</th>
              <th className="px-4 py-3">Acción</th>
              <th className="px-4 py-3">Entidad</th>
              <th className="px-4 py-3">Antes → después</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {log.items.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                  Sin operaciones para este filtro.
                </td>
              </tr>
            )}
            {log.items.map((entry) => {
              const changes = changesOf(entry);
              return (
                <tr key={entry.id} className="align-top">
                  <td className="whitespace-nowrap px-4 py-3">
                    {formatDateTime(entry.occurredAt)}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{entry.actorName}</p>
                    <p className="text-xs text-slate-500">{ROLE_LABEL[entry.actorRole]}</p>
                  </td>
                  <td className="px-4 py-3">{AUDIT_ACTION_LABEL[entry.action]}</td>
                  <td className="px-4 py-3">
                    <p>{AUDIT_ENTITY_LABEL[entry.entityType]}</p>
                    {entry.entityType === 'asset' ? (
                      <Link
                        className="font-mono text-xs text-blue-700 underline"
                        href={`/activos/${entry.entityId}`}
                      >
                        {describeEntity(entry)}
                      </Link>
                    ) : (
                      <p className="font-mono text-xs text-slate-500">{describeEntity(entry)}</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <details>
                      <summary className="cursor-pointer text-xs text-slate-600">
                        {entry.before ? `${changes.length} campo(s) cambiado(s)` : 'Registro nuevo'}
                      </summary>
                      <dl className="mt-2 space-y-1 text-xs">
                        {changes.map((c) => (
                          <div key={c.field} className="grid grid-cols-[8rem_1fr] gap-2">
                            <dt className="font-mono text-slate-500">{c.field}</dt>
                            <dd className="break-all">
                              {entry.before && (
                                <span className="text-rose-700 line-through">{c.before}</span>
                              )}
                              {entry.before && ' → '}
                              <span className="text-emerald-700">{c.after}</span>
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {log.pages > 1 && (
        <nav className="mt-4 flex items-center justify-between text-sm text-slate-600">
          <span>
            Página {log.page} de {log.pages}
          </span>
          <div className="flex gap-2">
            {log.page > 1 && (
              <Link
                className="rounded border px-3 py-1 hover:bg-white"
                href={pageHref(log.page - 1)}
              >
                Anterior
              </Link>
            )}
            {log.page < log.pages && (
              <Link
                className="rounded border px-3 py-1 hover:bg-white"
                href={pageHref(log.page + 1)}
              >
                Siguiente
              </Link>
            )}
          </div>
        </nav>
      )}
    </>
  );
}
