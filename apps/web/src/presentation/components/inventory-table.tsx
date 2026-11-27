import Link from 'next/link';
import type { InventoryRow } from '@/application/use-cases/get-inventory';
import { ASSET_TYPE_LABEL } from '@/domain/asset';
import { formatDateTime } from './format';
import { StatusBadge } from './status-badge';

export function InventoryTable({ rows }: { rows: InventoryRow[] }) {
  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
        No hay activos que coincidan con los filtros.
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3">Código</th>
            <th className="px-4 py-3">Activo</th>
            <th className="px-4 py-3">Estado</th>
            <th className="px-4 py-3">Proyecto</th>
            <th className="px-4 py-3">Responsable</th>
            <th className="px-4 py-3">Ubicación</th>
            <th className="px-4 py-3">Último movimiento</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr key={row.id} className="hover:bg-slate-50">
              <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">
                <Link
                  href={`/activos/${row.id}`}
                  className="font-semibold text-sky-700 hover:underline"
                >
                  {row.code}
                </Link>
              </td>
              <td className="px-4 py-3">
                <p className="font-medium text-slate-900">{row.name}</p>
                <p className="text-xs text-slate-500">
                  {ASSET_TYPE_LABEL[row.type]}
                  {row.brand ? ` · ${row.brand}` : ''}
                </p>
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={row.status} />
              </td>
              <td className="px-4 py-3 text-slate-700">{row.projectName ?? '—'}</td>
              <td className="px-4 py-3 text-slate-700">{row.responsibleName ?? '—'}</td>
              <td className="px-4 py-3 text-slate-700">{row.location ?? '—'}</td>
              <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                {formatDateTime(row.lastMovementAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
